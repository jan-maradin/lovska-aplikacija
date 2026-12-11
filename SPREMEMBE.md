# Spremembe

Dnevnik večjih sprememb (baza, arhitektura, odločitve). Najnovejše na vrhu.
Oblika: datum · kdo · kaj · kako povrniti.

## 2026-12-11 · Jan Maradin (izvedel Claude) · Navodila za Claude Code in varovala

- **Kaj:** `CLAUDE.md` (pasti, ukazi, preverjanje), pravila za bazo v `.claude/rules/baza.md` (naložijo se le pri delu v `supabase/` in testih), `.claude/settings.json` zavrne branje `app/.env*`, hook `.githooks/pre-commit` zavrne `zasebno/` in `.env*`, zaščita `main` na GitHubu (obvezen PR in zelen CI, tudi za skrbnika). Izmišljeni telefoni v `demo-lov.ts` (`040 000 0xx`).
- **Zakaj:** pregled repo-doctor; repozitorij je javen, pravila »nikoli v main« in »zasebno ne v git« so bila le zapisana.
- **Baza:** brez sprememb.
- **Kako povrniti:** zaščito izklopi v GitHub → Settings → Branches (ali `gh api -X DELETE repos/jan-maradin/lovska-aplikacija/branches/main/protection`); hook izklopi z `git config --unset core.hooksPath`; datoteke povrne revert PR-ja.

## 2026-12-10 · Jan Maradin (izvedel Claude) · Žetonov ni več mogoče brati iz tabel

- **Kaj:** migracija `faza1_08_odvzem_zetonov`: `authenticated` bere `lov` in `udelezba` po stolpcih, brez `zeton_gostje`, `zeton_zbor` in `zeton_prevzema`. `paket_lova` sestavi lov iz izbranih stolpcev (prej `to_jsonb` cele vrstice). Demo skripta in integracijski testi žeton lova dobijo z `zetoni_lova`.
- **Zakaj:** zaključek revizije december 2026; aplikacija je žetone nehala brati v 07.
- **Baza:** odvzem pravic (ni aditivno). **Nov stolpec v `lov` ali `udelezba` potrebuje `grant select (<stolpec>) … to authenticated`**, sicer ga aplikacija ne vidi. Stari odjemalci s `select('*')` na teh tabelah dobijo 42501 (trenutni `main` jih nima).
- **Kako povrniti:** `grant select on public.lov, public.udelezba to authenticated;` (paket_lova lahko ostane).

## 2026-12-10 · Jan Maradin (izvedel Claude) · Varnost baze po reviziji arhitekture

- **Kaj:** migracija `faza1_07_varnost`:
  - žetoni lova samo vodstvu prek RPC `zetoni_lova`, menjava povezave `zamenjaj_zeton_gostje`, žetone ustvarja samo strežnik;
  - gost s povezavo, ki izbere vlogo z orožjem, gre v žreb šele po potrditvi vodje (`udelezba.vloga_potrjena`); največ 60 ljudi s povezavo na lov;
  - dostop nekdanjih udeležencev, ki niso člani LD, poteče 14 dni po lovu; lovišče vidijo le okoli lova;
  - žreb po prisotnosti ne dodeli zaklenjenega stojišča odsotnemu;
  - člani le s povabilom; udeleženci, vodja in namestnik lova morajo biti člani LD;
  - zadnji skrbnik ne more zapustiti LD (preverjanje je prej teklo s pravicami uporabnika in ga je RLS obšel);
  - zaklep po potrditvi poročila velja tudi za risbe; poročilo se potrdi samo z RPC;
  - gostje vidijo fotografije stojišč; nove tabele brez privzetih pravic za `anon`.

  Aplikacija žetonov ne bere več iz tabel (izrecni seznami stolpcev). Člani v skriptah in testih se vpišejo s povabilom.
- **Zakaj:** revizija arhitekture december 2026 (podrobnosti zasebno).
- **Baza:** aditivno (nove funkcije, stolpec z privzeto vrednostjo, sprožilci, politika) in `create or replace` z istimi podpisi. Odvzem branja stolpcev z žetoni pride v ločeni migraciji, ko `main` žetonov ne bere več.
- **Kako povrniti:** nova migracija, ki odstrani sprožilce `b_zetoni`, `c_povezava_oseb`, `a_zakleni_ld`, `e_zaklep` (risba), `e_zaklep_rpc` in politiko `fotografije_branje_udelezenci` ter obnovi telesa funkcij iz `faza1_02_rls.sql` in `faza1_03_rpc.sql`. Stolpec `vloga_potrjena` lahko ostane.

## 2026-12-10 · Jan Maradin (izvedel Claude) · Varnejši CI

- **Kaj:** akcije v `ci.yml` pripete na SHA commita (Dependabot jih posodablja), `CLOUDFLARE_API_TOKEN` le v koraku, ki nalaga predogled, `wrangler` pripet na različico. `/zasebno/` in `supabase/.temp/` v `.gitignore`.
- **Zakaj:** revizija arhitekture december 2026: premaknjena oznaka akcije ali nova različica wranglerja ne more prebrati žetona Cloudflare.
- **Baza:** brez sprememb.
- **Kako povrniti:** `git revert` squash commita.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Angleški README s posnetki zaslona

- **Kaj:** nov `README.md` v angleščini (problem, funkcije faze 1, arhitektura z diagramom, inženirske odločitve, sklad, zagon) s 3 posnetki aplikacije (demo LD) in 4 posnetki prototipa karte v `docs/slike/`; slovenski README premaknjen v `docs/README.sl.md` (popravljene povezave). V `STANJE.md` popravljena zastarela vrstica »aplikacija teče le lokalno«.
- **Zakaj:** repozitorij je javen; README je predstavitev projekta za zunanje bralce, delovna dokumentacija ostane slovenska.
- **Baza:** brez sprememb.
- **Kako povrniti:** `git revert` squash commita.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Predogledi PR-jev prek GitHub Actions

- **Kaj:** posel *Predogled na Cloudflare* v `.github/workflows/ci.yml`: gradnjo iz CI naloži z `wrangler versions upload --preview-alias pr-<n>` in povezavo zapiše v komentar PR-ja. Cloudflarove gradnje vej (beta `wrangler preview`) izklopljene, ker ne upoštevajo nastavitev gradnje. `account_id` v `app/wrangler.jsonc`.
- **Zakaj:** preizkus vsakega PR-ja na telefonu pred združitvijo; nastavitve v repozitoriju namesto v nadzorni plošči.
- **Baza:** brez sprememb.
- **Kako povrniti:** odstrani posel `predogled` iz `ci.yml`, secret `CLOUDFLARE_API_TOKEN` in variable `VITE_SUPABASE_PUBLISHABLE_KEY` na GitHubu; po želji znova vklopi Builds for Preview branches v Cloudflare.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Objava na Cloudflare Workers

- **Kaj:** `app/wrangler.jsonc` (statične datoteke, usmerjanje SPA, predogledi vej), `app/public/_headers` (predpomnjenje, varnostne glave). Predpomnilnik kart z različico (`karta-v1`, `src/lib/predpomnilnikKarte.ts`): stari se ob zagonu zbriše, paket iz starega predpomnilnika zahteva nov prenos karte. Index.html namesto manjkajoče ploščice ne gre več v predpomnilnik (gumb »Prenesi« in Service Worker). Pravila Service Workerja za `/teren` zožena na višinski model, da zaslon `/teren/<id>` deluje brez signala.
- **Zakaj:** aplikacija na javnem HTTPS naslovu (PWA na telefonu, predogled vsake veje).
- **Baza:** brez sprememb. V Supabase Auth so dodani naslovi Cloudflare (URL Configuration).
- **Kako povrniti:** Cloudflare → Deployments → Rollback; v repozitoriju `git revert`. Ob povrnitvi kode se predpomnilnik spet imenuje `karta`, telefoni prenesejo karto znova.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Urejen repozitorij

- **Kaj:** dokumenti v `docs/` (`NACRT.md` → `docs/nacrt.md`, `SHEMA-FAZA1.md` → `docs/shema-faza1.md`, `demo-lovska-aplikacija.md` → `docs/kontekst-demo.md`, `PRENOS.md` → `docs/podatki-karte-prenos.md`, `NOCNO-POROCILO.md` → `docs/arhiv/`); nov README s skladom, `docs/arhitektura.md`, `docs/podatki-karte.md`, `CONTRIBUTING.md`; v `.github/` predloge PR in issue, `CODEOWNERS`, Dependabot. Nastavitve GitHuba: samo squash merge, izbris vej po združitvi. Zaščita `main` ni na voljo (zasebni repozitorij brez GitHub Pro). Oznaka `v0.1.0-faza1`, veje `faza1/*` izbrisane.
- **Zakaj:** pregleden repozitorij: jasno, kaj se uporablja kje in kako se dela.
- **Baza:** brez sprememb. Stari vnosi spodaj omenjajo prejšnja imena datotek.
- **Kako povrniti:** `git revert` squash commita; veje `faza1/*` obnoviš iz oznake ali s strani PR-ja (Restore branch); nastavitve v Settings → General / Branches.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Pot vsakega gonjača

- **Kaj:** migracija `20261208062755_faza1_06_pot_gonjaca`: stolpec `razporeditev.pot` (LineString, GIST indeks, le za gonjače in vodnike psov). Aplikacija: risanje poti za vsakega gonjača, prikaz na karti lova in terenu, navigacija do začetka poti in opozorilo ob odmiku od poti.
- **Zakaj:** vsak gonjač mora vedeti, kod hodi, ne le kje je linija stojišč.
- **Kako povrniti:** `alter table public.razporeditev drop column pot;`

## 2026-12-08 · Jan Maradin (izvedel Claude) · Spletna aplikacija faze 1

- **Kaj:** `app/` (Vite, React, TypeScript, Supabase, Leaflet): prijava, LD in člani, lovišče, lovi s pogoni, vabila in gostje, zbor in razporeditev z žrebom, teren brez signala (PWA), risbe, odstrel, poročilo. CI na GitHubu.
- **Zakaj:** faza 1 iz `NACRT.md`.
- **Baza:** brez novih migracij (samo branje in zapisi prek RLS).
- **Kako povrniti:** PR-ji #2–#8 niso združeni; povrnitev = ne združiti ali `git revert` združitvenega commita.
## 2026-12-08 · Jan Maradin (izvedel Claude) · Pravice na tabelah

- **Kaj:** migracija `20261208060702_faza1_05_pravice`: `authenticated` dobi SELECT/INSERT/UPDATE/DELETE na tabelah v `public` (vrstice še vedno omejuje RLS), odvzet mu je TRUNCATE (obide RLS), REFERENCES in TRIGGER; enako za prihodnje tabele.
- **Zakaj:** projekt teh pravic privzeto ne dodeli; integracijski testi so pokazali, da odjemalec ne more brati ali pisati nobene tabele.
- **Kako povrniti:** `revoke select, insert, update, delete on all tables in schema public from authenticated;`

## 2026-12-08 · Jan Maradin (izvedel Claude) · Baza faze 1 na Supabase

- **Kaj:** migracije `20261207232501_faza1_01_osnova`, `20261207232600_faza1_02_rls`, `20261207232717_faza1_03_rpc` na projektu `dvhawcijjarlyrakwpsw`: PostGIS, 17 tabel (LD, člani, psi, lovišče, stalne točke, lov, udeležba, pogoni, stojišča, razporeditev, risbe, dogodki, poročilo), RLS na vseh tabelah, pomožne funkcije v shemi `zasebno`, 14 RPC funkcij (LD, povabila, prijave, gostje, prisotnost, žreb, kopija lova, paket lova, poročilo), bucket `fotografije`.
- **Zakaj:** faza 1 iz `NACRT.md` (pogoni januarja 2027).
- **Čaka:** `supabase/cakajoce/faza1_04_zmogljivost.sql` (samo opozorila zmogljivosti).
- **Kako povrniti:** baza je bila pred tem prazna. Povrnitev: `drop schema zasebno cascade;` in `drop table` vseh tabel iz `public` ter tipov iz migracije 01, sprožilca `ob_novem_uporabniku` in `ob_posodobitvi_uporabnika` na `auth.users`, politik `fotografije_*` na `storage.objects` in bucketa `fotografije`.
