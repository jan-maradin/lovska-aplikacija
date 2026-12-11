# CLAUDE.md

Navodila za Claude Code v tem repozitoriju. Podrobnosti so v povezanih dokumentih; tukaj je le tisto, kar je treba vedeti vedno.

## Projekt

Skupni lov: mobilna spletna aplikacija (PWA) za organizacijo pogonov v slovenskih lovskih družinah. Lovišče in stojišča na LiDAR karti, vabila in gostje, žreb stojišč, pot vsakega gonjača, delo v gozdu brez signala. Faza 1 (MVP) je objavljena, prvi pravi pogoni januarja 2027. Načrt po fazah: [docs/nacrt.md](docs/nacrt.md), stanje: [STANJE.md](STANJE.md).

## Zgradba

- `app/` spletna aplikacija: Vite + React 18 + TypeScript (strogo), Tailwind, TanStack Query, Leaflet + Geoman, three.js, Workbox + IndexedDB. Podrobno: [app/README.md](app/README.md).
- `supabase/migrations/` vir resnice za bazo (Postgres + PostGIS, RLS, RPC). `supabase/tests/rls.sql` testi pravic.
- `demo/` prvotni prototip in ploščice karte, ki jih streže tudi `app/` (`app/vite-karta.ts`).
- `priprava/` Python skripte za karto iz LiDAR ([docs/podatki-karte.md](docs/podatki-karte.md)). Surovi podatki v `/podatki/` niso v gitu.
- `docs/` arhitektura, shema baze, načrt. README je angleški, slovenski je `docs/README.sl.md`.

## Ukazi (v `app/`)

```powershell
npm run dev          # http://localhost:5173
npm run typecheck
npm run lint         # brez opozoril
npm test             # Vitest, enotski in dimni testi
npm run build
npm run test:integracija   # RLS/RPC prek pravega API, rabi TEST_GESLO v .env.local
```

Pred PR-jem morajo iti skozi `typecheck`, `lint`, `test` in `build` (to preveri tudi CI). Lokalno je Node 16.17, CI in Cloudflare gradita na Node 20: ne uporabljaj API-jev, ki jih Node 16 nima, v skriptah, ki tečejo lokalno.

## Baza (Supabase)

- Uporabljaj **samo** MCP strežnik `supabase-lov` iz `.mcp.json` (osebni projekt `dvhawcijjarlyrakwpsw`). Splošni konektor Supabase je službena organizacija in se za ta projekt nikoli ne uporablja.
- Lokalni razvoj, predogledi PR-jev in `main` delijo **isto bazo**. Migracije v PR-ju so le aditivne (nov stolpec, tabela, funkcija, politika); brisanje ali preimenovanje gre v ločen PR, ko ga `main` ne uporablja več.
- Izvedene migracije se ne spreminja; popravek je nova migracija. Ime = različica s strežnika + opis (`20261210204247_faza1_07_varnost.sql`).
- Nova tabela: RLS vklopljen, politike, test v `app/tests/rls.integracija.test.ts`. Vsaka sprememba baze dobi vnos v [SPREMEMBE.md](SPREMEMBE.md) z načinom povrnitve.
- Tipe baze generiraj prek MCP (`generate_typescript_types`) v `app/src/lib/database.types.ts`.
- Shema `zasebno` v bazi je del modela pravic, ni povezana z mapo `zasebno/`.

## Potek dela

Pravila so v [CONTRIBUTING.md](CONTRIBUTING.md). Na kratko:
- Nikoli neposredno v `main`. Veja `vrsta/kratek-opis` (`funkcija/`, `popravek/`, `objava/`, `urejanje/`, `baza/`), en PR = ena zaokrožena sprememba, opis po predlogi, squash merge.
- Commiti: `vrsta(področje): opis` v slovenščini, brez pike na koncu.
- Vsak PR dobi predogled `https://pr-<n>-lovska-aplikacija.maradin-jan.workers.dev`; spremembe, vidne v aplikaciji, preveri tam ali lokalno.

## Pravila

- **Mapa `zasebno/` nikoli v git** (lokalni zasebni dokumenti). Izključena je prek `.git/info/exclude`; ne dodajaj je v `.gitignore` in njene vsebine ne prepisuj v repozitorij.
- Skrivnosti (`.env.local`, gesla, ključi service role, `TEST_GESLO`) nikoli v repozitorij.
- Besedila v aplikaciji so v slovenščini, cilji dotika ≥ 44 px, vse mora delovati na telefonu.
- Izrazoslovje: v kodi in aplikaciji je **gonjač**; v komunikaciji z lovskimi družinami se uporablja **poganjač** in **pogon**. Obstoječih imen v kodi ne preimenuj.
- Nova karta: povečaj `IME_PREDPOMNILNIKA_KARTE` v `app/src/lib/predpomnilnikKarte.ts`.
- Podatki karte: GURS CLSS, CC BY 4.0. Osebe in stojišča v testnih podatkih so izmišljeni; pravih imen ne vnašaj.
