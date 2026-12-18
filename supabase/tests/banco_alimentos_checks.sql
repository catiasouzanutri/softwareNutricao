-- Conferência do banco de alimentos. Rode junto: migration + seed + seed + este arquivo.
-- Qualquer falha desfaz tudo. Os dados de teste são sempre desfeitos.
do $$
declare nutri uuid; official uuid; n integer; inserted integer; updated integer;
begin
  begin
  select user_id into nutri from public.app_data limit 1;
  select id into official from public.foods where source = 'taco' and source_id = '1';
  perform set_config('request.jwt.claims', json_build_object('sub', nutri, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', nutri::text, true);
  set local role authenticated;
  select count(*) into n from public.foods; if n <> 597 then raise exception 'FALHOU leitura: %', n; end if;
  update public.foods set name = 'x' where id = official; get diagnostics n = row_count; if n <> 0 then raise exception 'FALHOU: alterou oficial'; end if;
  insert into public.foods (owner_id, source, name, food_type, protein_g) values (nutri, 'manual', 'Teste', 'personalizado', 1);
  update public.foods set protein_g = 2 where owner_id = nutri;
  select count(*) into n from public.food_history; if n <> 1 then raise exception 'FALHOU historico: %', n; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  select count(*) into n from public.foods; if n <> 0 then raise exception 'FALHOU: outra conta leu %', n; end if;
  reset role;
  if has_table_privilege('anon', 'public.foods', 'select') then raise exception 'FALHOU: sem login consegue ler'; end if;
  select sum(inserted_rows), sum(updated_rows) into inserted, updated from public.import_batches;
  if inserted <> 597 or updated <> 0 then raise exception 'FALHOU repeticao: % inseridos, % atualizados', inserted, updated; end if;
  raise exception 'desfazer_teste';
  exception when raise_exception then
    if sqlerrm <> 'desfazer_teste' then raise; end if;
  end;
end $$;
select 'TUDO CERTO' as resultado, (select count(*) from public.foods) as alimentos,
  (select count(*) from public.foods where owner_id is not null) as testes_que_sobraram,
  pg_size_pretty(pg_total_relation_size('public.foods')) as tamanho_alimentos,
  pg_size_pretty(pg_database_size(current_database())) as tamanho_do_banco;
