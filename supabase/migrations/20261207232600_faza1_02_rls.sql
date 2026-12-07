-- Faza 1, korak 2: pomožne funkcije za dostop in pravila RLS.
-- Načela:
--  * Brez politike = prepovedano. RLS je vklopljen na vseh tabelah.
--  * Politike, ki se preverjajo tudi ob INSERT ... RETURNING, uporabljajo stolpce vrstice,
--    ne iskanja po isti tabeli (nova vrstica v posnetku funkcije še ni vidna).
--  * Funkcije so security definer, stable in s praznim search_path; auth.uid() se kliče
--    kot (select auth.uid()), da se izračuna enkrat na poizvedbo.

-- ---------------------------------------------------------------------------
-- Pomožne funkcije
-- ---------------------------------------------------------------------------

create function zasebno.je_anonimen() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false);
$$;

-- Ali je trenutni uporabnik član LD (z eno od podanih vlog, če so podane).
create function zasebno.ima_vlogo_ld(p_ld uuid, p_vloge public.vloga_ld[] default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clanstvo c
    where c.ld_id = p_ld
      and c.profil_id = (select auth.uid())
      and (p_vloge is null or c.vloge && p_vloge)
  );
$$;

create function zasebno.je_clan_ld(p_ld uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select zasebno.ima_vlogo_ld(p_ld, null);
$$;

-- Vodstvo LD: skrbnik ali gospodar.
create function zasebno.je_vodstvo_ld(p_ld uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select zasebno.ima_vlogo_ld(p_ld, array['skrbnik', 'gospodar']::public.vloga_ld[]);
$$;

-- Vodstvo lova: vodja, namestnik ali vodstvo LD.
create function zasebno.je_vodstvo_lova(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lov l
    where l.id = p_lov
      and ((select auth.uid()) in (l.vodja_id, l.namestnik_id) or zasebno.je_vodstvo_ld(l.ld_id))
  );
$$;

-- Udeleženec lova (ali vodstvo). Gostu dostop poteče 36 ur po začetku dneva lova.
create function zasebno.je_udelezenec(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.udelezba u
    join public.lov l on l.id = u.lov_id
    where u.lov_id = p_lov
      and u.profil_id = (select auth.uid())
      and (not u.je_gost or now() < l.datum::timestamptz + interval '36 hours')
  ) or zasebno.je_vodstvo_lova(p_lov);
$$;

-- Udeleženec katerega koli (veljavnega) lova na tem lovišču.
create function zasebno.udelezen_na_lovisce(p_lovisce uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lov l
    where l.lovisce_id = p_lovisce and zasebno.je_udelezenec(l.id)
  );
$$;

create function zasebno.lovisce_ld(p_lovisce uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.ld_id from public.lovisce l where l.id = p_lovisce;
$$;

create function zasebno.pogon_lov(p_pogon uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.lov_id from public.pogon p where p.id = p_pogon;
$$;

create function zasebno.udelezba_lov(p_udelezba uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.lov_id from public.udelezba u where u.id = p_udelezba;
$$;

-- Ali je udeležba od trenutnega uporabnika.
create function zasebno.moja_udelezba(p_udelezba uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.udelezba u
    where u.id = p_udelezba and u.profil_id = (select auth.uid())
  );
$$;

create function zasebno.razporeditev_objavljena(p_pogon uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.razporeditev_objavljena from public.pogon p where p.id = p_pogon), false);
$$;

-- Ali trenutni uporabnik sme videti profil (ista LD ali isti lov).
create function zasebno.vidim_profil(p_profil uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_profil = (select auth.uid())
    or exists (
      select 1 from public.clanstvo jaz
      join public.clanstvo on_ on on_.ld_id = jaz.ld_id
      where jaz.profil_id = (select auth.uid()) and on_.profil_id = p_profil
    )
    or exists (
      select 1 from public.udelezba on_
      where on_.profil_id = p_profil and zasebno.je_udelezenec(on_.lov_id)
    );
$$;

-- Ali je lov zaklenjen (poročilo potrjeno).
create function zasebno.lov_zaklenjen(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.porocilo p where p.lov_id = p_lov and p.potrjeno_ob is not null
  );
$$;

-- LD iz poti datoteke v Storage: "{ld_id}/..." (null, če pot ni veljavna).
create function zasebno.ld_iz_poti(p_pot text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_pot, '/', 1)::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

revoke execute on all functions in schema zasebno from public, anon;
grant execute on all functions in schema zasebno to authenticated, service_role;
-- Funkcije sprožilcev ostanejo nedostopne.
revoke execute on function
  zasebno.sledenje(), zasebno.nespremenljivo(), zasebno.risba_ld(), zasebno.razporeditev_preveri(),
  zasebno.vsaj_en_skrbnik(), zasebno.nov_uporabnik(), zasebno.uporabnik_posodobljen()
from authenticated;

-- ---------------------------------------------------------------------------
-- Zaklep lova po potrditvi poročila
-- ---------------------------------------------------------------------------
create function zasebno.preveri_zaklep() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_lov uuid;
  v_vrstica jsonb := to_jsonb(coalesce(new, old));
begin
  v_lov := case tg_table_name
    when 'udelezba' then (v_vrstica ->> 'lov_id')::uuid
    when 'dogodek' then (v_vrstica ->> 'lov_id')::uuid
    when 'pogon' then (v_vrstica ->> 'lov_id')::uuid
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

do $$
declare
  t text;
begin
  foreach t in array array['udelezba', 'dogodek', 'pogon', 'razporeditev', 'stojisce_pogona', 'udelezba_pes'] loop
    execute format(
      'create trigger e_zaklep before insert or update or delete on public.%I for each row execute function zasebno.preveri_zaklep()', t);
  end loop;
end;
$$;

-- Potrjenega poročila ni mogoče spreminjati ali brisati.
create function zasebno.porocilo_zaklep() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.potrjeno_ob is not null then
    raise exception 'Poročilo je potrjeno in zaklenjeno' using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.potrjeno_ob is not null then
    new.potrdil := coalesce(auth.uid(), new.potrdil);
  end if;
  return new;
end;
$$;
create trigger e_zaklep before update or delete on public.porocilo
  for each row execute function zasebno.porocilo_zaklep();

revoke execute on function zasebno.preveri_zaklep(), zasebno.porocilo_zaklep() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profil enable row level security;
alter table public.lovska_druzina enable row level security;
alter table public.clanstvo enable row level security;
alter table public.povabilo_clan enable row level security;
alter table public.pes enable row level security;
alter table public.lovisce enable row level security;
alter table public.revir enable row level security;
alter table public.stalna_tocka enable row level security;
alter table public.lov enable row level security;
alter table public.udelezba enable row level security;
alter table public.udelezba_pes enable row level security;
alter table public.pogon enable row level security;
alter table public.stojisce_pogona enable row level security;
alter table public.razporeditev enable row level security;
alter table public.risba enable row level security;
alter table public.dogodek enable row level security;
alter table public.porocilo enable row level security;

-- Neprijavljeni (anon) do tabel nimajo dostopa; gostje so anonimno prijavljeni (vloga authenticated).
revoke all on all tables in schema public from anon;

-- profil -------------------------------------------------------------------
create policy profil_branje on public.profil for select to authenticated
  using (zasebno.vidim_profil(id));
create policy profil_urejanje on public.profil for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- lovska_druzina -------------------------------------------------------------
create policy ld_branje on public.lovska_druzina for select to authenticated
  using (zasebno.je_clan_ld(id));
create policy ld_urejanje on public.lovska_druzina for update to authenticated
  using (zasebno.ima_vlogo_ld(id, '{skrbnik}'))
  with check (zasebno.ima_vlogo_ld(id, '{skrbnik}'));

-- clanstvo -------------------------------------------------------------------
create policy clanstvo_branje on public.clanstvo for select to authenticated
  using (zasebno.je_clan_ld(ld_id));
create policy clanstvo_dodajanje on public.clanstvo for insert to authenticated
  with check (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'));
create policy clanstvo_urejanje on public.clanstvo for update to authenticated
  using (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'))
  with check (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'));
create policy clanstvo_brisanje on public.clanstvo for delete to authenticated
  using (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}') or profil_id = (select auth.uid()));

-- povabilo_clan --------------------------------------------------------------
create policy povabilo_skrbnik on public.povabilo_clan for all to authenticated
  using (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'))
  with check (zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'));

-- pes ------------------------------------------------------------------------
create policy pes_branje on public.pes for select to authenticated
  using (zasebno.je_clan_ld(ld_id));
create policy pes_dodajanje on public.pes for insert to authenticated
  with check (
    (lastnik_id = (select auth.uid()) and zasebno.je_clan_ld(ld_id))
    or zasebno.ima_vlogo_ld(ld_id, '{skrbnik}')
  );
create policy pes_urejanje on public.pes for update to authenticated
  using (lastnik_id = (select auth.uid()) or zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'))
  with check (
    (lastnik_id = (select auth.uid()) and zasebno.je_clan_ld(ld_id))
    or zasebno.ima_vlogo_ld(ld_id, '{skrbnik}')
  );
create policy pes_brisanje on public.pes for delete to authenticated
  using (lastnik_id = (select auth.uid()) or zasebno.ima_vlogo_ld(ld_id, '{skrbnik}'));

-- lovisce, revir, stalna_tocka -------------------------------------------------
create policy lovisce_branje on public.lovisce for select to authenticated
  using (zasebno.je_clan_ld(ld_id) or zasebno.udelezen_na_lovisce(id));
create policy lovisce_pisanje on public.lovisce for all to authenticated
  using (zasebno.je_vodstvo_ld(ld_id))
  with check (zasebno.je_vodstvo_ld(ld_id));

create policy revir_branje on public.revir for select to authenticated
  using (zasebno.je_clan_ld(zasebno.lovisce_ld(lovisce_id)) or zasebno.udelezen_na_lovisce(lovisce_id));
create policy revir_pisanje on public.revir for all to authenticated
  using (zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id)))
  with check (zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id)));

create policy tocka_branje on public.stalna_tocka for select to authenticated
  using (zasebno.je_clan_ld(zasebno.lovisce_ld(lovisce_id)) or zasebno.udelezen_na_lovisce(lovisce_id));
create policy tocka_pisanje on public.stalna_tocka for all to authenticated
  using (zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id)))
  with check (zasebno.je_vodstvo_ld(zasebno.lovisce_ld(lovisce_id)));

-- lov ------------------------------------------------------------------------
create policy lov_branje on public.lov for select to authenticated
  using (
    (select auth.uid()) in (vodja_id, namestnik_id)
    or zasebno.je_vodstvo_ld(ld_id)
    or zasebno.je_udelezenec(id)
  );
create policy lov_dodajanje on public.lov for insert to authenticated
  with check (
    zasebno.je_vodstvo_ld(ld_id)
    or (zasebno.ima_vlogo_ld(ld_id, '{vodja_lova}') and vodja_id = (select auth.uid()))
  );
create policy lov_urejanje on public.lov for update to authenticated
  using ((select auth.uid()) in (vodja_id, namestnik_id) or zasebno.je_vodstvo_ld(ld_id))
  with check (
    ((select auth.uid()) in (vodja_id, namestnik_id) or zasebno.je_vodstvo_ld(ld_id))
    and not zasebno.lov_zaklenjen(id)
  );
create policy lov_brisanje on public.lov for delete to authenticated
  using (
    stanje = 'osnutek'
    and ((select auth.uid()) = vodja_id or zasebno.je_vodstvo_ld(ld_id))
  );

-- udelezba -------------------------------------------------------------------
-- Udeleženec spreminja svojo vrstico samo prek RPC (odgovor, potrditev pravil, prisotnost).
create policy udelezba_branje on public.udelezba for select to authenticated
  using (
    profil_id = (select auth.uid())
    or gostitelj_id = (select auth.uid())
    or zasebno.je_udelezenec(lov_id)
  );
create policy udelezba_vodstvo on public.udelezba for insert to authenticated
  with check (zasebno.je_vodstvo_lova(lov_id));
create policy udelezba_urejanje on public.udelezba for update to authenticated
  using (zasebno.je_vodstvo_lova(lov_id))
  with check (zasebno.je_vodstvo_lova(lov_id));
create policy udelezba_brisanje on public.udelezba for delete to authenticated
  using (zasebno.je_vodstvo_lova(lov_id));

-- udelezba_pes ---------------------------------------------------------------
create policy upes_branje on public.udelezba_pes for select to authenticated
  using (zasebno.je_udelezenec(zasebno.udelezba_lov(udelezba_id)));
create policy upes_pisanje on public.udelezba_pes for all to authenticated
  using (zasebno.moja_udelezba(udelezba_id) or zasebno.je_vodstvo_lova(zasebno.udelezba_lov(udelezba_id)))
  with check (zasebno.moja_udelezba(udelezba_id) or zasebno.je_vodstvo_lova(zasebno.udelezba_lov(udelezba_id)));

-- pogon, stojisce_pogona -------------------------------------------------------
create policy pogon_branje on public.pogon for select to authenticated
  using (zasebno.je_udelezenec(lov_id));
create policy pogon_pisanje on public.pogon for all to authenticated
  using (zasebno.je_vodstvo_lova(lov_id))
  with check (zasebno.je_vodstvo_lova(lov_id));

create policy stojisce_branje on public.stojisce_pogona for select to authenticated
  using (zasebno.je_udelezenec(zasebno.pogon_lov(pogon_id)));
create policy stojisce_pisanje on public.stojisce_pogona for all to authenticated
  using (zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id)))
  with check (zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id)));

-- razporeditev: skrita, dokler je vodja ne objavi ---------------------------------
create policy razporeditev_branje on public.razporeditev for select to authenticated
  using (
    zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id))
    or (zasebno.razporeditev_objavljena(pogon_id) and zasebno.je_udelezenec(zasebno.pogon_lov(pogon_id)))
  );
create policy razporeditev_pisanje on public.razporeditev for all to authenticated
  using (zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id)))
  with check (zasebno.je_vodstvo_lova(zasebno.pogon_lov(pogon_id)));

-- risba: glede na vidnost ---------------------------------------------------------
create policy risba_branje on public.risba for select to authenticated
  using (
    ustvaril = (select auth.uid())
    or (lovisce_id is not null and (
         (vidnost = 'vsi' and (zasebno.je_clan_ld(ld_id) or zasebno.udelezen_na_lovisce(lovisce_id)))
      or (vidnost = 'vodstvo' and zasebno.je_vodstvo_ld(ld_id))
    ))
    or (lov_id is not null and (
         (vidnost = 'vsi' and zasebno.je_udelezenec(lov_id))
      or (vidnost = 'vodstvo' and zasebno.je_vodstvo_lova(lov_id))
    ))
  );
create policy risba_dodajanje on public.risba for insert to authenticated
  with check (
    (lovisce_id is not null and zasebno.je_vodstvo_ld(ld_id))
    or (lov_id is not null and zasebno.je_udelezenec(lov_id) and not zasebno.lov_zaklenjen(lov_id))
  );
create policy risba_urejanje on public.risba for update to authenticated
  using (
    ustvaril = (select auth.uid())
    or (lovisce_id is not null and zasebno.je_vodstvo_ld(ld_id))
    or (lov_id is not null and zasebno.je_vodstvo_lova(lov_id))
  )
  with check (
    ustvaril = (select auth.uid())
    or (lovisce_id is not null and zasebno.je_vodstvo_ld(ld_id))
    or (lov_id is not null and zasebno.je_vodstvo_lova(lov_id))
  );
create policy risba_brisanje on public.risba for delete to authenticated
  using (
    ustvaril = (select auth.uid())
    or (lovisce_id is not null and zasebno.je_vodstvo_ld(ld_id))
    or (lov_id is not null and zasebno.je_vodstvo_lova(lov_id))
  );

-- dogodek (odstrel) ------------------------------------------------------------
create policy dogodek_branje on public.dogodek for select to authenticated
  using (zasebno.je_udelezenec(lov_id));
create policy dogodek_dodajanje on public.dogodek for insert to authenticated
  with check (
    zasebno.je_vodstvo_lova(lov_id)
    or (zasebno.je_udelezenec(lov_id) and (udelezba_id is null or zasebno.moja_udelezba(udelezba_id)))
  );
create policy dogodek_urejanje on public.dogodek for update to authenticated
  using (ustvaril = (select auth.uid()) or zasebno.je_vodstvo_lova(lov_id))
  with check (
    zasebno.je_vodstvo_lova(lov_id)
    or (ustvaril = (select auth.uid()) and zasebno.je_udelezenec(lov_id)
        and (udelezba_id is null or zasebno.moja_udelezba(udelezba_id)))
  );
create policy dogodek_brisanje on public.dogodek for delete to authenticated
  using (ustvaril = (select auth.uid()) or zasebno.je_vodstvo_lova(lov_id));

-- porocilo -----------------------------------------------------------------------
create policy porocilo_branje on public.porocilo for select to authenticated
  using (zasebno.je_udelezenec(lov_id));
create policy porocilo_pisanje on public.porocilo for insert to authenticated
  with check (zasebno.je_vodstvo_lova(lov_id));
create policy porocilo_urejanje on public.porocilo for update to authenticated
  using (zasebno.je_vodstvo_lova(lov_id))
  with check (zasebno.je_vodstvo_lova(lov_id));
