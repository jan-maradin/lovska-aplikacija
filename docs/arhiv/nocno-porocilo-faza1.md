# Nočno poročilo: faza 1 (8. 12. 2026)

## Na kratko
Faza 1 iz `docs/nacrt.md` je zgrajena v osmih zloženih PR-jih. Baza je na osebnem Supabase, aplikacija v `app/`.
CI (tipi, lint, testi, gradnja) je zelen. **V brskalniku s prijavo ni preverjeno**, ker v projektu ni bilo mogoče ustvariti testnih računov (glej »Kaj moraš narediti ti«).

## PR-ji (združuj po vrsti, vsak gradi na prejšnjem)

| # | Veja | Vsebina |
|---|---|---|
| 1 | `faza1/01-baza` | migracije 01–03 (17 tabel, RLS, 14 RPC, Storage), SQL testi RLS |
| 2 | `faza1/02-osnova` | Vite + React + TS, design system, prijava, ogrodje, karta iz dema, CI |
| 3 | `faza1/03-ld-clani` | člani, vloge, povabila s povezavo in QR, psi |
| 4 | `faza1/04-lovisce` | meja (risanje, uvoz GeoJSON/KML/GPX), stalne točke s fotografijo |
| 5 | `faza1/05-lov` | lovi, nov lov, kopiranje, pogoni na karti, vabila, prijave, gostje brez računa |
| 6 | `faza1/06-zbor-razporeditev` | razporeditev (vleci ali tapni), žreb, zaklep, objava, zbor s QR, kontrolni seznam |
| 7 | `faza1/07-teren` | PWA, paket lova v IndexedDB, karta v predpomnilniku, »jaz na stojišču«, GPS, opozorilo ob odmiku |
| 8 | `faza1/08-risbe-odstrel-porocilo` | risbe z merjenjem in vidnostjo, zbir odstrela, poročilo (CSV, tisk), dimni testi strani |

Ko združiš PR1 v `main`, GitHub samodejno prestavi bazo PR2 na `main` in tako naprej. Spori niso pričakovani.

## Preverjanje zjutraj (po vklopu nastavitev Auth)
- **Integracijski testi RLS prek API: 15/15.** Našli so manjkajoče pravice na tabelah, popravljeno z migracijo `20261208060702_faza1_05_pravice` (v PR #1; ta tudi odvzame TRUNCATE, ki obide RLS).
- **V brskalniku kot vodja, celotna pot:**
  - prijava, lovišče;
  - nov lov z zborom;
  - pogon s 6 stojišči;
  - povabilo 6 članov, objava (odgovori članov so šli prek RPC);
  - žreb (4 strelci), gonjač v gonjo, objava razporeditve;
  - »Moje mesto« s sosedi, teren na telefonu;
  - prenos paketa (168 kosov karte v predpomnilniku);
  - zbor s prisotnostjo in kontrolnim seznamom;
  - odstrel, potrjeno in zaklenjeno poročilo.
- **Popravljene napake:**
  - karta na terenu je imela višino 0 in se ni približala stojiščem;
  - zavajajoč napis »Posodobi«, ko karta še ni bila prenesena;
  - pri vstavljanju več vrstic so manjkajoči stolpci dobili NULL namesto privzete vrednosti;
  - »Divji Prašič« je imel veliko začetnico pri obeh besedah;
  - gumbi orodij pogona so se stiskali.
- **Pot gosta v brskalniku (telefon, čista seja):**
  - povezava za goste, ime in telefon, anonimna prijava;
  - lov, potrditev pravil;
  - strani za člane preusmerijo na »Moji lovi«;
  - objavljena razporeditev »Moje mesto: gonjač«;
  - teren.
  
  Popravljeno: dva logotipa v glavi, »Profil« v navigaciji gosta, povezava nazaj na »Lovi«, »0 prijavljenih« na seznamu gosta, napis o poti gonje brez vrisane poti.
- **Še ni preverjeno:** delo brez signala na pravem telefonu z nameščeno PWA.

## Kaj moraš narediti ti
1. ✅ (narejeno) **Supabase → Authentication → Sign In / Providers:**
   - *Confirm email*: **OFF**;
   - *Allow anonymous sign-ins*: **ON**;
   - CAPTCHA zaenkrat **OFF**.

   Brez tega se testni računi ne morejo registrirati, gostje pa se ne morejo pridružiti.
2. Nato v `app/`:
   ```powershell
   npm run test:integracija
   npx vite-node scripts/seed-razvoj.ts
   npm run dev
   ```
   Prvi ukaz preveri RLS prek pravega API, drugi ustvari LD »Testna dolina« s stojišči iz dema. Prijava: `vodja@lov.test`, geslo je `TEST_GESLO` v `app/.env.local`.
3. Neobvezno, v SQL editorju:
   - `supabase/tests/rls.sql` (pričakovano: izjema `RLS: 59 ok, 0 napak`);
   - `supabase/cakajoce/faza1_04_zmogljivost.sql` (samo opozorila zmogljivosti).

   Oboje je strežnik MCP zavrnil brez tvoje potrditve.

## Kaj je preverjeno
- Migracije 01–03 so izvedene; svetovalec varnosti nima napak ERROR. WARN 0028/0029 so namerni: to so RPC funkcije aplikacije.
- **52 testov:**
  - geometrija, sosedje, odmik od stojišča;
  - razporeditev, štetje prijav;
  - uvoz meje, CSV, besedila, prevod napak;
  - **12 dimnih testov strani** s posnemanim Supabase.
- `typecheck`, `lint` (0 opozoril), `build` lokalno in v CI.
- **V brskalniku:**
  - prijava, registracija in povabilo pred prijavo, na telefonu in računalniku;
  - neveljavne povezave gostov;
  - zaščita poti.

## Česa nisem preveril
- Celotne poti s prijavo v brskalniku: registracija → LD → lovišče → lov → žreb → teren → poročilo. Testnih računov nisem mogel ustvariti:
  - registracija čaka na potrditev e-pošte;
  - SQL vpis v `auth.users` je varnostni filter zavrnil.
- Dela brez signala na pravem telefonu (Service Worker se gradi le na Node 18+; lokalno je Node 16, v CI je Node 20).
- Risanja z Geoman in vlečenja z dotikom na pravem telefonu.

## Odločitve, ki sem jih sprejel sam
- **Gostje = anonimna prijava Supabase:** ista RLS za vse, dostop poteče 36 ur po začetku dneva lova.
- **Spremembe udeleženca gredo samo prek RPC:** član si ne more spremeniti vloge ali prisotnosti.
- **Žreb** teče na strežniku; na novo razporedi strelce brez zaklepa, gonjači in zaklenjena stojišča ostanejo.
- **Vrstni red stojišč v pogonu** (levo → desno) določa sosede na terenu; vodja ga nastavi ob izbiri stojišč.
- **PWA na Node < 18** se gradi brez service workerja, z opozorilom.

## Odprto (vprašanja iz docs/nacrt.md in nova)
- Žreb za vsak pogon ali enkrat za dan? Zdaj velja za vsak pogon posebej; »Objavi vse pogone« objavi vse naenkrat.
- Obrazec poročila za Lisjak: CSV ima prisotne in odstrel. Ali rabiš še stolpce, npr. številko znamke?
- CAPTCHA (Turnstile) za anonimno prijavo pred javno uporabo.
- Lokalni Node posodobi na 20 (`winget install OpenJS.NodeJS.LTS`). Potem lahko nadgradimo Vite in Vitest, PWA pa se zgradi tudi lokalno.
