-- Faza 1, korak 8: žetonov lova in prevzema odjemalec ne more več prebrati iz tabel.
-- Prej (07) jih je aplikacija nehala brati; žetone lova vrne zetoni_lova (samo vodstvo),
-- žeton prevzema pa dodaj_gosta (samo gostitelju, ob dodajanju).
--
-- POZOR za prihodnje migracije: branje lov in udelezba je odslej dodeljeno po stolpcih.
-- Nov stolpec v teh tabelah je za authenticated neviden, dokler mu ne dodaš
-- »grant select (<stolpec>) on public.<tabela> to authenticated«.

-- paket_lova teče s pravicami uporabnika: brez branja cele vrstice (to_jsonb(l)), le izbrani stolpci.
create or replace function public.paket_lova(p_lov uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'verzija', 1,
    'ustvarjeno', now(),
    'lov', (
      select jsonb_build_object(
               'id', l.id, 'ld_id', l.ld_id, 'lovisce_id', l.lovisce_id, 'naziv', l.naziv, 'datum', l.datum,
               'zbor_cas', l.zbor_cas, 'zbor_opis', l.zbor_opis, 'opomba', l.opomba, 'pravila', l.pravila,
               'vodja_id', l.vodja_id, 'namestnik_id', l.namestnik_id, 'stanje', l.stanje,
               'rok_prijave', l.rok_prijave, 'max_mest', l.max_mest, 'predloga_iz', l.predloga_iz,
               'divji_prasic', l.divji_prasic, 'kontrolni_seznam', l.kontrolni_seznam, 'ustvaril', l.ustvaril,
               'ustvarjeno', l.ustvarjeno, 'spremenjeno', l.spremenjeno, 'razlicica', l.razlicica)
             || jsonb_build_object('zbor_kraj', extensions.st_asgeojson(l.zbor_kraj)::jsonb,
                                   'ld_ime', (select d.ime from public.lovska_druzina d where d.id = l.ld_id))
      from public.lov l where l.id = p_lov
    ),
    'lovisce', (
      select jsonb_build_object('id', v.id, 'ime', v.ime, 'meja', extensions.st_asgeojson(v.meja)::jsonb)
      from public.lovisce v join public.lov l on l.lovisce_id = v.id where l.id = p_lov
    ),
    'tocke', coalesce((
      select jsonb_agg(to_jsonb(t) - 'polozaj' || jsonb_build_object('polozaj', extensions.st_asgeojson(t.polozaj)::jsonb))
      from public.stalna_tocka t join public.lov l on l.lovisce_id = t.lovisce_id
      where l.id = p_lov and t.aktivna
    ), '[]'::jsonb),
    'pogoni', coalesce((
      select jsonb_agg(
        to_jsonb(p) - 'obmocje' - 'smer_gonje' - 'pot_gonjacev'
        || jsonb_build_object(
             'obmocje', extensions.st_asgeojson(p.obmocje)::jsonb,
             'smer_gonje', extensions.st_asgeojson(p.smer_gonje)::jsonb,
             'pot_gonjacev', extensions.st_asgeojson(p.pot_gonjacev)::jsonb,
             'stojisca', coalesce((
               select jsonb_agg(to_jsonb(s) - 'polozaj' || jsonb_build_object('polozaj', extensions.st_asgeojson(s.polozaj)::jsonb)
                                order by s.zaporedje, s.oznaka)
               from public.stojisce_pogona s where s.pogon_id = p.id), '[]'::jsonb),
             'razporeditev', coalesce((
               select jsonb_agg(to_jsonb(r)) from public.razporeditev r where r.pogon_id = p.id), '[]'::jsonb)
           )
        order by p.zap_st)
      from public.pogon p where p.lov_id = p_lov
    ), '[]'::jsonb),
    'udelezenci', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', u.id, 'profil_id', u.profil_id, 'je_gost', u.je_gost,
        'ime', coalesce(u.gost_ime, nullif(btrim(pr.ime || ' ' || pr.priimek), ''), 'Udeleženec'),
        'telefon', coalesce(u.gost_telefon, pr.telefon),
        'odgovor', u.odgovor, 'zelena_vloga', u.zelena_vloga, 'dodatne_naloge', u.dodatne_naloge,
        'prisoten_ob', u.prisoten_ob, 'gostitelj_id', u.gostitelj_id))
      from public.udelezba u left join public.profil pr on pr.id = u.profil_id
      where u.lov_id = p_lov
    ), '[]'::jsonb),
    'risbe', coalesce((
      select jsonb_agg(to_jsonb(r) - 'geom' || jsonb_build_object('geom', extensions.st_asgeojson(r.geom)::jsonb))
      from public.risba r join public.lov l on l.id = p_lov
      where r.lov_id = p_lov or r.lovisce_id = l.lovisce_id
    ), '[]'::jsonb)
  )
  where exists (select 1 from public.lov where id = p_lov);
$$;

-- Branje po stolpcih: vse razen žetonov. Pisanje (insert/update/delete) ostane na ravni tabele;
-- žetone ob pisanju odjemalca prezre sprožilec b_zetoni (07).
revoke select on public.lov from authenticated;
grant select (id, ld_id, lovisce_id, naziv, datum, zbor_cas, zbor_kraj, zbor_opis, opomba, pravila,
              vodja_id, namestnik_id, stanje, rok_prijave, max_mest, predloga_iz, divji_prasic,
              kontrolni_seznam, ustvaril, ustvarjeno, spremenjeno, razlicica)
  on public.lov to authenticated;

revoke select on public.udelezba from authenticated;
grant select (id, lov_id, profil_id, gost_ime, gost_telefon, gostitelj_id, je_gost, odgovor, odgovorjeno_ob,
              zelena_vloga, dodatne_naloge, prisoten_ob, pravila_potrjena_ob, mentor_udelezba_id, opomba,
              ustvaril, ustvarjeno, spremenjeno, razlicica, vloga_potrjena)
  on public.udelezba to authenticated;
