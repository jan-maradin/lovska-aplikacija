-- Faza 1, korak 7: varnostni popravki po reviziji arhitekture (december 2026).
-- Vse je aditivno ali »create or replace« z združljivim podpisom: trenutni main dela naprej.
-- Odvzem branja žetonov iz tabel (lov.zeton_*, udelezba.zeton_prevzema) je v ločeni migraciji,
-- ko main žetonov ne bere več neposredno.

-- ---------------------------------------------------------------------------
-- 1. Žetoni lova samo za vodstvo (RPC namesto branja stolpcev)
-- ---------------------------------------------------------------------------
create function public.zetoni_lova(p_lov uuid)
returns table (zeton_gostje text, zeton_zbor text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform zasebno.zahtevaj_prijavo(true);
  if not zasebno.je_vodstvo_lova(p_lov) then
    raise exception 'Žetone lova vidi samo vodstvo lova' using errcode = '42501';
  end if;
  return query select l.zeton_gostje, l.zeton_zbor from public.lov l where l.id = p_lov;
end;
$$;

-- Nova povezava za goste (stara preneha delovati), npr. ko je ušla iz skupine.
create function public.zamenjaj_zeton_gostje(p_lov uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_zeton text := zasebno.nov_zeton();
begin
  perform zasebno.zahtevaj_prijavo(true);
  if not zasebno.je_vodstvo_lova(p_lov) then
    raise exception 'Povezavo lahko zamenja samo vodstvo lova' using errcode = '42501';
  end if;
  update public.lov set zeton_gostje = v_zeton where id = p_lov;
  return v_zeton;
end;
$$;

-- Žetone ustvarja samo strežnik: odjemalec jih ob vstavljanju ali urejanju lova ne more nastaviti.
-- (Znotraj RPC security definer je current_user lastnik funkcije, ne authenticated.)
create function zasebno.zetoni_streznik() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.zeton_gostje := zasebno.nov_zeton();
      new.zeton_zbor := zasebno.nov_zeton();
    else
      new.zeton_gostje := old.zeton_gostje;
      new.zeton_zbor := old.zeton_zbor;
    end if;
  end if;
  return new;
end;
$$;
create trigger b_zetoni before insert or update on public.lov
  for each row execute function zasebno.zetoni_streznik();

-- ---------------------------------------------------------------------------
-- 2. Gostje s povezavo: vlogo strelca potrdi vodja; omejeno število; zaklep pri štetju mest
-- ---------------------------------------------------------------------------
alter table public.udelezba add column vloga_potrjena boolean not null default true;
comment on column public.udelezba.vloga_potrjena is
  'false: gost s povezavo je izbral vlogo z orožjem; do potrditve vodje ni v žrebu.';

-- Največ udeležencev, ki se lovu pridružijo sami s povezavo (zaščita pred množičnimi prijavami).
create function zasebno.najvec_s_povezavo() returns integer
language sql immutable set search_path = '' as $$ select 60 $$;

create or replace function public.pridruzi_se_lovu(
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

  -- zaklep vrstice lova: sočasne prijave ne smejo preseči omejitev
  select * into v_lov from public.lov where zeton_gostje = p_zeton for update;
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
  if (select count(*) from public.udelezba u
      where u.lov_id = v_lov.id and u.je_gost and u.gostitelj_id is null) >= zasebno.najvec_s_povezavo() then
    raise exception 'S povezavo se je pridružilo največje dovoljeno število ljudi' using errcode = '23514';
  end if;

  insert into public.udelezba (lov_id, profil_id, gost_ime, gost_telefon, odgovor, odgovorjeno_ob,
                               zelena_vloga, vloga_potrjena)
  values (v_lov.id, v_uid, btrim(p_ime), nullif(btrim(p_telefon), ''), 'pridem', now(), p_vloga,
          coalesce(p_vloga, 'gonjac') not in ('strelec', 'gonjac_z_orozjem'))
  returning id into v_id;

  update public.profil
     set ime = case when ime = '' then left(btrim(p_ime), 80) else ime end,
         telefon = coalesce(telefon, nullif(btrim(p_telefon), ''))
   where id = v_uid;

  return v_id;
end;
$$;

create or replace function public.dodaj_gosta(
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
  select * into v_lov from public.lov where id = p_lov for update;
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

create or replace function public.odgovori_na_vabilo(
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

  select * into v_lov from public.lov where id = p_lov for update;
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
  if not found or not zasebno.je_udelezenec(p_lov) then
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

create or replace function public.potrdi_pravila(p_lov uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo();
  v_cas timestamptz;
begin
  if not zasebno.je_udelezenec(p_lov) then
    raise exception 'Na ta lov nisi prijavljen' using errcode = '42501';
  end if;
  update public.udelezba set pravila_potrjena_ob = coalesce(pravila_potrjena_ob, now())
   where lov_id = p_lov and profil_id = v_uid
  returning pravila_potrjena_ob into v_cas;
  if v_cas is null then
    raise exception 'Na ta lov nisi prijavljen' using errcode = '42501';
  end if;
  return v_cas;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Dostop poteče: nekdanji udeleženci in izključeni člani
-- ---------------------------------------------------------------------------
-- Član LD lova: vedno. Gost: 36 ur po začetku dneva lova. Drugi (npr. lovec iz druge LD
-- ali izključen član): 14 dni po dnevu lova. Vodstvo lova: vedno.
create or replace function zasebno.je_udelezenec(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.udelezba u
    join public.lov l on l.id = u.lov_id
    where u.lov_id = p_lov
      and u.profil_id = (select auth.uid())
      and (
        zasebno.je_clan_ld(l.ld_id)
        or (u.je_gost and now() < l.datum::timestamptz + interval '36 hours')
        or (not u.je_gost and now() < l.datum::timestamptz + interval '14 days')
      )
  ) or zasebno.je_vodstvo_lova(p_lov);
$$;

-- Lovišče vidi udeleženec le okoli lova (od kadar koli prej do dva dni po njem), ne za vedno.
create or replace function zasebno.udelezen_na_lovisce(p_lovisce uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lov l
    where l.lovisce_id = p_lovisce
      and l.datum >= current_date - 2
      and zasebno.je_udelezenec(l.id)
  );
$$;

-- Lastna udeležba velja, dokler velja dostop do lova (potekel gost ne ureja več psov ipd.).
create or replace function zasebno.moja_udelezba(p_udelezba uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.udelezba u
    where u.id = p_udelezba and u.profil_id = (select auth.uid()) and zasebno.je_udelezenec(u.lov_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- 4. Žreb: zaklenjeno stojišče le prisotnemu; nepotrjeni strelci ne; en žreb naenkrat
-- ---------------------------------------------------------------------------
create or replace function public.izvedi_zreb(p_pogon uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := zasebno.zahtevaj_prijavo(true);
  v_lov uuid := zasebno.pogon_lov(p_pogon);
  v_po_prisotnosti boolean;
  v_dodeljenih integer := 0;
  v_brez integer := 0;
  v_prostih integer := 0;
  v_odsotnih integer := 0;
begin
  if v_lov is null then
    raise exception 'Pogon ne obstaja' using errcode = 'P0002';
  end if;
  if not zasebno.je_vodstvo_lova(v_lov) then
    raise exception 'Žreb lahko izvede samo vodstvo lova' using errcode = '42501';
  end if;
  -- en žreb na pogon naenkrat (vodja in namestnik hkrati)
  perform 1 from public.pogon where id = p_pogon for update;
  if (select razporeditev_objavljena from public.pogon where id = p_pogon) then
    raise exception 'Razporeditev je že objavljena; najprej jo skrij' using errcode = '23514';
  end if;

  v_po_prisotnosti := exists (select 1 from public.udelezba where lov_id = v_lov and prisoten_ob is not null);

  delete from public.razporeditev where pogon_id = p_pogon and vloga = 'strelec';

  -- Zaklenjena stojišča: pri žrebu po prisotnosti le, če je človek prisoten
  -- (sicer bi soseda videla »sosed: X«, na stojišču pa ni nikogar).
  insert into public.razporeditev (pogon_id, udelezba_id, vloga, stojisce_pogona_id, iz_zreba)
  select p_pogon, s.zaklenjeno_za, 'strelec', s.id, false
  from public.stojisce_pogona s
  join public.udelezba u on u.id = s.zaklenjeno_za and u.lov_id = v_lov
  where s.pogon_id = p_pogon
    and (not v_po_prisotnosti or u.prisoten_ob is not null)
    and not exists (select 1 from public.razporeditev r where r.pogon_id = p_pogon and r.udelezba_id = s.zaklenjeno_za);

  select count(*) into v_odsotnih
  from public.stojisce_pogona s
  join public.udelezba u on u.id = s.zaklenjeno_za and u.lov_id = v_lov
  where s.pogon_id = p_pogon and v_po_prisotnosti and u.prisoten_ob is null;

  with kandidati as (
    select u.id
    from public.udelezba u
    where u.lov_id = v_lov
      and coalesce(u.zelena_vloga, 'strelec') = 'strelec'
      and u.vloga_potrjena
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

  return jsonb_build_object('dodeljenih', v_dodeljenih, 'brez_stojisca', v_brez, 'prostih_stojisc', v_prostih,
                            'zaklenjeni_odsotni', v_odsotnih);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Povezovanje ljudi: članstvo le prek povabila; udeleženci in namestnik iz LD
-- ---------------------------------------------------------------------------
-- Brez tega bi skrbnik ali vodja s poljubnim UUID-jem osebo »vpisal« in prebral njen telefon.
create function zasebno.preveri_povezavo_oseb() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_ld uuid;
begin
  if current_user <> 'authenticated' then
    return new; -- RPC (sprejmi_povabilo, pridruzi_se_lovu, prevzemi_udelezbo …) in skrbniška orodja
  end if;

  if tg_table_name = 'clanstvo' then
    -- skrbnik ustvari LD (ustvari_ld) ali povabilo; neposreden vpis le samega sebe
    if new.profil_id is distinct from auth.uid() then
      raise exception 'Člane dodaj s povabilom' using errcode = '42501';
    end if;
  elsif tg_table_name = 'udelezba' then
    if new.profil_id is not null and (tg_op = 'INSERT' or new.profil_id is distinct from old.profil_id) then
      select l.ld_id into v_ld from public.lov l where l.id = new.lov_id;
      if not exists (select 1 from public.clanstvo c where c.ld_id = v_ld and c.profil_id = new.profil_id) then
        raise exception 'Udeleženca brez računa v LD dodaj kot gosta' using errcode = '42501';
      end if;
    end if;
  elsif tg_table_name = 'lov' then
    if new.namestnik_id is not null and (tg_op = 'INSERT' or new.namestnik_id is distinct from old.namestnik_id)
       and not exists (select 1 from public.clanstvo c where c.ld_id = new.ld_id and c.profil_id = new.namestnik_id) then
      raise exception 'Namestnik mora biti član LD' using errcode = '42501';
    end if;
    if new.vodja_id is not null and (tg_op = 'INSERT' or new.vodja_id is distinct from old.vodja_id)
       and not exists (select 1 from public.clanstvo c where c.ld_id = new.ld_id and c.profil_id = new.vodja_id) then
      raise exception 'Vodja mora biti član LD' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger c_povezava_oseb before insert on public.clanstvo
  for each row execute function zasebno.preveri_povezavo_oseb();
create trigger c_povezava_oseb before insert or update of profil_id on public.udelezba
  for each row execute function zasebno.preveri_povezavo_oseb();
create trigger c_povezava_oseb before insert or update of namestnik_id, vodja_id on public.lov
  for each row execute function zasebno.preveri_povezavo_oseb();

-- ---------------------------------------------------------------------------
-- 6. Zadnji skrbnik: sočasni odstranitvi ne smeta pustiti LD brez skrbnika
-- ---------------------------------------------------------------------------
create function zasebno.zakleni_ld_clanstva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.lovska_druzina where id = old.ld_id for update;
  return coalesce(new, old);
end;
$$;
create trigger a_zakleni_ld before update or delete on public.clanstvo
  for each row execute function zasebno.zakleni_ld_clanstva();

-- Preverjanje je teklo s pravicami uporabnika: ko zadnji skrbnik izbriše svoje članstvo, LD zaradi
-- RLS ne vidi več, zato pogoj »LD obstaja« ni bil izpolnjen in je LD ostala brez skrbnika.
create or replace function zasebno.vsaj_en_skrbnik() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ld uuid := coalesce(old.ld_id, new.ld_id);
begin
  if exists (select 1 from public.lovska_druzina d where d.id = v_ld)
     and not exists (
       select 1 from public.clanstvo c
       where c.ld_id = v_ld and 'skrbnik' = any (c.vloge)
     ) then
    raise exception 'Lovska družina mora imeti vsaj enega skrbnika' using errcode = 'check_violation';
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Zaklep po potrditvi poročila: tudi risbe lova; potrjeno poročilo ne mimo RPC
-- ---------------------------------------------------------------------------
create or replace function zasebno.preveri_zaklep() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_lov uuid;
  v_vrstica jsonb := to_jsonb(coalesce(new, old));
begin
  v_lov := case tg_table_name
    when 'udelezba' then (v_vrstica ->> 'lov_id')::uuid
    when 'dogodek' then (v_vrstica ->> 'lov_id')::uuid
    when 'pogon' then (v_vrstica ->> 'lov_id')::uuid
    when 'risba' then (v_vrstica ->> 'lov_id')::uuid
    when 'razporeditev' then zasebno.pogon_lov((v_vrstica ->> 'pogon_id')::uuid)
    when 'stojisce_pogona' then zasebno.pogon_lov((v_vrstica ->> 'pogon_id')::uuid)
    when 'udelezba_pes' then zasebno.udelezba_lov((v_vrstica ->> 'udelezba_id')::uuid)
  end;
  if v_lov is not null and zasebno.lov_zaklenjen(v_lov) then
    raise exception 'Lov je zaključen, poročilo je potrjeno' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger e_zaklep before insert or update or delete on public.risba
  for each row execute function zasebno.preveri_zaklep();

-- Poročilo se potrdi samo s potrdi_porocilo (ta tudi zaključi lov in zapiše, kdo je potrdil):
-- odjemalec potrditve ne more vstaviti ali nastaviti neposredno.
create function zasebno.porocilo_le_rpc() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.potrjeno_ob := null;
      new.potrdil := null;
    else
      new.potrjeno_ob := old.potrjeno_ob;
      new.potrdil := old.potrdil;
    end if;
  end if;
  return new;
end;
$$;
create trigger e_zaklep_rpc before insert or update on public.porocilo
  for each row execute function zasebno.porocilo_le_rpc();

-- ---------------------------------------------------------------------------
-- 8. Fotografije stojišč vidijo tudi udeleženci lova na lovišču (gostje, gonjači)
-- ---------------------------------------------------------------------------
create policy fotografije_branje_udelezenci on storage.objects for select to authenticated
  using (
    bucket_id = 'fotografije'
    and exists (
      select 1 from public.stalna_tocka t
      where t.foto_pot = name and zasebno.udelezen_na_lovisce(t.lovisce_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 9. Privzete pravice za prihodnje tabele (anon nič, service_role vse)
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;

-- ---------------------------------------------------------------------------
-- Pravice za nove in spremenjene funkcije
-- ---------------------------------------------------------------------------
revoke execute on function public.zetoni_lova(uuid), public.zamenjaj_zeton_gostje(uuid) from public, anon;
grant execute on function public.zetoni_lova(uuid), public.zamenjaj_zeton_gostje(uuid) to authenticated;
revoke execute on function
  zasebno.zetoni_streznik(), zasebno.preveri_povezavo_oseb(), zasebno.zakleni_ld_clanstva(),
  zasebno.porocilo_le_rpc(), zasebno.najvec_s_povezavo(), zasebno.vsaj_en_skrbnik()
from public, anon, authenticated;
