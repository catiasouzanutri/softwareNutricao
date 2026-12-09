-- Etapa 3: cadastro completo, prontuário, linha do tempo, documentos e registros LGPD.
-- A ficha (clinic_patients) é única: o convite vincula uma conta a ela, nunca cria outra.

-- 1. Cadastro -----------------------------------------------------------------
alter table public.clinic_patients
  add column if not exists birth_date date check (birth_date between '1900-01-01' and '2200-01-01'),
  add column if not exists phone text check (length(phone) <= 40),
  add column if not exists email text check (length(email) <= 254),
  add column if not exists sex text check (sex in ('female', 'male')),
  add column if not exists occupation text check (length(occupation) <= 160),
  add column if not exists archived_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();
alter table public.clinic_patients alter column status set default 'active';

-- Mesmo e-mail, mesma ficha dentro do consultório.
create unique index if not exists clinic_patients_clinic_email_key
  on public.clinic_patients (clinic_id, lower(email)) where email is not null;

-- Dados de saúde ficam separados: só owner e nutritionist leem.
create table public.patient_clinical_records (
  clinic_id uuid not null,
  patient_id uuid primary key,
  goal text not null default '',
  activity_routine text not null default '',
  health_history text not null default '',
  medications text not null default '',
  supplements text not null default '',
  allergies text not null default '',
  intolerances text not null default '',
  food_preferences text not null default '',
  restrictions text not null default '',
  clinical_notes text not null default '',
  updated_at timestamptz not null default now(),
  foreign key (clinic_id, patient_id) references public.clinic_patients(clinic_id, id)
);

-- 2. Registros da ficha ---------------------------------------------------------
create table public.patient_consultations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null, kind text not null check (length(kind) between 1 and 60),
  notes text not null default '', conduct text not null default '', next_date date
);
create table public.patient_measurements (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null,
  weight numeric(6,2) check (weight > 0), waist numeric(6,2) check (waist > 0), hip numeric(6,2) check (hip > 0),
  chest numeric(6,2) check (chest > 0), arm numeric(6,2) check (arm > 0), thigh numeric(6,2) check (thigh > 0),
  notes text not null default ''
);
create table public.patient_diary_entries (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null, time time, meal text not null default '',
  description text not null check (length(trim(description)) > 0), notes text not null default ''
);
create table public.patient_goals (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null, title text not null check (length(trim(title)) between 1 and 200),
  details text not null default '', due_date date,
  status text not null default 'open' check (status in ('open', 'done', 'dropped')), closed_on date,
  check ((status = 'open') = (closed_on is null))
);
create table public.patient_documents (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null, title text not null check (length(trim(title)) between 1 and 200), kind text not null,
  file_name text not null, mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 10485760)
);
-- Registro de tratamento: finalidade, base legal, prova e revogação. Nunca é apagado pelo app.
create table public.patient_privacy_records (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  date date not null, purpose text not null check (length(trim(purpose)) > 0),
  legal_basis text not null check (legal_basis in ('consent', 'health_care', 'legal_obligation', 'contract_rights', 'vital_interest')),
  granted_by text not null check (length(trim(granted_by)) > 0),
  channel text not null check (length(trim(channel)) > 0),
  notice_version text not null check (length(trim(notice_version)) > 0),
  notes text not null default '', revoked_at timestamptz, revoked_reason text not null default ''
);
-- Trilha: quem fez o quê e quando. Guarda nomes de campos, nunca o conteúdo clínico.
create table public.patient_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null, patient_id uuid not null,
  at timestamptz not null default now(), actor_id uuid references auth.users(id) on delete set null,
  type text not null, detail text not null default '',
  foreign key (clinic_id, patient_id) references public.clinic_patients(clinic_id, id)
);
create index patient_events_patient_idx on public.patient_events (patient_id, at desc);

create or replace function private.log_patient_event(p_clinic_id uuid, p_patient_id uuid, p_type text, p_detail text default '')
returns void language sql security definer set search_path = '' as $$
  insert into public.patient_events (clinic_id, patient_id, actor_id, type, detail)
  values (p_clinic_id, p_patient_id, auth.uid(), p_type, p_detail);
$$;
revoke all on function private.log_patient_event(uuid, uuid, text, text) from public, anon, authenticated;

-- Remoção na ficha é lógica: o conteúdo segue guardado e a trilha mostra a remoção.
create or replace function private.guard_patient_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.removed_at is not null then raise exception 'entry_already_removed' using errcode = '42501'; end if;
  if new.removed_at is not null then
    new.removed_at := now();
    perform private.log_patient_event(new.clinic_id, new.patient_id, 'entry_removed', tg_table_name || ' ' || new.date);
  end if;
  return new;
end;
$$;
create or replace function private.guard_privacy_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.revoked_at is not null then raise exception 'privacy_record_already_revoked' using errcode = '42501'; end if;
  if new.revoked_at is null then raise exception 'privacy_record_is_immutable' using errcode = '42501'; end if;
  new.revoked_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['patient_consultations', 'patient_measurements', 'patient_diary_entries', 'patient_goals', 'patient_documents', 'patient_privacy_records'] loop
    execute format('alter table public.%I add column created_by uuid not null default auth.uid() references auth.users(id), add column created_at timestamptz not null default now()', t);
    execute format('alter table public.%I add foreign key (clinic_id, patient_id) references public.clinic_patients(clinic_id, id)', t);
    execute format('create index on public.%I (patient_id, date desc)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format($p$create policy %I on public.%I for select to authenticated using (private.is_clinic_member(clinic_id, array['owner', 'nutritionist']))$p$, t || '_read', t);
    execute format($p$create policy %I on public.%I for insert to authenticated with check (created_by = (select auth.uid()) and private.is_clinic_member(clinic_id, array['owner', 'nutritionist']))$p$, t || '_insert', t);
    execute format($p$create policy %I on public.%I for update to authenticated using (private.is_clinic_member(clinic_id, array['owner', 'nutritionist'])) with check (private.is_clinic_member(clinic_id, array['owner', 'nutritionist']))$p$, t || '_update', t);
    if t <> 'patient_privacy_records' then
      execute format('alter table public.%I add column removed_at timestamptz', t);
      execute format('grant update (removed_at) on public.%I to authenticated', t);
      execute format('create trigger guard_entry before update on public.%I for each row execute function private.guard_patient_entry()', t);
    end if;
  end loop;
end;
$$;
grant update (status, closed_on) on public.patient_goals to authenticated;
grant update (revoked_at, revoked_reason) on public.patient_privacy_records to authenticated;
create trigger guard_privacy before update on public.patient_privacy_records for each row execute function private.guard_privacy_record();
-- O titular enxerga os próprios registros de privacidade.
create policy patient_privacy_records_read_own on public.patient_privacy_records for select to authenticated using (private.has_patient_access(patient_id));

alter table public.patient_clinical_records enable row level security;
alter table public.patient_events enable row level security;
revoke all on public.patient_clinical_records, public.patient_events from anon, authenticated;
grant select on public.patient_clinical_records, public.patient_events to authenticated;
create policy patient_clinical_records_read on public.patient_clinical_records for select to authenticated using (private.is_clinic_member(clinic_id, array['owner', 'nutritionist']));
create policy patient_events_read on public.patient_events for select to authenticated using (private.is_clinic_member(clinic_id, array['owner', 'nutritionist']));

-- 3. Funções de escrita do cadastro -----------------------------------------------
-- p_data usa os nomes das colunas. p_patient_id nulo cria; preenchido atualiza a ficha existente.
create or replace function public.save_patient(p_clinic_id uuid, p_patient_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target uuid := p_patient_id;
  before_data jsonb;
  after_data jsonb;
  changed text;
  new_email text := lower(nullif(trim(p_data->>'email'), ''));
begin
  if not private.is_clinic_member(p_clinic_id, array['owner', 'nutritionist']) then raise exception 'clinic_access_denied' using errcode = '42501'; end if;
  if target is null then
    insert into public.clinic_patients (clinic_id, display_name, status) values (p_clinic_id, trim(p_data->>'display_name'), 'active') returning id into target;
  else
    perform 1 from public.clinic_patients where id = target and clinic_id = p_clinic_id for update;
    if not found then raise exception 'patient_not_found' using errcode = 'P0002'; end if;
    select to_jsonb(p) || coalesce(to_jsonb(r), '{}'::jsonb) into before_data
      from public.clinic_patients p left join public.patient_clinical_records r on r.patient_id = p.id where p.id = target;
  end if;

  update public.clinic_patients set
    display_name = trim(p_data->>'display_name'), birth_date = nullif(p_data->>'birth_date', '')::date,
    phone = nullif(trim(p_data->>'phone'), ''), email = new_email, sex = nullif(p_data->>'sex', ''),
    occupation = nullif(trim(p_data->>'occupation'), ''), updated_at = now()
    where id = target;
  insert into public.patient_clinical_records as r (clinic_id, patient_id, goal, activity_routine, health_history, medications, supplements, allergies, intolerances, food_preferences, restrictions, clinical_notes)
    values (p_clinic_id, target, coalesce(p_data->>'goal', ''), coalesce(p_data->>'activity_routine', ''), coalesce(p_data->>'health_history', ''), coalesce(p_data->>'medications', ''), coalesce(p_data->>'supplements', ''), coalesce(p_data->>'allergies', ''), coalesce(p_data->>'intolerances', ''), coalesce(p_data->>'food_preferences', ''), coalesce(p_data->>'restrictions', ''), coalesce(p_data->>'clinical_notes', ''))
    on conflict (patient_id) do update set goal = excluded.goal, activity_routine = excluded.activity_routine, health_history = excluded.health_history,
      medications = excluded.medications, supplements = excluded.supplements, allergies = excluded.allergies, intolerances = excluded.intolerances,
      food_preferences = excluded.food_preferences, restrictions = excluded.restrictions, clinical_notes = excluded.clinical_notes, updated_at = now();

  if before_data is null then
    perform private.log_patient_event(p_clinic_id, target, 'created');
  else
    select to_jsonb(p) || to_jsonb(r) into after_data from public.clinic_patients p join public.patient_clinical_records r on r.patient_id = p.id where p.id = target;
    select string_agg(key, ',' order by key) into changed from jsonb_each(after_data)
      where key in ('display_name', 'birth_date', 'phone', 'email', 'sex', 'occupation', 'goal', 'activity_routine', 'health_history', 'medications', 'supplements', 'allergies', 'intolerances', 'food_preferences', 'restrictions', 'clinical_notes')
        and coalesce(value #>> '{}', '') <> coalesce(before_data->>key, '');
    if changed is not null then perform private.log_patient_event(p_clinic_id, target, 'updated', changed); end if;
    -- Trocar o e-mail invalida convites enviados ao endereço anterior.
    update public.patient_invitations set status = 'revoked'
      where clinic_patient_id = target and status = 'pending' and lower(email) is distinct from new_email;
  end if;
  return target;
end;
$$;

create or replace function public.set_patient_archived(p_patient_id uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare patient public.clinic_patients%rowtype;
begin
  select * into patient from public.clinic_patients where id = p_patient_id for update;
  if not found or not private.is_clinic_member(patient.clinic_id, array['owner', 'nutritionist']) then raise exception 'clinic_access_denied' using errcode = '42501'; end if;
  if (patient.status = 'archived') = p_archived then return; end if;
  update public.clinic_patients set status = case when p_archived then 'archived' else 'active' end,
    archived_at = case when p_archived then now() end, updated_at = now() where id = p_patient_id;
  if p_archived then update public.patient_invitations set status = 'revoked' where clinic_patient_id = p_patient_id and status = 'pending'; end if;
  perform private.log_patient_event(patient.clinic_id, p_patient_id, case when p_archived then 'archived' else 'reactivated' end);
end;
$$;

create or replace function public.log_patient_export(p_patient_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target_clinic uuid;
begin
  select clinic_id into target_clinic from public.clinic_patients where id = p_patient_id;
  if target_clinic is null or not private.is_clinic_member(target_clinic, array['owner', 'nutritionist']) then raise exception 'clinic_access_denied' using errcode = '42501'; end if;
  perform private.log_patient_event(target_clinic, p_patient_id, 'exported');
end;
$$;
revoke all on function public.save_patient(uuid, uuid, jsonb), public.set_patient_archived(uuid, boolean), public.log_patient_export(uuid) from public, anon;
grant execute on function public.save_patient(uuid, uuid, jsonb), public.set_patient_archived(uuid, boolean), public.log_patient_export(uuid) to authenticated;

-- 4. Aceite do convite: vincula a conta à ficha já existente ---------------------------
create or replace function public.accept_patient_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  current_email text;
  invite_row public.patient_invitations%rowtype;
begin
  if current_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select lower(u.email) into current_email from auth.users u where u.id = current_user_id and u.email_confirmed_at is not null;
  if current_email is null then raise exception 'confirmed_email_required' using errcode = '42501'; end if;
  select * into invite_row from public.patient_invitations i where i.id = p_invitation_id for update;
  if not found or lower(invite_row.email) <> current_email then raise exception 'invitation_invalid_or_expired' using errcode = '42501'; end if;
  -- Reabrir o mesmo link depois do aceite não muda nada.
  if invite_row.status = 'accepted' and private.has_patient_access(invite_row.clinic_patient_id) then return; end if;
  if invite_row.status <> 'pending' or invite_row.expires_at <= now() then raise exception 'invitation_invalid_or_expired' using errcode = '42501'; end if;
  if exists (select 1 from public.clinic_patients p where p.clinic_id = invite_row.clinic_id and p.patient_user_id = current_user_id and p.id <> invite_row.clinic_patient_id) then
    raise exception 'account_already_linked_in_clinic' using errcode = '23505';
  end if;
  update public.clinic_patients p set patient_user_id = current_user_id, status = 'active', updated_at = now()
    where p.id = invite_row.clinic_patient_id and p.clinic_id = invite_row.clinic_id and p.status <> 'archived'
      and (p.patient_user_id is null or p.patient_user_id = current_user_id);
  if not found then raise exception 'patient_record_already_linked' using errcode = '23505'; end if;
  insert into public.patient_access_grants(clinic_id, clinic_patient_id, patient_user_id, status)
    values (invite_row.clinic_id, invite_row.clinic_patient_id, current_user_id, 'active')
    on conflict (clinic_patient_id, patient_user_id) do update set status = 'active', revoked_at = null;
  insert into public.profiles(id, display_name) select current_user_id, p.display_name from public.clinic_patients p where p.id = invite_row.clinic_patient_id
    on conflict (id) do nothing;
  update public.patient_invitations set status = 'accepted', accepted_at = now() where id = invite_row.id;
  update public.patient_invitations set status = 'revoked' where clinic_patient_id = invite_row.clinic_patient_id and status = 'pending';
  perform private.log_patient_event(invite_row.clinic_id, invite_row.clinic_patient_id, 'invite_accepted');
end;
$$;

-- 5. Arquivos privados: consultório/ficha/documento -------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('patient-documents', 'patient-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create or replace function private.can_use_document_path(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clinic_patients p join public.clinic_members m on m.clinic_id = p.clinic_id
    where p.clinic_id::text = split_part(object_name, '/', 1) and p.id::text = split_part(object_name, '/', 2)
      and m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner', 'nutritionist')
  );
$$;
revoke all on function private.can_use_document_path(text) from public, anon;
grant execute on function private.can_use_document_path(text) to authenticated;
create policy patient_documents_files_read on storage.objects for select to authenticated using (bucket_id = 'patient-documents' and private.can_use_document_path(name));
create policy patient_documents_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'patient-documents' and private.can_use_document_path(name));

comment on table public.patient_privacy_records is 'Finalidade, base legal, prova e revogação por titular. A escolha da base legal precisa de validação jurídica.';
comment on table public.patient_events is 'Trilha da ficha. Só funções e gatilhos escrevem aqui.';
