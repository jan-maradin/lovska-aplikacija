# Arhitektura

Kratek pregled, kako so deli povezani in zakaj. Podrobnosti baze (tabele, vse politike RLS, RPC): [shema-faza1.md](shema-faza1.md).

## Deli

| Del | Odgovornost |
|---|---|
| `app/` (React, statične datoteke) | uporabniški vmesnik, karta, delo brez signala. Nima lastnega strežnika. |
| Supabase Auth | identiteta: člani z e-pošto, gostje in gonjači anonimno |
| Postgres + RLS | **vse pravice**. Aplikacija sme poslati katero koli poizvedbo; kaj vidi in spremeni, odloči baza. |
| RPC (`security definer`) | postopki, ki morajo biti atomarni ali skriti pred odjemalcem: žreb, vabila, gostje, prisotnost, zaklep poročila |
| Service Worker + Cache Storage | lupina aplikacije (precache) in ploščice karte (predpomnilnik kart) |
| IndexedDB | paket lova (en JSON), prenesen na zboru |
| Cloudflare Workers (statične datoteke) | `main` → glavni naslov (Workers Builds); PR → predogledna različica `pr-<n>` (GitHub Actions); usmerjanje SPA; glave v `_headers` |

## Tokovi podatkov

**Član.** Registracija ali prijava z e-pošto → sprožilec ustvari `profil` → `ustvari_ld` ali `sprejmi_povabilo(zeton)` → članstvo z vlogo. Vse nadaljnje branje gre neposredno na tabele, filtrira ga RLS.

**Gost ali gonjač brez računa.** Odpre povezavo ali QR (`/pridruzi/<zeton>`) → anonimna prijava Supabase → `pridruzi_se_lovu` ustvari `udelezba`. Od tu naprej zanj velja ista RLS kot za člane (vidi le lov, na katerem sodeluje). Gost, ki ga je dodal član, svojo vrstico prevzame s `prevzemi_udelezbo`.

**Zbor in žreb.** Vodja odkljuka prisotnost (ali udeleženec skenira QR → `prijavi_prisotnost`) → `izvedi_zreb` na strežniku razporedi prisotne na stojišča (upošteva zaklenjena) → vodja objavi. Do objave RLS razporeditev skriva pred udeleženci.

**Brez signala.** Na zboru gumb »Prenesi za brez signala« pokliče `paket_lova` (en JSON, `security invoker` → velja RLS) in ga shrani v IndexedDB, nato naloži ploščice karte za lovišče v Cache Storage. V gozdu `app/src/teren/` bere samo iz teh dveh virov; GPS teče lokalno (sosedi, smer, razdalja, odmik od poti gonjača).

**Zaključek.** Vodja potrdi poročilo → `potrdi_porocilo` zaklene lov; sprožilci zavrnejo nadaljnje spremembe udeležbe, odstrela, razporeditve in poročila.

## Vloge

| Raven | Vloge | Vir |
|---|---|---|
| LD | skrbnik, gospodar, vodja lova, član, pripravnik | `clanstvo.vloga` (`vloga_ld`) |
| Lov | vodja in namestnik | `lov.vodja_id`, `lov.namestnik_id` |
| Udeležba | strelec, gonjač, gonjač z orožjem, vodnik psa; gost = udeležba z `gostitelj_id` | `udelezba.vloga` (`vloga_lova`) |

Pomožne funkcije v shemi `zasebno` (ni izpostavljena prek API) odgovarjajo na vprašanja »je član LD«, »je vodstvo lova«, »je udeleženec«; politike jih kličejo, da pravila ostanejo berljiva in na enem mestu.

## Odločitve

**Supabase namesto lastnega strežnika.** Auth, Postgres s PostGIS in RLS v enem; pravice so v bazi, zato jih ni treba podvajati v API. Za fazo 1 ni potrebe po lastni strežniški kodi.

**PWA pred nativno aplikacijo.** Faza 1 potrebuje karto in podatke brez signala, kar Service Worker in IndexedDB zmoreta. Nativna aplikacija pride v fazi 3 (GPS v ozadju, Bluetooth do LoRa naprav), glej [nacrt.md](nacrt.md).

**Anonimna prijava za goste.** Gost ne potrebuje računa, a ima pravo identiteto (`auth.uid()`), zato ista RLS velja zanj brez posebnih poti z žetoni. Zloraba: CAPTCHA (Turnstile) in omejitve Supabase.

**Ista baza za lokalni razvoj, predoglede in glavni naslov.** Projekt je demo s testnimi podatki; ločena baza bi podvojila delo brez koristi. Posledica: migracije v PR-ju so le aditivne (glej [CONTRIBUTING.md](../CONTRIBUTING.md)). Pred pravo produkcijo: ločen projekt Supabase.

**Karte iz `demo/` brez podvajanja.** 90 MB ploščic ostane v `demo/karta`; vtičnik `app/vite-karta.ts` jih streže v razvoju in kopira ob gradnji.

**Strežniški žreb.** Naključje in pravila (zaklenjena stojišča) so v RPC, da odjemalec ne more vplivati na rezultat.
