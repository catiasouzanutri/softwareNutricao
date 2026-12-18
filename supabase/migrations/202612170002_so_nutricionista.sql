-- Só quem já tem registro em app_data é nutricionista. Ninguém cria um novo pelo app:
-- para liberar outra nutricionista, inclua a linha dela pelo painel.
revoke insert, delete on public.app_data from authenticated;

drop policy if exists patient_shares_dona on public.patient_shares;
create policy patient_shares_dona on public.patient_shares for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.app_data a where a.user_id = auth.uid()));

select count(*) as nutricionistas_cadastradas from public.app_data;
