-- Etapa 2: contas, clínicas, vínculos e políticas de isolamento.
-- Escritas privilegiadas são feitas pelas Edge Functions após validar a sessão.
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  phone text,
  professional_name text,
  crn text,
  created_at timestamptz not null default now()
);

create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.clinic_members (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'nutritionist', 'assistant')),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  primary key (clinic_id, user_id)
);

create table if not exists public.clinic_patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_user_id uuid references auth.users(id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  status text not null default 'invited' check (status in ('invited', 'active', 'archived')),
  created_at timestamptz not null default now(),
  unique (clinic_id, id),
  unique (clinic_id, patient_user_id)
);

create table if not exists public.patient_invitations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  clinic_patient_id uuid not null,
  email text not null,
  invited_by uuid not null references auth.users(id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (clinic_id, clinic_patient_id) references public.clinic_patients(clinic_id, id) on delete cascade
);

create table if not exists public.patient_access_grants (
  clinic_id uuid not null,
  clinic_patient_id uuid not null,
  patient_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (clinic_patient_id, patient_user_id),
  foreign key (clinic_id, clinic_patient_id) references public.clinic_patients(clinic_id, id) on delete cascade
);

create index if not exists clinic_members_user_status_idx on public.clinic_members(user_id, status);
create index if not exists clinic_patients_clinic_status_idx on public.clinic_patients(clinic_id, status);
create index if not exists clinic_patients_user_idx on public.clinic_patients(patient_user_id);
create index if not exists patient_invitations_clinic_status_idx on public.patient_invitations(clinic_id, status, expires_at);
create index if not exists patient_invitations_email_status_idx on public.patient_invitations(lower(email), status, expires_at);
create index if not exists patient_access_patient_status_idx on public.patient_access_grants(patient_user_id, status);

create or replace function private.is_clinic_member(target_clinic_id uuid, allowed_roles text[] default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clinic_members m
    where m.clinic_id = target_clinic_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and (allowed_roles is null or m.role = any(allowed_roles))
  );
$$;

create or replace function private.has_patient_access(target_patient_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.patient_access_grants g
    where g.clinic_patient_id = target_patient_id
      and g.patient_user_id = (select auth.uid())
      and g.status = 'active'
  );
$$;
revoke all on function private.is_clinic_member(uuid, text[]) from public, anon;
revoke all on function private.has_patient_access(uuid) from public, anon;
grant execute on function private.is_clinic_member(uuid, text[]) to authenticated;
grant execute on function private.has_patient_access(uuid) to authenticated;

-- Cadastro profissional: o papel de responsável é atribuído apenas a um novo
-- consultório criado por esta transação. Campos livres nunca concedem papel em
-- um consultório existente. A chamada exige sessão e e-mail confirmado.
create or replace function public.create_professional_workspace(
  p_display_name text, p_phone text, p_professional_name text, p_crn text, p_clinic_name text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  current_email text;
  new_clinic_id uuid;
begin
  if current_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select lower(u.email) into current_email from auth.users u
    where u.id = current_user_id and u.email_confirmed_at is not null;
  if current_email is null then raise exception 'confirmed_email_required' using errcode = '42501'; end if;
  if exists (select 1 from public.patient_invitations i where lower(i.email) = current_email and i.status = 'pending' and i.expires_at > now()) then
    raise exception 'pending_patient_invitation' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p where p.id = current_user_id) then
    raise exception 'profile_already_registered' using errcode = '23505';
  end if;
  if length(trim(coalesce(p_display_name, ''))) not between 1 and 120
     or length(trim(coalesce(p_professional_name, ''))) not between 1 and 120
     or length(trim(coalesce(p_crn, ''))) not between 2 and 40
     or length(trim(coalesce(p_clinic_name, ''))) not between 1 and 160 then
    raise exception 'invalid_registration_fields' using errcode = '22023';
  end if;

  insert into public.profiles(id, display_name, phone, professional_name, crn)
    values (current_user_id, trim(p_display_name), nullif(trim(p_phone), ''), trim(p_professional_name), trim(p_crn));
  insert into public.clinics(name, created_by) values (trim(p_clinic_name), current_user_id) returning id into new_clinic_id;
  insert into public.clinic_members(clinic_id, user_id, role) values (new_clinic_id, current_user_id, 'owner');
  return new_clinic_id;
end;
$$;

create or replace function public.accept_patient_invitation(p_invitation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  current_email text;
  invite_row public.patient_invitations%rowtype;
begin
  if current_user_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select lower(u.email) into current_email from auth.users u
    where u.id = current_user_id and u.email_confirmed_at is not null;
  if current_email is null then raise exception 'confirmed_email_required' using errcode = '42501'; end if;
  select * into invite_row from public.patient_invitations i where i.id = p_invitation_id for update;
  if not found or invite_row.status <> 'pending' or invite_row.expires_at <= now() or lower(invite_row.email) <> current_email then
    raise exception 'invitation_invalid_or_expired' using errcode = '42501';
  end if;
  update public.clinic_patients p set patient_user_id = current_user_id, status = 'active'
    where p.id = invite_row.clinic_patient_id and p.clinic_id = invite_row.clinic_id
      and (p.patient_user_id is null or p.patient_user_id = current_user_id);
  if not found then raise exception 'patient_record_already_linked' using errcode = '23505'; end if;
  insert into public.patient_access_grants(clinic_id, clinic_patient_id, patient_user_id, status)
    values (invite_row.clinic_id, invite_row.clinic_patient_id, current_user_id, 'active')
    on conflict (clinic_patient_id, patient_user_id) do update set status = 'active', revoked_at = null;
  insert into public.profiles(id, display_name)
    select current_user_id, p.display_name from public.clinic_patients p
      where p.id = invite_row.clinic_patient_id and p.clinic_id = invite_row.clinic_id
    on conflict (id) do nothing;
  update public.patient_invitations set status = 'accepted', accepted_at = now() where id = invite_row.id;
end;
$$;
revoke all on function public.create_professional_workspace(text, text, text, text, text) from public, anon;
revoke all on function public.accept_patient_invitation(uuid) from public, anon;
grant execute on function public.create_professional_workspace(text, text, text, text, text) to authenticated;
grant execute on function public.accept_patient_invitation(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.clinics enable row level security;
alter table public.clinic_members enable row level security;
alter table public.clinic_patients enable row level security;
alter table public.patient_invitations enable row level security;
alter table public.patient_access_grants enable row level security;

revoke all on public.profiles, public.clinics, public.clinic_members, public.clinic_patients, public.patient_invitations, public.patient_access_grants from anon, authenticated;
grant select on public.profiles, public.clinics, public.clinic_members, public.clinic_patients, public.patient_invitations, public.patient_access_grants to authenticated;

create policy profiles_read_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy clinics_read_member_or_patient on public.clinics for select to authenticated using (
  private.is_clinic_member(id) or exists (
    select 1 from public.patient_access_grants g where g.clinic_id = clinics.id and g.patient_user_id = (select auth.uid()) and g.status = 'active'
  )
);
create policy memberships_read_self_or_same_clinic on public.clinic_members for select to authenticated using (
  user_id = (select auth.uid()) or private.is_clinic_member(clinic_id)
);
create policy clinic_patients_read_staff_or_linked_patient on public.clinic_patients for select to authenticated using (
  private.is_clinic_member(clinic_id) or private.has_patient_access(id)
);
create policy invitations_read_clinic_staff on public.patient_invitations for select to authenticated using (
  private.is_clinic_member(clinic_id, array['owner', 'nutritionist'])
);
create policy patient_grants_read_patient_or_staff on public.patient_access_grants for select to authenticated using (
  patient_user_id = (select auth.uid()) or private.is_clinic_member(clinic_id)
);

comment on table public.profiles is 'Perfil de conta. A autorização vem de clinic_members e patient_access_grants, nunca de metadados editáveis.';
comment on table public.patient_access_grants is 'Vínculo explícito entre uma ficha de clínica e a conta de paciente autorizada.';
comment on table public.patient_invitations is 'Convites de uso único por e-mail, com prazo de validade.';
