-- Etapa 1 do banco de alimentos. Só cria objetos novos: não altera pacientes, dietas nem links.
-- owner_id vazio = alimento oficial (TACO, USDA...). Preenchido = alimento personalizado.

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  source text not null check (source in ('taco', 'usda', 'openfoodfacts', 'manual', 'rotulo', 'importacao')),
  source_id text not null default gen_random_uuid()::text,
  source_version text not null default '',
  name text not null check (btrim(name) <> ''),
  name_search text generated always as (lower(translate(name, 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'))) stored,
  category text not null default '',
  subcategory text not null default '',
  food_type text not null default 'generico' check (food_type in ('generico', 'industrializado', 'personalizado')),
  preparation_state text not null default '',
  -- Sempre por 100 g de parte comestível. NULL = desconhecido, nunca zero.
  energy_kcal numeric check (energy_kcal >= 0),
  protein_g numeric check (protein_g >= 0),
  carbs_g numeric check (carbs_g >= 0),
  fat_g numeric check (fat_g >= 0),
  saturated_fat_g numeric check (saturated_fat_g >= 0),
  trans_fat_g numeric check (trans_fat_g >= 0),
  fiber_g numeric check (fiber_g >= 0),
  sodium_mg numeric check (sodium_mg >= 0),
  sugars_g numeric check (sugars_g >= 0),
  other_nutrients jsonb not null default '{}',
  -- Nutrientes que a fonte marca como "traço": presentes, em quantidade não medida.
  trace_fields text[] not null default '{}',
  completeness smallint generated always as ((num_nonnulls(energy_kcal, protein_g, carbs_g, fat_g, saturated_fat_g, trans_fat_g, fiber_g, sodium_mg, sugars_g) * 100 / 9)::smallint) stored,
  reliability text not null default 'informado' check (reliability in ('oficial', 'rotulo', 'colaborativo', 'informado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (source, source_id, owner_id)
);
create index foods_name_search_idx on public.foods (name_search);
create index foods_category_idx on public.foods (category);

create table public.food_synonyms (
  food_id uuid not null references public.foods(id) on delete cascade,
  synonym text not null check (btrim(synonym) <> ''),
  primary key (food_id, synonym)
);

create table public.food_measures (
  id uuid primary key default gen_random_uuid(),
  food_id uuid not null references public.foods(id) on delete cascade,
  label text not null check (btrim(label) <> ''),
  grams numeric not null check (grams > 0),
  equivalence_source text not null check (btrim(equivalence_source) <> ''),
  unique (food_id, label)
);

create table public.food_history (
  id bigint generated always as identity primary key,
  food_id uuid not null,
  owner_id uuid,
  action text not null check (action in ('alterado', 'excluido')),
  previous jsonb not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index food_history_food_idx on public.food_history (food_id, changed_at desc);

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  source text not null,
  file_name text not null default '',
  total_rows integer not null default 0,
  inserted_rows integer not null default 0,
  updated_rows integer not null default 0,
  rejected jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create function public.food_keep_history() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' = to_jsonb(old) - 'updated_at' then return new; end if;
  insert into public.food_history (food_id, owner_id, action, previous, changed_by)
  values (old.id, old.owner_id, case tg_op when 'DELETE' then 'excluido' else 'alterado' end, to_jsonb(old), auth.uid());
  if tg_op = 'DELETE' then return old; end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.food_keep_history() from public, anon, authenticated;
create trigger foods_history before update or delete on public.foods for each row execute function public.food_keep_history();

-- Nutricionista = quem tem registro em app_data (mesma regra do Consultório).
alter table public.foods enable row level security;
alter table public.food_synonyms enable row level security;
alter table public.food_measures enable row level security;
alter table public.food_history enable row level security;
alter table public.import_batches enable row level security;

create policy foods_ler on public.foods for select to authenticated
  using ((owner_id is null or owner_id = auth.uid()) and exists (select 1 from public.app_data a where a.user_id = auth.uid()));
create policy foods_criar on public.foods for insert to authenticated
  with check (owner_id = auth.uid() and exists (select 1 from public.app_data a where a.user_id = auth.uid()));
create policy foods_editar on public.foods for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy foods_excluir on public.foods for delete to authenticated using (owner_id = auth.uid());

-- Sinônimos e medidas seguem o alimento: lê quem vê o alimento, altera só o dono.
create policy food_synonyms_ler on public.food_synonyms for select to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id));
create policy food_synonyms_dona on public.food_synonyms for all to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = auth.uid()))
  with check (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = auth.uid()));
create policy food_measures_ler on public.food_measures for select to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id));
create policy food_measures_dona on public.food_measures for all to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = auth.uid()))
  with check (exists (select 1 from public.foods f where f.id = food_id and f.owner_id = auth.uid()));

create policy food_history_ler on public.food_history for select to authenticated
  using ((owner_id is null or owner_id = auth.uid()) and exists (select 1 from public.app_data a where a.user_id = auth.uid()));
create policy import_batches_dona on public.import_batches for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and exists (select 1 from public.app_data a where a.user_id = auth.uid()));

revoke all on public.foods, public.food_synonyms, public.food_measures, public.food_history, public.import_batches from anon, authenticated;
grant select, insert, update, delete on public.foods, public.food_synonyms, public.food_measures to authenticated;
grant select on public.food_history to authenticated;
grant select, insert on public.import_batches to authenticated;
grant all on public.foods, public.food_synonyms, public.food_measures, public.food_history, public.import_batches to service_role;
