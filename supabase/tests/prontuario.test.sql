begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nutri-a@example.test', '', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nutri-b@example.test', '', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@example.test', '', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'recepcao@example.test', '', now(), now(), now());
insert into public.clinics (id, name, created_by) values
  ('10000000-0000-0000-0000-000000000001', 'Clínica A', '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', 'Clínica B', '00000000-0000-0000-0000-000000000002');
insert into public.clinic_members (clinic_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'owner'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', 'assistant'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'owner');
create temp table ctx (patient uuid, invite uuid); insert into ctx values (null, null); grant all on ctx to authenticated;

-- Profissional A cadastra e edita
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
update ctx set patient = public.save_patient('10000000-0000-0000-0000-000000000001', null, '{"display_name":"Ana Teste","email":"Ana@Example.test","birth_date":"1990-05-02","allergies":"Camarão"}');
select is((select email from public.clinic_patients), 'ana@example.test', 'cadastro normaliza o e-mail');
select is((select allergies from public.patient_clinical_records), 'Camarão', 'dados clínicos ficam na tabela separada');
select throws_ok($$select public.save_patient('10000000-0000-0000-0000-000000000001', null, '{"display_name":"Ana Dois","email":"ANA@example.test"}')$$, '23505', null, 'mesmo e-mail não gera segunda ficha');
select throws_ok($$select public.save_patient('10000000-0000-0000-0000-000000000002', null, '{"display_name":"Invasão"}')$$, '42501', null, 'não cadastra em outra clínica');
select lives_ok($$select public.save_patient('10000000-0000-0000-0000-000000000001', (select patient from ctx), '{"display_name":"Ana Teste","email":"ana@example.test","birth_date":"1990-05-02","allergies":"Camarão e amendoim"}')$$, 'edita a ficha');
select is((select detail from public.patient_events where type = 'updated'), 'allergies', 'trilha guarda só o nome do campo alterado');
select throws_ok($$insert into public.patient_events (clinic_id, patient_id, type) select '10000000-0000-0000-0000-000000000001', patient, 'created' from ctx$$, '42501', null, 'navegador não escreve na trilha');

-- Registros da ficha
select lives_ok($$insert into public.patient_consultations (clinic_id, patient_id, date, kind, notes) select '10000000-0000-0000-0000-000000000001', patient, '2026-12-01', 'Retorno', 'x' from ctx$$, 'registra consulta');
select throws_ok($$update public.patient_consultations set notes = 'y'$$, '42501', null, 'consulta não é reescrita');
select lives_ok($$update public.patient_consultations set removed_at = now()$$, 'remove consulta de forma lógica');
select is((select count(*)::int from public.patient_events where type = 'entry_removed'), 1, 'remoção entra na trilha');
select throws_ok($$delete from public.patient_consultations$$, '42501', null, 'navegador não apaga prontuário');
select lives_ok($$insert into public.patient_goals (clinic_id, patient_id, date, title) select '10000000-0000-0000-0000-000000000001', patient, '2026-12-01', 'Beber água' from ctx$$, 'registra meta');
select lives_ok($$update public.patient_goals set status = 'done', closed_on = '2026-12-09'$$, 'conclui meta');

-- Privacidade
select lives_ok($$insert into public.patient_privacy_records (clinic_id, patient_id, date, purpose, legal_basis, granted_by, channel, notice_version) select '10000000-0000-0000-0000-000000000001', patient, '2026-12-01', 'Fotos', 'consent', 'Ana', 'Assinado em papel', '1' from ctx$$, 'registra consentimento');
select throws_ok($$update public.patient_privacy_records set purpose = 'Outra'$$, '42501', null, 'consentimento não é reescrito');
select lives_ok($$update public.patient_privacy_records set revoked_at = now(), revoked_reason = 'Pedido'$$, 'revoga consentimento');
select throws_ok($$update public.patient_privacy_records set revoked_at = null$$, '42501', null, 'revogação não é desfeita');

-- Outra clínica e recepção
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select is((select count(*)::int from public.patient_clinical_records) + (select count(*)::int from public.patient_goals) + (select count(*)::int from public.patient_events), 0, 'outra clínica não lê o prontuário');
select throws_ok($$select public.set_patient_archived((select patient from ctx), true)$$, '42501', null, 'outra clínica não arquiva');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select is((select count(*)::int from public.patient_clinical_records), 0, 'recepção não lê dados de saúde');

-- Convite vincula à mesma ficha
reset role;
with novo as (insert into public.patient_invitations (clinic_id, clinic_patient_id, email, invited_by, expires_at)
  select '10000000-0000-0000-0000-000000000001', patient, 'ana@example.test', '00000000-0000-0000-0000-000000000001', now() + interval '1 hour' from ctx returning id)
update ctx set invite = novo.id from novo;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select throws_ok($$select public.accept_patient_invitation((select invite from ctx))$$, '42501', null, 'outro e-mail não aceita o convite');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select lives_ok($$select public.accept_patient_invitation((select invite from ctx))$$, 'paciente aceita o convite');
select lives_ok($$select public.accept_patient_invitation((select invite from ctx))$$, 'reabrir o link aceito não dá erro');
select is((select id from public.clinic_patients), (select patient from ctx), 'conta ligada à ficha que já existia, sem duplicar');
select is((select count(*)::int from public.patient_clinical_records), 0, 'paciente não lê as anotações clínicas');
select is((select count(*)::int from public.patient_privacy_records), 1, 'paciente lê seus registros de privacidade');
select * from finish();
rollback;
