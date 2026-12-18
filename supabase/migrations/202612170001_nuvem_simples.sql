-- Nuvem simples: os dados de cada nutricionista ficam em um único registro, e o
-- paciente lê só o que foi compartilhado, por um link secreto, sem login.
-- Não depende das outras tabelas do projeto.

create table if not exists public.app_data (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.patient_shares (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  patient_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, patient_id)
);

alter table public.app_data enable row level security;
alter table public.patient_shares enable row level security;

drop policy if exists app_data_dona on public.app_data;
create policy app_data_dona on public.app_data for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists patient_shares_dona on public.patient_shares;
create policy patient_shares_dona on public.patient_shares for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.app_data, public.patient_shares from anon;
grant select, insert, update, delete on public.app_data, public.patient_shares to authenticated;

-- Única porta do paciente: devolve um compartilhamento a quem tem o código dele.
create or replace function public.get_patient_share(p_token uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$ select payload from public.patient_shares where token = p_token $$;

revoke all on function public.get_patient_share(uuid) from public;
grant execute on function public.get_patient_share(uuid) to anon, authenticated;
