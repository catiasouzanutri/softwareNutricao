begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nutri-a@example.test', '', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nutri-b@example.test', '', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'patient@example.test', '', now(), now(), now());

insert into public.profiles (id, display_name) values
 ('00000000-0000-0000-0000-000000000001', 'Nutri A'),
 ('00000000-0000-0000-0000-000000000002', 'Nutri B'),
 ('00000000-0000-0000-0000-000000000003', 'Paciente');

insert into public.clinics (id, name, created_by) values
 ('10000000-0000-0000-0000-000000000001', 'Clínica A', '00000000-0000-0000-0000-000000000001'),
 ('10000000-0000-0000-0000-000000000002', 'Clínica B', '00000000-0000-0000-0000-000000000002');
insert into public.clinic_members (clinic_id, user_id, role) values
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'owner'),
 ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'owner');
insert into public.clinic_patients (id, clinic_id, patient_user_id, display_name, status) values
 ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Paciente A', 'active'),
 ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', null, 'Paciente B', 'invited');
insert into public.patient_access_grants (clinic_id, clinic_patient_id, patient_user_id) values
 ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*)::int from public.profiles), 1, 'professional can only read own profile');
select is((select count(*)::int from public.clinics), 1, 'professional cannot read another clinic');
select is((select count(*)::int from public.clinic_patients where clinic_id = '10000000-0000-0000-0000-000000000002'), 0, 'professional cannot read another clinic patients');
select throws_ok($$insert into public.clinic_members(clinic_id,user_id,role) values ('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','owner')$$, '42501', null, 'browser cannot assign itself a role');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is((select count(*)::int from public.clinic_patients), 1, 'patient can only read its linked clinic record');
select is((select count(*)::int from public.clinics), 1, 'patient can only see clinic with active grant');
select is((select count(*)::int from public.patient_access_grants), 1, 'patient can only read own grant');
select throws_ok($$update public.profiles set display_name = 'Nutri B' where id = '00000000-0000-0000-0000-000000000001'$$, '42501', null, 'patient cannot update another profile');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select is((select count(*)::int from public.patient_invitations), 0, 'different clinic staff cannot read another clinics invitations');
select * from finish();
rollback;
