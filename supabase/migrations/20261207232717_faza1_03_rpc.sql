-- Faza 1, korak 3: RPC funkcije (dejanja, ki jih RLS sama ne more varno izraziti) in Storage.
-- Vse funkcije: security definer, prazen search_path, izrecna preverba pravic na začetku.
-- Napake imajo errcode, ki ga odjemalec prevede v sporočilo:
--   42501 = ni pravic, P0002 = ne obstaja, 22023 = neveljaven vnos, 23514 = pravilo ni izpolnjeno.

-- ---------------------------------------------------------------------------
-- Pomožno
-- ---------------------------------------------------------------------------
create function zasebno.zahtevaj_prijavo(p_brez_anonimnih boolean default false) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Prijava je obvezna' using errcode = '42501';
  end if;
  if p_brez_anonimnih and zasebno.je_anonimen() then
    raise exception 'Za to dejanje potrebuješ račun' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;
revoke execute on function zasebno.zahtevaj_prijavo(boolean) from public, anon;
grant execute on function zasebno.zahtevaj_prijavo(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- LD in člani
-- ---------------------------------------------------------------------------

-- Ustvari LD; ustvarjalec postane skrbnik in gospodar.
create function public.ustvari_ld(p_ime text, p_sedez text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_ld uuid;
begin
  insert into public.lovska_druzina (ime, sedez) values (btrim(p_ime), nullif(btrim(p_sedez), ''))
  returning id into v_ld;
  insert into public.clanstvo (ld_id, profil_id, vloge)
  values (v_ld, v_uid, '{skrbnik,gospodar,vodja_lova,clan}');
  return v_ld;
end;
$$;

-- Podatki o povabilu za stran pred prijavo (ime LD, ali je še veljavno).
create function public.povabilo_info(p_zeton text)
returns table (ld_ime text, vloge public.vloga_ld[], veljavno boolean)
language sql stable security definer set search_path = '' as $$
  select d.ime, p.vloge,
         (not p.preklicano and p.sprejel is null and p.potece > now()) as veljavno
  from public.povabilo_clan p
  join public.lovska_druzina d on d.id = p.ld_id
  where p.zeton = p_zeton;
$$;

-- Sprejmi povabilo v LD; vrne ld_id.
create function public.sprejmi_povabilo(p_zeton text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_p public.povabilo_clan;
begin
  select * into v_p from public.povabilo_clan where zeton = p_zeton for update;
  if not found then
    raise exception 'Povabilo ne obstaja' using errcode = 'P0002';
  end if;
  if v_p.preklicano or v_p.potece <= now() then
    raise exception 'Povabilo je poteklo ali preklicano' using errcode = '23514';
  end if;
  if v_p.sprejel is not null and v_p.sprejel <> v_uid then
    raise exception 'Povabilo je že uporabljeno' using errcode = '23514';
  end if;

  insert into public.clanstvo (ld_id, profil_id, vloge)
  values (v_p.ld_id, v_uid, v_p.vloge)
  on conflict (ld_id, profil_id) do update
    set vloge = (
      select array_agg(distinct v order by v)
      from unnest(public.clanstvo.vloge || excluded.vloge) v
    );

  update public.povabilo_clan set sprejel = v_uid, sprejeto = now() where id = v_p.id;
  return v_p.ld_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Vabila in prijave na lov
-- ---------------------------------------------------------------------------

-- Število zasedenih mest (pridem, z gosti), brez ene udeležbe (pri spremembi odgovora).
create function zasebno.zasedena_mesta(p_lov uuid, p_razen uuid default null) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.udelezba
  where lov_id = p_lov and odgovor = 'pridem' and id is distinct from p_razen;
$$;
revoke execute on function zasebno.zasedena_mesta(uuid, uuid) from public, anon;
grant execute on function zasebno.zasedena_mesta(uuid, uuid) to authenticated;

-- Odgovor na vabilo: pridem / morda / ne pridem, želena vloga in psi.
create function public.odgovori_na_vabilo(
  p_lov uuid,
  p_odgovor public.odgovor_vabila,
  p_vloga public.vloga_lova default null,
  p_psi uuid[] default '{}',
  p_opomba text default null
) returns public.udelezba
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_lov public.lov;
  v_u public.udelezba;
begin
  if p_odgovor = 'vabljen' then
    raise exception 'Neveljaven odgovor' using errcode = '22023';
  end if;

  select * into v_lov from public.lov where id = p_lov;
  if not found then
    raise exception 'Lov ne obstaja' using errcode = 'P0002';
  end if;
  if v_lov.stanje not in ('objavljen', 'v_teku') then
    raise exception 'Prijave na ta lov niso odprte' using errcode = '23514';
  end if;
  if v_lov.rok_prijave is not null and now() > v_lov.rok_prijave then
    raise exception 'Rok za prijavo je potekel' using errcode = '23514';
  end if;

  select * into v_u from public.udelezba where lov_id = p_lov and profil_id = v_uid for update;
  if not found then
    raise exception 'Na ta lov nisi povabljen' using errcode = '42501';
  end if;

  if p_odgovor = 'pridem' and v_u.odgovor <> 'pridem' and v_lov.max_mest is not null
     and zasebno.zasedena_mesta(p_lov, v_u.id) >= v_lov.max_mest then
    raise exception 'Vsa mesta so zasedena' using errcode = '23514';
  end if;

  update public.udelezba
     set odgovor = p_odgovor,
         odgovorjeno_ob = now(),
         zelena_vloga = coalesce(p_vloga, zelena_vloga),
         opomba = coalesce(nullif(btrim(p_opomba), ''), opomba)
   where id = v_u.id
  returning * into v_u;

  -- Psi: samo lastni psi uporabnika iz iste LD.
  delete from public.udelezba_pes where udelezba_id = v_u.id and pes_id is not null;
  if p_odgovor <> 'ne_pridem' and coalesce(cardinality(p_psi), 0) > 0 then
    insert into public.udelezba_pes (udelezba_id, pes_id)
    select v_u.id, p.id from public.pes p
    where p.id = any (p_psi) and p.lastnik_id = v_uid and p.ld_id = v_lov.ld_id;
  end if;

  return v_u;
end;
$$;

-- Član doda gosta (ime in telefon); vrne žeton, s katerim gost prevzame udeležbo.
create function public.dodaj_gosta(
  p_lov uuid,
  p_ime text,
  p_telefon text default null,
  p_vloga public.vloga_lova default 'strelec'
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_lov public.lov;
  v_zeton text := zasebno.nov_zeton();
begin
  select * into v_lov from public.lov where id = p_lov;
  if not found then
    raise exception 'Lov ne obstaja' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.udelezba
    where lov_id = p_lov and profil_id = v_uid and not je_gost and odgovor in ('pridem', 'morda')
  ) and not zasebno.je_vodstvo_lova(p_lov) then
    raise exception 'Gosta lahko pripelje le prijavljen član' using errcode = '42501';
  end if;
  if v_lov.stanje not in ('osnutek', 'objavljen', 'v_teku') then
    raise exception 'Lov je zaključen' using errcode = '23514';
  end if;
  if v_lov.max_mest is not null and zasebno.zasedena_mesta(p_lov) >= v_lov.max_mest then
    raise exception 'Vsa mesta so zasedena' using errcode = '23514';
  end if;

  insert into public.udelezba (lov_id, gost_ime, gost_telefon, gostitelj_id, zeton_prevzema,
                               odgovor, odgovorjeno_ob, zelena_vloga)
  values (p_lov, btrim(p_ime), nullif(btrim(p_telefon), ''), v_uid, v_zeton,
          'pridem', now(), p_vloga);
  return v_zeton;
end;
$$;

-- Podatki o lovu za stran pred pridružitvijo (gost s povezavo ali QR, tudi brez prijave).
create function public.lov_po_zetonu(p_zeton text)
returns table (lov_id uuid, naziv text, datum date, zbor_cas time, ld_ime text, odprt boolean, vrsta text)
language sql stable security definer set search_path = '' as $$
  select l.id, l.naziv, l.datum, l.zbor_cas, d.ime,
         l.stanje in ('osnutek', 'objavljen', 'v_teku') and l.datum >= current_date - 1,
         'gost'
  from public.lov l join public.lovska_druzina d on d.id = l.ld_id
  where l.zeton_gostje = p_zeton
  union all
  select l.id, l.naziv, l.datum, l.zbor_cas, d.ime,
         u.profil_id is null and l.stanje in ('osnutek', 'objavljen', 'v_teku') and l.datum >= current_date - 1,
         'prevzem'
  from public.udelezba u
  join public.lov l on l.id = u.lov_id
  join public.lovska_druzina d on d.id = l.ld_id
  where u.zeton_prevzema = p_zeton;
$$;

-- Gost ali gonjač brez računa se pridruži s splošnim žetonom lova (QR na zboru ali povezava).
create function public.pridruzi_se_lovu(
  p_zeton text,
  p_ime text,
  p_telefon text default null,
  p_vloga public.vloga_lova default 'gonjac'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_lov public.lov;
  v_id uuid;
begin
  if char_length(btrim(coalesce(p_ime, ''))) < 2 then
    raise exception 'Vpiši ime in priimek' using errcode = '22023';
  end if;

  select * into v_lov from public.lov where zeton_gostje = p_zeton;
  if not found then
    raise exception 'Povezava ni veljavna' using errcode = 'P0002';
  end if;
  if v_lov.stanje not in ('osnutek', 'objavljen', 'v_teku') or v_lov.datum < current_date - 1 then
    raise exception 'Lov je zaključen' using errcode = '23514';
  end if;

  select id into v_id from public.udelezba where lov_id = v_lov.id and profil_id = v_uid;
  if found then
    return v_id;
  end if;

  if v_lov.max_mest is not null and zasebno.zasedena_mesta(v_lov.id) >= v_lov.max_mest then
    raise exception 'Vsa mesta so zasedena' using errcode = '23514';
  end if;

  insert into public.udelezba (lov_id, profil_id, gost_ime, gost_telefon, odgovor, odgovorjeno_ob, zelena_vloga)
  values (v_lov.id, v_uid, btrim(p_ime), nullif(btrim(p_telefon), ''), 'pridem', now(), p_vloga)
  returning id into v_id;

  update public.profil
     set ime = case when ime = '' then left(btrim(p_ime), 80) else ime end,
         telefon = coalesce(telefon, nullif(btrim(p_telefon), ''))
   where id = v_uid;

  return v_id;
end;
$$;

-- Gost prevzame udeležbo, ki jo je zanj ustvaril član (osebna povezava).
create function public.prevzemi_udelezbo(p_zeton text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_u public.udelezba;
begin
  select * into v_u from public.udelezba where zeton_prevzema = p_zeton for update;
  if not found then
    raise exception 'Povezava ni veljavna' using errcode = 'P0002';
  end if;
  if v_u.profil_id = v_uid then
    return v_u.lov_id;
  end if;
  if v_u.profil_id is not null then
    raise exception 'Povezava je že uporabljena' using errcode = '23514';
  end if;
  if exists (select 1 from public.udelezba where lov_id = v_u.lov_id and profil_id = v_uid) then
    raise exception 'Na ta lov si že prijavljen' using errcode = '23514';
  end if;

  update public.udelezba set profil_id = v_uid where id = v_u.id;
  update public.profil
     set ime = case when ime = '' then left(v_u.gost_ime, 80) else ime end,
         telefon = coalesce(telefon, v_u.gost_telefon)
   where id = v_uid;
  return v_u.lov_id;
end;
$$;

create function public.potrdi_pravila(p_lov uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_cas timestamptz;
begin
  update public.udelezba set pravila_potrjena_ob = coalesce(pravila_potrjena_ob, now())
   where lov_id = p_lov and profil_id = v_uid
  returning pravila_potrjena_ob into v_cas;
  if v_cas is null then
    raise exception 'Na ta lov nisi prijavljen' using errcode = '42501';
  end if;
  return v_cas;
end;
$$;

-- Udeleženec na zboru skenira QR (žeton zbora) in je zabeležen kot prisoten.
create function public.prijavi_prisotnost(p_zeton_zbor text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_lov public.lov;
begin
  select * into v_lov from public.lov where zeton_zbor = p_zeton_zbor;
  if not found then
    raise exception 'Koda ni veljavna' using errcode = 'P0002';
  end if;
  if v_lov.datum <> current_date and v_lov.datum <> current_date - 1 and v_lov.datum <> current_date + 1 then
    raise exception 'Prisotnost se beleži samo na dan lova' using errcode = '23514';
  end if;
  update public.udelezba
     set prisoten_ob = coalesce(prisoten_ob, now()),
         odgovor = case when odgovor = 'ne_pridem' then 'pridem' else odgovor end
   where lov_id = v_lov.id and profil_id = v_uid;
  if not found then
    raise exception 'Na ta lov nisi prijavljen' using errcode = '42501';
  end if;
  return v_lov.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Žreb
-- ---------------------------------------------------------------------------
-- Strelce naključno razporedi na stojišča pogona. Zaklenjena stojišča dobijo svojega človeka.
-- Kandidati: prisotni, ali (če še nihče ni prisoten) prijavljeni s »pridem«; brez tistih, ki imajo
-- v tem pogonu ročno določeno drugo vlogo (gonjač, vodnik psa).
create function public.izvedi_zreb(p_pogon uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_lov uuid := zasebno.pogon_lov(p_pogon);
  v_po_prisotnosti boolean;
  v_dodeljenih integer := 0;
  v_brez integer := 0;
  v_prostih integer := 0;
begin
  if v_lov is null then
    raise exception 'Pogon ne obstaja' using errcode = 'P0002';
  end if;
  if not zasebno.je_vodstvo_lova(v_lov) then
    raise exception 'Žreb lahko izvede samo vodstvo lova' using errcode = '42501';
  end if;
  if (select razporeditev_objavljena from public.pogon where id = p_pogon) then
    raise exception 'Razporeditev je že objavljena; najprej jo skrij' using errcode = '23514';
  end if;

  v_po_prisotnosti := exists (select 1 from public.udelezba where lov_id = v_lov and prisoten_ob is not null);

  -- Odstrani strelce brez zaklepa (ročne druge vloge ostanejo).
  delete from public.razporeditev where pogon_id = p_pogon and vloga = 'strelec';

  -- Zaklenjena stojišča.
  insert into public.razporeditev (pogon_id, udelezba_id, vloga, stojisce_pogona_id, iz_zreba)
  select p_pogon, s.zaklenjeno_za, 'strelec', s.id, false
  from public.stojisce_pogona s
  join public.udelezba u on u.id = s.zaklenjeno_za and u.lov_id = v_lov
  where s.pogon_id = p_pogon
    and not exists (select 1 from public.razporeditev r where r.pogon_id = p_pogon and r.udelezba_id = s.zaklenjeno_za);

  -- Naključna razporeditev ostalih kandidatov na prosta stojišča; odvečni ostanejo brez stojišča.
  with kandidati as (
    select u.id
    from public.udelezba u
    where u.lov_id = v_lov
      and coalesce(u.zelena_vloga, 'strelec') = 'strelec'
      and (case when v_po_prisotnosti then u.prisoten_ob is not null else u.odgovor = 'pridem' end)
      and not exists (select 1 from public.razporeditev r where r.pogon_id = p_pogon and r.udelezba_id = u.id)
  ), prosta as (
    select s.id, row_number() over (order by random()) as rn
    from public.stojisce_pogona s
    where s.pogon_id = p_pogon
      and not exists (select 1 from public.razporeditev r where r.stojisce_pogona_id = s.id)
  ), ljudje as (
    select k.id, row_number() over (order by random()) as rn from kandidati k
  )
  insert into public.razporeditev (pogon_id, udelezba_id, vloga, stojisce_pogona_id, iz_zreba)
  select p_pogon, l.id, 'strelec', p.id, true
  from ljudje l left join prosta p on p.rn = l.rn;

  select count(*) filter (where stojisce_pogona_id is not null),
         count(*) filter (where stojisce_pogona_id is null)
    into v_dodeljenih, v_brez
  from public.razporeditev where pogon_id = p_pogon and vloga = 'strelec';

  select count(*) into v_prostih from public.stojisce_pogona s
  where s.pogon_id = p_pogon and not exists (select 1 from public.razporeditev r where r.stojisce_pogona_id = s.id);

  return jsonb_build_object('dodeljenih', v_dodeljenih, 'brez_stojisca', v_brez, 'prostih_stojisc', v_prostih);
end;
$$;

-- ---------------------------------------------------------------------------
-- Predloga lova
-- ---------------------------------------------------------------------------
create function public.kopiraj_lov(p_lov uuid, p_datum date, p_naziv text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_star public.lov;
  v_nov uuid;
  v_pogon record;
  v_nov_pogon uuid;
begin
  select * into v_star from public.lov where id = p_lov;
  if not found then
    raise exception 'Lov ne obstaja' using errcode = 'P0002';
  end if;
  if not (zasebno.je_vodstvo_lova(p_lov)
          or zasebno.ima_vlogo_ld(v_star.ld_id, '{vodja_lova}')) then
    raise exception 'Ni pravic za kopiranje lova' using errcode = '42501';
  end if;

  insert into public.lov (ld_id, lovisce_id, naziv, datum, zbor_cas, zbor_kraj, zbor_opis, opomba, pravila,
                          vodja_id, stanje, rok_prijave, max_mest, predloga_iz, divji_prasic)
  values (v_star.ld_id, v_star.lovisce_id, coalesce(nullif(btrim(p_naziv), ''), v_star.naziv), p_datum,
          v_star.zbor_cas, v_star.zbor_kraj, v_star.zbor_opis, v_star.opomba, v_star.pravila,
          v_uid, 'osnutek', null, v_star.max_mest, v_star.id, v_star.divji_prasic)
  returning id into v_nov;

  for v_pogon in select * from public.pogon where lov_id = p_lov order by zap_st loop
    insert into public.pogon (lov_id, zap_st, ime, obmocje, smer_gonje, pot_gonjacev)
    values (v_nov, v_pogon.zap_st, v_pogon.ime, v_pogon.obmocje, v_pogon.smer_gonje, v_pogon.pot_gonjacev)
    returning id into v_nov_pogon;

    insert into public.stojisce_pogona (pogon_id, stalna_tocka_id, oznaka, polozaj, zaporedje)
    select v_nov_pogon, s.stalna_tocka_id, s.oznaka, s.polozaj, s.zaporedje
    from public.stojisce_pogona s where s.pogon_id = v_pogon.id;
  end loop;

  -- Vodja je udeleženec svojega lova.
  insert into public.udelezba (lov_id, profil_id, odgovor, odgovorjeno_ob, zelena_vloga)
  values (v_nov, v_uid, 'pridem', now(), 'strelec');

  return v_nov;
end;
$$;

-- ---------------------------------------------------------------------------
-- Paket lova za delo brez signala (security invoker: velja RLS klicatelja)
-- ---------------------------------------------------------------------------
create function public.paket_lova(p_lov uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'verzija', 1,
    'ustvarjeno', now(),
    'lov', (
      select to_jsonb(l) - 'zbor_kraj' - 'zeton_gostje' - 'zeton_zbor'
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

-- ---------------------------------------------------------------------------
-- Poročilo
-- ---------------------------------------------------------------------------
create function public.potrdi_porocilo(p_lov uuid, p_opombe text default null) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_cas timestamptz := now();
begin
  if not zasebno.je_vodstvo_lova(p_lov) then
    raise exception 'Poročilo lahko potrdi samo vodstvo lova' using errcode = '42501';
  end if;
  if zasebno.lov_zaklenjen(p_lov) then
    raise exception 'Poročilo je že potrjeno' using errcode = '23514';
  end if;

  update public.lov set stanje = 'koncan' where id = p_lov;

  insert into public.porocilo (lov_id, opombe, potrdil, potrjeno_ob)
  values (p_lov, p_opombe, v_uid, v_cas)
  on conflict (lov_id) do update
    set opombe = coalesce(excluded.opombe, public.porocilo.opombe),
        potrdil = excluded.potrdil,
        potrjeno_ob = excluded.potrjeno_ob;
  return v_cas;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pravice za RPC
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.ustvari_ld(text, text),
  public.povabilo_info(text),
  public.sprejmi_povabilo(text),
  public.odgovori_na_vabilo(uuid, public.odgovor_vabila, public.vloga_lova, uuid[], text),
  public.dodaj_gosta(uuid, text, text, public.vloga_lova),
  public.lov_po_zetonu(text),
  public.pridruzi_se_lovu(text, text, text, public.vloga_lova),
  public.prevzemi_udelezbo(text),
  public.potrdi_pravila(uuid),
  public.prijavi_prisotnost(text),
  public.izvedi_zreb(uuid),
  public.kopiraj_lov(uuid, date, text),
  public.paket_lova(uuid),
  public.potrdi_porocilo(uuid, text)
to authenticated;
-- Stran pred prijavo: ime LD pri povabilu in podatki o lovu pri povezavi za goste.
grant execute on function public.povabilo_info(text), public.lov_po_zetonu(text) to anon;

-- ---------------------------------------------------------------------------
-- Storage: fotografije stalnih točk, pot "{ld_id}/{ime}"
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotografije', 'fotografije', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy fotografije_branje on storage.objects for select to authenticated
  using (bucket_id = 'fotografije' and zasebno.je_clan_ld(zasebno.ld_iz_poti(name)));
create policy fotografije_dodajanje on storage.objects for insert to authenticated
  with check (bucket_id = 'fotografije' and zasebno.je_vodstvo_ld(zasebno.ld_iz_poti(name)));
create policy fotografije_urejanje on storage.objects for update to authenticated
  using (bucket_id = 'fotografije' and zasebno.je_vodstvo_ld(zasebno.ld_iz_poti(name)))
  with check (bucket_id = 'fotografije' and zasebno.je_vodstvo_ld(zasebno.ld_iz_poti(name)));
create policy fotografije_brisanje on storage.objects for delete to authenticated
  using (bucket_id = 'fotografije' and zasebno.je_vodstvo_ld(zasebno.ld_iz_poti(name)));
