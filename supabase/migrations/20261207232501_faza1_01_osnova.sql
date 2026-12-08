-- Faza 1, korak 1: razširitve, naštevni tipi, tabele, sprožilci za sledenje in celovitost.
-- Model podatkov: NACRT.md (poglavje 3) in SHEMA-FAZA1.md.

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Zasebna shema za pomožne funkcije (ni izpostavljena prek API).
create schema if not exists zasebno;
revoke all on schema zasebno from public;
grant usage on schema zasebno to authenticated, anon, service_role;

-- ---------------------------------------------------------------------------
-- Naštevni tipi
-- ---------------------------------------------------------------------------
create type public.vloga_ld as enum ('skrbnik', 'gospodar', 'vodja_lova', 'clan', 'pripravnik');
create type public.tip_tocke as enum ('stojisce', 'preza', 'zbiralisce', 'parkirisce', 'krmisce', 'mejnik', 'drugo');
create type public.stanje_lova as enum ('osnutek', 'objavljen', 'v_teku', 'koncan', 'odpovedan');
create type public.odgovor_vabila as enum ('vabljen', 'pridem', 'morda', 'ne_pridem');
create type public.vloga_lova as enum ('strelec', 'gonjac', 'gonjac_z_orozjem', 'vodnik_psa');
create type public.naloga_lova as enum ('namestnik', 'vodja_gonje', 'nastavljac', 'prva_pomoc', 'odvoz', 'krvosledec');
create type public.tip_risbe as enum ('tocka', 'crta', 'poligon', 'besedilo');
create type public.vidnost as enum ('vsi', 'vodstvo', 'jaz');
create type public.tip_dogodka as enum ('odstrel', 'strel', 'obstreljena', 'opazanje', 'sos');
create type public.spol_divjadi as enum ('m', 'z', 'neznano');

-- ---------------------------------------------------------------------------
-- Pomožne funkcije sprožilcev
-- ---------------------------------------------------------------------------

-- Naključen žeton za povezave (vabila, gostje, zbor).
create function zasebno.nov_zeton() returns text
language sql volatile set search_path = '' as $$
  select encode(extensions.gen_random_bytes(16), 'hex');
$$;

-- Sledenje za sinhronizacijo brez signala: kdo je ustvaril, kdaj in različica.
-- Ob vstavljanju ustvaril vedno postane trenutni uporabnik (odjemalec ga ne more ponarediti).
create function zasebno.sledenje() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.ustvaril := coalesce(auth.uid(), new.ustvaril);
    new.ustvarjeno := now();
    new.spremenjeno := now();
    new.razlicica := 1;
  else
    new.ustvaril := old.ustvaril;
    new.ustvarjeno := old.ustvarjeno;
    new.spremenjeno := now();
    new.razlicica := old.razlicica + 1;
  end if;
  return new;
end;
$$;

-- Prepreči premik zapisa k drugemu staršu (npr. lov v drugo LD), kar bi obšlo RLS.
-- Argumenti sprožilca: imena stolpcev, ki se ne smejo spremeniti.
create function zasebno.nespremenljivo() returns trigger
language plpgsql set search_path = '' as $$
declare
  stolpec text;
begin
  foreach stolpec in array tg_argv loop
    if (to_jsonb(new) -> stolpec) is distinct from (to_jsonb(old) -> stolpec) then
      raise exception 'Stolpca % ni mogoče spremeniti', stolpec using errcode = 'check_violation';
    end if;
  end loop;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------

create table public.profil (
  id uuid primary key references auth.users (id) on delete cascade,
  ime text not null default '' check (char_length(ime) <= 80),
  priimek text not null default '' check (char_length(priimek) <= 80),
  telefon text check (char_length(telefon) <= 32),
  je_gost boolean not null default false,
  ustvaril uuid,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);
comment on table public.profil is 'Javni podatki uporabnika. Nastane samodejno ob registraciji ali anonimni prijavi.';

create table public.lovska_druzina (
  id uuid primary key default gen_random_uuid(),
  ime text not null check (char_length(btrim(ime)) between 2 and 120),
  sedez text check (char_length(sedez) <= 120),
  nastavitve jsonb not null default '{}'::jsonb,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);

create table public.clanstvo (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  profil_id uuid not null references public.profil (id) on delete cascade,
  vloge public.vloga_ld[] not null default '{clan}' check (cardinality(vloge) > 0),
  mentor_id uuid references public.profil (id) on delete set null,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (ld_id, profil_id)
);

create table public.povabilo_clan (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  vloge public.vloga_ld[] not null default '{clan}' check (cardinality(vloge) > 0),
  zeton text not null unique default zasebno.nov_zeton(),
  potece timestamptz not null default now() + interval '14 days',
  sprejel uuid references public.profil (id) on delete set null,
  sprejeto timestamptz,
  preklicano boolean not null default false,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);

create table public.pes (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  lastnik_id uuid not null references public.profil (id) on delete cascade,
  ime text not null check (char_length(btrim(ime)) between 1 and 60),
  pasma text check (char_length(pasma) <= 80),
  krvosledec boolean not null default false,
  cip text check (char_length(cip) <= 32),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);

create table public.lovisce (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  ime text not null check (char_length(btrim(ime)) between 1 and 120),
  meja extensions.geometry(MultiPolygon, 4326),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (id, ld_id)
);

create table public.revir (
  id uuid primary key default gen_random_uuid(),
  lovisce_id uuid not null references public.lovisce (id) on delete cascade,
  ime text not null check (char_length(btrim(ime)) between 1 and 120),
  obmocje extensions.geometry(MultiPolygon, 4326),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);

create table public.stalna_tocka (
  id uuid primary key default gen_random_uuid(),
  lovisce_id uuid not null references public.lovisce (id) on delete cascade,
  tip public.tip_tocke not null default 'stojisce',
  ime text check (char_length(ime) <= 80),
  stevilka text check (char_length(stevilka) <= 12),
  opomba text check (char_length(opomba) <= 2000),
  foto_pot text,
  polozaj extensions.geometry(Point, 4326) not null,
  aktivna boolean not null default true,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  check (ime is not null or stevilka is not null)
);

create table public.lov (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  lovisce_id uuid not null,
  naziv text not null check (char_length(btrim(naziv)) between 2 and 120),
  datum date not null,
  zbor_cas time,
  zbor_kraj extensions.geometry(Point, 4326),
  zbor_opis text check (char_length(zbor_opis) <= 500),
  opomba text check (char_length(opomba) <= 2000),
  pravila text check (char_length(pravila) <= 10000),
  vodja_id uuid references public.profil (id) on delete set null,
  namestnik_id uuid references public.profil (id) on delete set null,
  stanje public.stanje_lova not null default 'osnutek',
  rok_prijave timestamptz,
  max_mest integer check (max_mest is null or max_mest > 0),
  predloga_iz uuid references public.lov (id) on delete set null,
  zeton_gostje text not null unique default zasebno.nov_zeton(),
  zeton_zbor text not null unique default zasebno.nov_zeton(),
  divji_prasic boolean not null default false,
  kontrolni_seznam jsonb not null default '{}'::jsonb,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  -- lovišče mora biti iz iste LD
  foreign key (lovisce_id, ld_id) references public.lovisce (id, ld_id) on delete restrict
);

create table public.udelezba (
  id uuid primary key default gen_random_uuid(),
  lov_id uuid not null references public.lov (id) on delete cascade,
  profil_id uuid references public.profil (id) on delete set null,
  gost_ime text check (char_length(btrim(gost_ime)) between 1 and 120),
  gost_telefon text check (char_length(gost_telefon) <= 32),
  gostitelj_id uuid references public.profil (id) on delete set null,
  je_gost boolean generated always as (gost_ime is not null) stored,
  zeton_prevzema text unique,
  odgovor public.odgovor_vabila not null default 'vabljen',
  odgovorjeno_ob timestamptz,
  zelena_vloga public.vloga_lova,
  dodatne_naloge public.naloga_lova[] not null default '{}',
  prisoten_ob timestamptz,
  pravila_potrjena_ob timestamptz,
  mentor_udelezba_id uuid references public.udelezba (id) on delete set null,
  opomba text check (char_length(opomba) <= 500),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (lov_id, profil_id),
  unique (id, lov_id),
  check (profil_id is not null or gost_ime is not null)
);

create table public.udelezba_pes (
  id uuid primary key default gen_random_uuid(),
  udelezba_id uuid not null references public.udelezba (id) on delete cascade,
  pes_id uuid references public.pes (id) on delete cascade,
  ime_psa text check (char_length(btrim(ime_psa)) between 1 and 60),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (udelezba_id, pes_id),
  check (pes_id is not null or ime_psa is not null)
);

create table public.pogon (
  id uuid primary key default gen_random_uuid(),
  lov_id uuid not null references public.lov (id) on delete cascade,
  zap_st integer not null check (zap_st between 1 and 50),
  ime text check (char_length(ime) <= 80),
  obmocje extensions.geometry(Polygon, 4326),
  smer_gonje extensions.geometry(LineString, 4326),
  pot_gonjacev extensions.geometry(MultiLineString, 4326),
  zacetek timestamptz,
  konec timestamptz,
  razporeditev_objavljena boolean not null default false,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (lov_id, zap_st) deferrable initially immediate,
  unique (id, lov_id),
  check (konec is null or zacetek is null or konec > zacetek)
);

create table public.stojisce_pogona (
  id uuid primary key default gen_random_uuid(),
  pogon_id uuid not null references public.pogon (id) on delete cascade,
  stalna_tocka_id uuid references public.stalna_tocka (id) on delete set null,
  oznaka text not null check (char_length(btrim(oznaka)) between 1 and 20),
  polozaj extensions.geometry(Point, 4326) not null,
  zaporedje integer not null default 0,
  zaklenjeno_za uuid references public.udelezba (id) on delete set null,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (pogon_id, stalna_tocka_id),
  unique (id, pogon_id)
);

create table public.razporeditev (
  id uuid primary key default gen_random_uuid(),
  pogon_id uuid not null references public.pogon (id) on delete cascade,
  udelezba_id uuid not null references public.udelezba (id) on delete cascade,
  vloga public.vloga_lova not null default 'strelec',
  stojisce_pogona_id uuid,
  nastavljac_id uuid references public.udelezba (id) on delete set null,
  iz_zreba boolean not null default false,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  unique (pogon_id, udelezba_id),
  unique (stojisce_pogona_id),
  -- stojišče mora biti iz istega pogona
  foreign key (stojisce_pogona_id, pogon_id) references public.stojisce_pogona (id, pogon_id) on delete cascade,
  check (stojisce_pogona_id is null or vloga = 'strelec')
);

create table public.risba (
  id uuid primary key default gen_random_uuid(),
  ld_id uuid not null references public.lovska_druzina (id) on delete cascade,
  lovisce_id uuid references public.lovisce (id) on delete cascade,
  lov_id uuid references public.lov (id) on delete cascade,
  tip public.tip_risbe not null,
  ikona text check (char_length(ikona) <= 40),
  geom extensions.geometry(Geometry, 4326) not null,
  barva text not null default '#d6302b' check (barva ~ '^#[0-9a-fA-F]{6}$'),
  ime text check (char_length(ime) <= 120),
  opomba text check (char_length(opomba) <= 2000),
  vidnost public.vidnost not null default 'vsi',
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  check (num_nonnulls(lovisce_id, lov_id) = 1)
);

create table public.dogodek (
  id uuid primary key default gen_random_uuid(),
  lov_id uuid not null references public.lov (id) on delete cascade,
  pogon_id uuid,
  tip public.tip_dogodka not null default 'odstrel',
  cas timestamptz not null default now(),
  polozaj extensions.geometry(Point, 4326),
  udelezba_id uuid,
  vrsta text check (char_length(vrsta) <= 60),
  spol public.spol_divjadi,
  starostni_razred text check (char_length(starostni_razred) <= 40),
  opomba text check (char_length(opomba) <= 2000),
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1,
  foreign key (pogon_id, lov_id) references public.pogon (id, lov_id) on delete set null (pogon_id),
  foreign key (udelezba_id, lov_id) references public.udelezba (id, lov_id) on delete set null (udelezba_id),
  check (tip <> 'odstrel' or vrsta is not null)
);

create table public.porocilo (
  id uuid primary key default gen_random_uuid(),
  lov_id uuid not null unique references public.lov (id) on delete cascade,
  opombe text check (char_length(opombe) <= 10000),
  potrdil uuid references public.profil (id) on delete set null,
  potrjeno_ob timestamptz,
  ustvaril uuid references public.profil (id) on delete set null,
  ustvarjeno timestamptz not null default now(),
  spremenjeno timestamptz not null default now(),
  razlicica integer not null default 1
);

-- ---------------------------------------------------------------------------
-- Indeksi (tuji ključi in geometrija)
-- ---------------------------------------------------------------------------
create index on public.clanstvo (profil_id);
create index on public.clanstvo (mentor_id);
create index on public.povabilo_clan (ld_id);
create index on public.pes (ld_id);
create index on public.pes (lastnik_id);
create index on public.lovisce (ld_id);
create index on public.lovisce using gist (meja);
create index on public.revir (lovisce_id);
create index on public.revir using gist (obmocje);
create index on public.stalna_tocka (lovisce_id);
create index on public.stalna_tocka using gist (polozaj);
create index on public.lov (ld_id, datum desc);
create index on public.lov (lovisce_id, ld_id);
create index on public.lov (vodja_id);
create index on public.lov (namestnik_id);
create index on public.lov (predloga_iz);
create index on public.udelezba (profil_id);
create index on public.udelezba (gostitelj_id);
create index on public.udelezba (mentor_udelezba_id);
create index on public.udelezba_pes (pes_id);
create index on public.pogon using gist (obmocje);
create index on public.stojisce_pogona (stalna_tocka_id);
create index on public.stojisce_pogona (zaklenjeno_za);
create index on public.razporeditev (udelezba_id);
create index on public.razporeditev (nastavljac_id);
create index on public.razporeditev (stojisce_pogona_id, pogon_id);
create index on public.risba (ld_id);
create index on public.risba (lovisce_id);
create index on public.risba (lov_id);
create index on public.risba using gist (geom);
create index on public.dogodek (lov_id);
create index on public.dogodek (pogon_id, lov_id);
create index on public.dogodek (udelezba_id, lov_id);
create index on public.porocilo (potrdil);
create index on public.lovska_druzina (ustvaril);
create index on public.clanstvo (ustvaril);
create index on public.povabilo_clan (sprejel);

-- ---------------------------------------------------------------------------
-- Sprožilci: sledenje in nespremenljivi starši
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profil', 'lovska_druzina', 'clanstvo', 'povabilo_clan', 'pes', 'lovisce', 'revir', 'stalna_tocka',
    'lov', 'udelezba', 'udelezba_pes', 'pogon', 'stojisce_pogona', 'razporeditev', 'risba', 'dogodek', 'porocilo'
  ] loop
    execute format(
      'create trigger a_sledenje before insert or update on public.%I for each row execute function zasebno.sledenje()', t);
  end loop;
end;
$$;

create trigger b_nespremenljivo before update on public.clanstvo
  for each row execute function zasebno.nespremenljivo('ld_id', 'profil_id');
create trigger b_nespremenljivo before update on public.povabilo_clan
  for each row execute function zasebno.nespremenljivo('ld_id', 'zeton');
create trigger b_nespremenljivo before update on public.pes
  for each row execute function zasebno.nespremenljivo('ld_id');
create trigger b_nespremenljivo before update on public.lovisce
  for each row execute function zasebno.nespremenljivo('ld_id');
create trigger b_nespremenljivo before update on public.revir
  for each row execute function zasebno.nespremenljivo('lovisce_id');
create trigger b_nespremenljivo before update on public.stalna_tocka
  for each row execute function zasebno.nespremenljivo('lovisce_id');
create trigger b_nespremenljivo before update on public.lov
  for each row execute function zasebno.nespremenljivo('ld_id');
create trigger b_nespremenljivo before update on public.udelezba
  for each row execute function zasebno.nespremenljivo('lov_id');
create trigger b_nespremenljivo before update on public.udelezba_pes
  for each row execute function zasebno.nespremenljivo('udelezba_id');
create trigger b_nespremenljivo before update on public.pogon
  for each row execute function zasebno.nespremenljivo('lov_id');
create trigger b_nespremenljivo before update on public.stojisce_pogona
  for each row execute function zasebno.nespremenljivo('pogon_id');
create trigger b_nespremenljivo before update on public.razporeditev
  for each row execute function zasebno.nespremenljivo('pogon_id');
create trigger b_nespremenljivo before update on public.risba
  for each row execute function zasebno.nespremenljivo('ld_id', 'lovisce_id', 'lov_id');
create trigger b_nespremenljivo before update on public.dogodek
  for each row execute function zasebno.nespremenljivo('lov_id');
create trigger b_nespremenljivo before update on public.porocilo
  for each row execute function zasebno.nespremenljivo('lov_id');

-- Risba: ld_id se vedno izpelje iz lovišča ali lova (odjemalec ga ne določa).
create function zasebno.risba_ld() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.lovisce_id is not null then
    select l.ld_id into new.ld_id from public.lovisce l where l.id = new.lovisce_id;
  else
    select l.ld_id into new.ld_id from public.lov l where l.id = new.lov_id;
  end if;
  return new;
end;
$$;
create trigger a_risba_ld before insert on public.risba for each row execute function zasebno.risba_ld();

-- Razporeditev: udeleženec mora biti s tega lova.
create function zasebno.razporeditev_preveri() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.udelezba u join public.pogon p on p.lov_id = u.lov_id
    where u.id = new.udelezba_id and p.id = new.pogon_id
  ) then
    raise exception 'Udeleženec ni s tega lova' using errcode = 'check_violation';
  end if;
  if new.nastavljac_id is not null and not exists (
    select 1 from public.udelezba u join public.pogon p on p.lov_id = u.lov_id
    where u.id = new.nastavljac_id and p.id = new.pogon_id
  ) then
    raise exception 'Nastavljač ni s tega lova' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger c_preveri before insert or update on public.razporeditev
  for each row execute function zasebno.razporeditev_preveri();

-- Članstvo: LD mora vedno imeti vsaj enega skrbnika.
create function zasebno.vsaj_en_skrbnik() returns trigger
language plpgsql set search_path = '' as $$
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
create constraint trigger d_vsaj_en_skrbnik after update or delete on public.clanstvo
  deferrable initially deferred
  for each row execute function zasebno.vsaj_en_skrbnik();

-- ---------------------------------------------------------------------------
-- Profil ob registraciji ali anonimni prijavi
-- ---------------------------------------------------------------------------
create function zasebno.nov_uporabnik() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profil (id, ime, priimek, telefon, je_gost, ustvaril)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'ime', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'priimek', ''), 80),
    left(nullif(new.raw_user_meta_data ->> 'telefon', ''), 32),
    coalesce(new.is_anonymous, false),
    new.id
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger ob_novem_uporabniku after insert on auth.users
  for each row execute function zasebno.nov_uporabnik();

-- Ko anonimni gost ustvari pravi račun (povezava identitete), ni več gost.
create function zasebno.uporabnik_posodobljen() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.is_anonymous and not coalesce(new.is_anonymous, false) then
    update public.profil set je_gost = false where id = new.id;
  end if;
  return new;
end;
$$;
create trigger ob_posodobitvi_uporabnika after update of is_anonymous on auth.users
  for each row execute function zasebno.uporabnik_posodobljen();

-- Funkcije sprožilcev niso za neposredno klicanje.
revoke execute on all functions in schema zasebno from public, anon, authenticated;
-- nov_zeton je privzeta vrednost stolpcev, zato jo mora vstavljalec smeti klicati.
grant execute on function zasebno.nov_zeton() to authenticated, service_role;
