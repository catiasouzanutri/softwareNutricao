-- Avaliação antropométrica completa: circunferências, dobras, protocolo, profissional,
-- equipamento e resultados. Fica junto do registro, com as mesmas regras de acesso (RLS)
-- e de remoção lógica de patient_measurements.
alter table public.patient_measurements
  add column if not exists details jsonb
  check (details is null or (jsonb_typeof(details) = 'object' and length(details::text) <= 20000));
