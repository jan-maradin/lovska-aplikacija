-- Faza 1, korak 4: popravki po svetovalcu zmogljivosti.
--  * Politike "for all" so podvajale SELECT z bralnimi politikami (multiple_permissive_policies):
--    razdeljene so na insert/update/delete.
--  * Indeksi za tuje ključe ustvaril.

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('lovisce', 'lovisce_pisanje', 'zasebno.je_vodstvo_ld(ld_id)'),
      ('revir', 'revir_pisanje', 'zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id))'),
      ('stalna_tocka', 'tocka_pisanje', 'zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id))'),
      ('pogon', 'pogon_pisanje', 'zasebno.je_vodstvo_lova(lov_id)'),
      ('stojisce_pogona', 'stojisce_pisanje', 'zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id))'),
      ('razporeditev', 'razporeditev_pisanje', 'zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id))'),
      ('udelezba_pes', 'upes_pisanje',
       'zasebno.moja_udelezba(udelezba_id) or zasebno.je_vodstvo_lova(zasebno.udelezba_lov(udelezba_id))')
    ) as t (tabela, politika, pogoj)
  loop
    execute format('drop policy %I on public.%I', r.politika, r.tabela);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)',
                   r.politika || '_dodajanje', r.tabela, r.pogoj);
    execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)',
                   r.politika || '_urejanje', r.tabela, r.pogoj, r.pogoj);
    execute format('create policy %I on public.%I for delete to authenticated using (%s)',
                   r.politika || '_brisanje', r.tabela, r.pogoj);
  end loop;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'dogodek', 'lov', 'lovisce', 'pes', 'pogon', 'porocilo', 'povabilo_clan', 'razporeditev',
    'revir', 'risba', 'stalna_tocka', 'stojisce_pogona', 'udelezba', 'udelezba_pes'
  ] loop
    execute format('create index if not exists %I on public.%I (ustvaril)', t || '_ustvaril_idx', t);
  end loop;
end;
$$;
