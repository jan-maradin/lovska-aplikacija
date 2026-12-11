# CLAUDE.md

Skupni lov: PWA za organizacijo pogonov v slovenskih lovskih družinah (`app/`, Supabase). Načrt: [docs/nacrt.md](docs/nacrt.md), stanje: [STANJE.md](STANJE.md).

## Pasti

- `app/` streže ploščice karte iz `demo/karta` (`app/vite-karta.ts`); surovi LiDAR v `/podatki/` ni v gitu, izdela se s skriptami v `priprava/`.
- Lokalno je Node 16.17, CI in Cloudflare gradita na Node 20. Service Worker se zgradi šele na Node 18+ (`app/vite.config.ts`), zato lokalni `build` ne preveri dela brez signala; to preveri predogled PR-ja.
- Lokalni razvoj, predogledi PR-jev in `main` delijo eno bazo. Pravila za migracije: [.claude/rules/baza.md](.claude/rules/baza.md).
- Nova karta: povečaj `IME_PREDPOMNILNIKA_KARTE` v `app/src/lib/predpomnilnikKarte.ts`.
- Shema `zasebno` v bazi je del modela pravic in nima zveze z lokalno mapo `zasebno/`.

## Ukazi (v `app/`)

```powershell
npm run typecheck; npm run lint; npm test; npm run build   # vsi štirje pred PR-jem, enako preveri CI
npx vitest run src/lib/geo.test.ts                         # en test
npm run test:integracija                                   # RLS/RPC prek pravega API, rabi TEST_GESLO v .env.local
```

## Preverjanje

Vidne spremembe preveri v predogledu `app` iz `.claude/launch.json` (http://localhost:5173) ali na predogledu `pr-<n>`, katerega povezava je v komentarju PR-ja.

## Baza

Za bazo uporabljaj samo MCP strežnik `supabase-lov` iz `.mcp.json` (osebni projekt). Službeni konektor Supabase je za ta projekt zavrnjen v lokalnih nastavitvah.

## Potek dela

Veja `vrsta/kratek-opis`, PR z zelenim CI, squash merge; commiti `vrsta(področje): opis` v slovenščini. Vse ostalo: [CONTRIBUTING.md](CONTRIBUTING.md). `main` je zaščiten na GitHubu.

## Pravila

- Lokalna mapa `zasebno/` ne gre v git; varuje jo hook `.githooks/pre-commit` (vklop: `git config core.hooksPath .githooks`).
- Besedila v aplikaciji v slovenščini, cilji dotika ≥ 44 px, deluje na telefonu.
- V kodi je izraz »gonjač«; obstoječih imen ne preimenuj.
- Repozitorij je javen: testni podatki so izmišljeni (e-pošta `@lov.test`, telefoni `040 000 0xx`), pravih imen in kontaktov ne vnašaj.
