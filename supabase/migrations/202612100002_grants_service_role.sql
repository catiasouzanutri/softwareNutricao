-- A função do convite (create-patient-invite) usa a service_role para checar
-- a clínica e a ficha antes de convidar, e para registrar o convite e o evento.
-- As concessões da migração anterior foram só para "authenticated"; a
-- service_role precisa das suas próprias, senão a Edge Function não consegue ler.
grant select on public.clinic_members, public.clinic_patients to service_role;
grant select, insert, update, delete on public.patient_invitations to service_role;
grant insert on public.patient_events to service_role;
