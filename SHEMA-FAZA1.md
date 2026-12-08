# Shema baze: faza 1

Stanje: 8. 12. 2026. Supabase projekt `dvhawcijjarlyrakwpsw` (osebni). **Migracije 01–03 so izvedene** (`supabase/migrations/`), 04 čaka na potrditev (`supabase/cakajoce/`).
Izhodišče: [NACRT.md](NACRT.md), poglavja 2, 3 in 4 z oznako [1].

## Razlike med predlogom in izvedbo

- `lov.zeton_zbor`: ločen žeton za QR prisotnosti na zboru (povezava za goste ima `zeton_gostje`).
- `udelezba.je_gost` je izračunan stolpec (`gost_ime is not null`).
- `ustvari_ld` ustvarjalcu dodeli vloge skrbnik, gospodar, vodja lova in član.
- Dostop gosta poteče 36 ur po začetku dneva lova.
- Celovitost: lovišče lova mora biti iz iste LD, stojišče razporeditve iz istega pogona, pogon in udeleženec dogodka z istega lova (sestavljeni tuji ključi). Premik zapisa k drugemu staršu (npr. lov v drugo LD) prepreči sprožilec. LD mora imeti vsaj enega skrbnika.
- `ustvaril` ob vstavljanju vedno nastavi strežnik; `risba.ld_id` se izpelje iz lovišča ali lova.
- Dodatna RPC za strani pred prijavo: `povabilo_info(zeton)`, `lov_po_zetonu(zeton)` (smeta tudi neprijavljeni).
- Neprijavljeni (`anon`) nimajo pravic na tabelah.
- `razporeditev.pot`: vsak gonjač in vodnik psa ima v pogonu svojo pot (LineString); vidnost sledi razporeditvi (skrita do objave).

## Ključne odločitve

1. **Gostje in gonjači brez računa = anonimna prijava Supabase.** Gost odpre povezavo ali QR kodo, aplikacija ga prijavi anonimno (`auth.uid()` obstaja, `is_anonymous = true`) in pokliče RPC `pridruzi_se_lovu(zeton, ime, telefon, gostitelj)`. Tako za vse velja ista RLS, brez posebnih poti z žetoni v vsaki poizvedbi. Gost, ki ga doda član ob prijavi, dobi zapis `udelezba` brez `profil_id`; ko odpre svojo povezavo, ga prevzame z `prevzemi_udelezbo(zeton)`.
   - V nastavitvah Auth je treba vklopiti *Anonymous sign-ins* in CAPTCHA (Turnstile), sicer lahko kdorkoli ustvarja anonimne račune.
   - Anonimni računi ne smejo ustvariti LD ali postati člani (preverba `is_anonymous` v RPC).
2. **Spremembe, ki jih naredi udeleženec sam** (odgovor na vabilo, potrditev pravil, prisotnost s QR), gredo prek RPC funkcij. Neposreden `UPDATE` na `udelezba` ima samo vodstvo lova. Tako član ne more sam sebi spremeniti vloge ali prisotnosti.
3. **Žreb** je RPC `izvedi_zreb(pogon_id)` na strežniku (naključje ni v rokah odjemalca), upošteva zaklenjena stojišča.
4. **Zaklep poročila**: ko vodja potrdi poročilo, sprožilec prepove spremembe `udelezba`, `dogodek`, `razporeditev` in `porocilo` tega lova.
5. **Sinhronizacija brez signala**: vsak zapis ima `id uuid` (odjemalec ga lahko ustvari sam brez povezave), `ustvaril`, `ustvarjeno`, `spremenjeno`, `razlicica`. Sprožilec ob `UPDATE` poveča `razlicica` in nastavi `spremenjeno`.
6. **Geometrija**: PostGIS, `geometry(..., 4326)`, GIST indeksi. Razširitev v shemi `extensions`.
7. **Pomožne funkcije za RLS** so v shemi `zasebno` (ni izpostavljena prek API), `security definer`, `stable`, `set search_path = ''`. V politikah se kliče `(select auth.uid())`, da Postgres izračuna enkrat na poizvedbo.
8. **Dogodek namesto tabele odstrel**: faza 1 uporablja samo `tip = 'odstrel'`, faza 2 doda strel, obstreljeno, opažanje, SOS brez spremembe sheme.

Položaji v živo, sporočila vodje in sledi so faza 2, zato tabel zanje še ni.

## Tabele

Skupni stolpci (niso ponovljeni spodaj): `id uuid pk default gen_random_uuid()`, `ustvaril uuid default auth.uid()`, `ustvarjeno timestamptz default now()`, `spremenjeno timestamptz`, `razlicica int default 1`.

### LD in člani
| Tabela | Stolpci |
|---|---|
| `profil` | `id` = `auth.users.id`, `ime`, `priimek`, `telefon`, `je_gost bool` |
| `lovska_druzina` | `ime`, `sedez`, `nastavitve jsonb` |
| `clanstvo` | `ld_id`, `profil_id`, `vloge vloga_ld[]` (`skrbnik`, `gospodar`, `vodja_lova`, `clan`, `pripravnik`), `mentor_id` → profil; unique (`ld_id`, `profil_id`) |
| `povabilo_clan` | `ld_id`, `email`, `vloge vloga_ld[]`, `zeton` (unique, naključen), `potece`, `sprejel` → profil |
| `pes` | `ld_id`, `lastnik_id` → profil, `ime`, `pasma`, `krvosledec bool`, `cip` |

### Lovišče
| Tabela | Stolpci |
|---|---|
| `lovisce` | `ld_id`, `ime`, `meja geometry(MultiPolygon)` |
| `revir` | `lovisce_id`, `ime`, `obmocje geometry(MultiPolygon)` |
| `stalna_tocka` | `lovisce_id`, `tip tip_tocke` (`stojisce`, `preza`, `zbiralisce`, `parkirisce`, `krmisce`, `mejnik`, `drugo`), `ime`, `stevilka`, `opomba`, `foto_pot` (Storage), `polozaj geometry(Point)`, `aktivna bool` |

### Lov
| Tabela | Stolpci |
|---|---|
| `lov` | `ld_id`, `lovisce_id`, `naziv`, `datum date`, `zbor_cas time`, `zbor_kraj geometry(Point)`, `opomba`, `pravila text`, `vodja_id`, `namestnik_id` → profil, `stanje stanje_lova` (`osnutek`, `objavljen`, `v_teku`, `koncan`, `odpovedan`), `rok_prijave timestamptz`, `max_mest int`, `predloga_iz` → lov, `zeton_gostje` (za QR na zboru), `divji_prasic bool`, `kontrolni_seznam jsonb` (nagovor, pravila prebrana, prva pomoč, odvoz, razkuževanje) |
| `udelezba` | `lov_id`, `profil_id` (null, dokler gost ne prevzame), `gost_ime`, `gost_telefon`, `gostitelj_id` → profil, `zeton_prevzema`, `odgovor odgovor_vabila` (`vabljen`, `pridem`, `morda`, `ne_pridem`), `zelena_vloga vloga_lova`, `dodatne_naloge naloga[]` (`namestnik`, `vodja_gonje`, `nastavljac`, `prva_pomoc`, `odvoz`, `krvosledec`), `prisoten_ob timestamptz`, `pravila_potrjena_ob timestamptz`, `mentor_udelezba_id` (pripravnik); check: `profil_id is not null or gost_ime is not null`; unique (`lov_id`, `profil_id`) |
| `udelezba_pes` | `udelezba_id`, `pes_id` (null za psa gosta), `ime_psa` |
| `pogon` | `lov_id`, `zap_st`, `ime`, `obmocje geometry(Polygon)`, `smer_gonje geometry(LineString)`, `pot_gonjacev geometry(MultiLineString)`, `zacetek`, `konec`, `razporeditev_objavljena bool default false`; unique (`lov_id`, `zap_st`) |
| `stojisce_pogona` | `pogon_id`, `stalna_tocka_id` (null = začasno), `oznaka`, `polozaj geometry(Point)` (kopija ob izbiri, da paket deluje tudi brez dostopa do lovišča), `zaklenjeno_za` → udelezba (za žreb) |
| `razporeditev` | `pogon_id`, `udelezba_id`, `vloga vloga_lova` (`strelec`, `gonjac`, `gonjac_z_orozjem`, `vodnik_psa`), `stojisce_pogona_id` (null za gonjače), `nastavljac_id` → udelezba, `iz_zreba bool`; unique (`pogon_id`, `udelezba_id`), unique (`stojisce_pogona_id`) |

### Risbe, odstrel, poročilo
| Tabela | Stolpci |
|---|---|
| `risba` | `ld_id`, `lovisce_id` **ali** `lov_id` (check: natanko eden), `tip` (`tocka`, `crta`, `poligon`, `besedilo`), `ikona`, `geom geometry`, `barva`, `ime`, `opomba`, `vidnost vidnost` (`vsi`, `vodstvo`, `jaz`) |
| `dogodek` | `lov_id`, `pogon_id`, `tip tip_dogodka` (faza 1: `odstrel`), `cas`, `polozaj geometry(Point)`, `udelezba_id` (kdo), `vrsta`, `spol`, `starostni_razred`, `opomba` |
| `porocilo` | `lov_id` unique, `opombe`, `potrdil` → profil, `potrjeno_ob` (ko ni null, je lov zaklenjen) |

Storage: bucket `fotografije`, pot `{ld_id}/...`; branje za člane LD, pisanje za gospodarja in skrbnika.

## Pomožne funkcije (shema `zasebno`)

```sql
create schema zasebno;

-- ali je trenutni uporabnik član LD (z eno od vlog, če so podane)
create function zasebno.ima_vlogo_ld(p_ld uuid, p_vloge vloga_ld[] default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clanstvo c
    where c.ld_id = p_ld and c.profil_id = (select auth.uid())
      and (p_vloge is null or c.vloge && p_vloge)
  );
$$;

-- vodstvo LD: skrbnik ali gospodar
create function zasebno.je_vodstvo_ld(p_ld uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select zasebno.ima_vlogo_ld(p_ld, array['skrbnik','gospodar']::public.vloga_ld[]);
$$;

-- vodstvo lova: vodja, namestnik ali vodstvo LD
create function zasebno.je_vodstvo_lova(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lov l
    where l.id = p_lov
      and ((select auth.uid()) in (l.vodja_id, l.namestnik_id) or zasebno.je_vodstvo_ld(l.ld_id))
  );
$$;

-- udeleženec lova; gostu dostop poteče dan po lovu
create function zasebno.je_udelezenec(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.udelezba u join public.lov l on l.id = u.lov_id
    where u.lov_id = p_lov and u.profil_id = (select auth.uid())
      and (u.gost_ime is null or now() < l.datum + interval '1 day 12 hours')
  ) or zasebno.je_vodstvo_lova(p_lov);
$$;

create function zasebno.lov_zaklenjen(p_lov uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.porocilo p where p.lov_id = p_lov and p.potrjeno_ob is not null);
$$;
```

## Pravila RLS

RLS je vklopljen na vseh tabelah. Brez politike = prepovedano. `S` = select, `I` = insert, `U` = update, `D` = delete. „RPC“ pomeni, da gre zapis samo prek funkcije `security definer`, neposredno pa ne.

| Tabela | Kdo vidi (S) | Kdo piše (I/U/D) |
|---|---|---|
| `profil` | sebe; člane iste LD; udeležence istega lova | U: samo sebe. I: sprožilec ob registraciji |
| `lovska_druzina` | člani | I: RPC `ustvari_ld` (ne anonimni; ustvari tudi `clanstvo` s `skrbnik`). U: skrbnik |
| `clanstvo` | člani iste LD | I/U/D: skrbnik. Pridružitev: RPC `sprejmi_povabilo(zeton)` |
| `povabilo_clan` | skrbnik | skrbnik |
| `pes` | člani LD | I/U/D: lastnik ali skrbnik |
| `lovisce`, `revir`, `stalna_tocka` | člani LD; udeleženci lova na tem lovišču | gospodar, skrbnik |
| `lov` | vodstvo LD; vodja in namestnik; udeleženci (vabljeni) | I: vodstvo LD ali vloga `vodja_lova`. U: vodstvo lova, dokler ni zaklenjen. D: samo `osnutek`, vodstvo lova |
| `udelezba` | udeleženci istega lova | I/U/D: vodstvo lova. Član: RPC `odgovori_na_vabilo`, `dodaj_gosta`, `potrdi_pravila`, `prijavi_prisotnost(zeton)`. Gost: `pridruzi_se_lovu`, `prevzemi_udelezbo` |
| `udelezba_pes` | udeleženci lova | vodstvo lova; lastnik udeležbe |
| `pogon`, `stojisce_pogona` | udeleženci lova | vodstvo lova |
| `razporeditev` | vodstvo lova vedno; drugi udeleženci šele, ko `pogon.razporeditev_objavljena` | vodstvo lova; žreb RPC `izvedi_zreb` |
| `risba` (lovišča) | `vsi`: člani LD; `vodstvo`: vodstvo LD; `jaz`: avtor | I: gospodar, skrbnik. U/D: avtor ali vodstvo LD |
| `risba` (lova) | `vsi`: udeleženci; `vodstvo`: vodstvo lova; `jaz`: avtor | I: vsak udeleženec. U/D: avtor ali vodstvo lova |
| `dogodek` | udeleženci lova | I: udeleženec (za sebe) ali vodstvo lova. U/D: avtor ali vodstvo lova. Vse dokler ni zaklenjen |
| `porocilo` | vodstvo lova; udeleženci (samo branje) | I/U: vodstvo lova, dokler `potrjeno_ob is null` |

Primer dveh zahtevnejših politik:

```sql
-- razporeditev je skrita, dokler je vodja ne objavi
create policy razporeditev_branje on public.razporeditev for select to authenticated
using (
  exists (
    select 1 from public.pogon p
    where p.id = razporeditev.pogon_id
      and (zasebno.je_vodstvo_lova(p.lov_id)
           or (p.razporeditev_objavljena and zasebno.je_udelezenec(p.lov_id)))
  )
);

-- risba lova glede na vidnost
create policy risba_lova_branje on public.risba for select to authenticated
using (
  lov_id is not null and (
       ustvaril = (select auth.uid())
    or (vidnost = 'vsi'     and zasebno.je_udelezenec(lov_id))
    or (vidnost = 'vodstvo' and zasebno.je_vodstvo_lova(lov_id))
  )
);
```

## RPC funkcije faze 1

| Funkcija | Kdo | Kaj |
|---|---|---|
| `ustvari_ld(ime)` | prijavljen, ne anonimen | LD + skrbnik |
| `sprejmi_povabilo(zeton)` | prijavljen, ne anonimen | doda `clanstvo` |
| `odgovori_na_vabilo(lov, odgovor, vloga, psi[])` | udeleženec | samo svoja vrstica, pred rokom, upošteva `max_mest` |
| `dodaj_gosta(lov, ime, telefon)` | udeleženec (član) | `udelezba` z `gostitelj_id` = jaz, vrne povezavo za prevzem |
| `pridruzi_se_lovu(zeton_gostje, ime, telefon, gostitelj)` | anonimen | gost ali gonjač prek QR |
| `prevzemi_udelezbo(zeton)` | anonimen ali prijavljen | poveže `udelezba.profil_id` |
| `potrdi_pravila(lov)`, `prijavi_prisotnost(zeton)` | udeleženec | časovni žig |
| `izvedi_zreb(pogon, zaklenjena)` | vodstvo lova | napolni `razporeditev` |
| `kopiraj_lov(lov, datum)` | vodstvo lova | pogoni in stojišča brez udeležencev |
| `paket_lova(lov)` | udeleženec | en JSON za prenos na zboru (lov, pogoni, stojišča, objavljena razporeditev, risbe, udeleženci); `security invoker`, zato velja RLS |
| `potrdi_porocilo(lov)` | vodja lova | zaklene lov |

## Odprto, kar vpliva na shemo

- NACRT, vprašanje 2: ali se žreba za vsak pogon ali enkrat za cel dan. Shema podpira oboje (žreb na dan = isti rezultat kopiran v vse pogone).
- NACRT, vprašanje 4: obrazec poročila za Lisjak lahko doda stolpce v `dogodek` (npr. številka uplenitve, odvzemni list).
- Ali sme gost tudi risati (zdaj: da, kot vsak udeleženec) in ali vidi telefone drugih udeležencev (zdaj: da; 4.11 to dovoljuje udeležencem lova).
