-- O CRN fica opcional: a nutricionista ainda está em formação e não tem número
-- de registro. Antes, a função recusava um CRN vazio; agora só valida o
-- tamanho quando algo for preenchido.
create or replace function public.create_professional_workspace(
  p_display_name text, p_phone text, p_professional_name text, p_crn text default null, p_clinic_name text default null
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
     or (length(trim(coalesce(p_crn, ''))) > 0 and length(trim(coalesce(p_crn, ''))) not between 2 and 40)
     or length(trim(coalesce(p_clinic_name, ''))) not between 1 and 160 then
    raise exception 'invalid_registration_fields' using errcode = '22023';
  end if;

  insert into public.profiles(id, display_name, phone, professional_name, crn)
    values (current_user_id, trim(p_display_name), nullif(trim(p_phone), ''), trim(p_professional_name), nullif(trim(coalesce(p_crn, '')), ''));
  insert into public.clinics(name, created_by) values (trim(p_clinic_name), current_user_id) returning id into new_clinic_id;
  insert into public.clinic_members(clinic_id, user_id, role) values (new_clinic_id, current_user_id, 'owner');
  return new_clinic_id;
end;
$$;
revoke all on function public.create_professional_workspace(text, text, text, text, text) from public, anon;
grant execute on function public.create_professional_workspace(text, text, text, text, text) to authenticated;
