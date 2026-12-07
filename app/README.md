# Spletna aplikacija: skupni lov

Vite + React + TypeScript, Supabase (Postgres s PostGIS, Auth, RLS), Leaflet s kartami iz `../demo/karta`.

## Zagon

```powershell
cd app
npm install
copy .env.example .env.local   # vpiši VITE_SUPABASE_PUBLISHABLE_KEY in TEST_GESLO
npm run dev
```

Odpri http://localhost:5173. Karte (relief, ortofoto, gozd, plastnice) streže vtičnik `vite-karta.ts` neposredno iz `../demo/karta`, ob gradnji jih kopira v `dist/karta`.

## Ukazi

| Ukaz | Kaj |
|---|---|
| `npm run typecheck` | TypeScript (strogo) |
| `npm run lint` | ESLint, brez opozoril |
| `npm test` | enotski testi (Vitest) |
| `npm run build` | produkcijska gradnja |
| `npm run test:integracija` | RLS in RPC prek pravega API (glej spodaj) |
| `npx vite-node scripts/seed-razvoj.ts` | razvojni podatki (LD Testna dolina, stojišča iz dema) |

## Integracijski testi in razvojni podatki

Oba ustvarita testne račune `@lov.test` prek običajne registracije, zato v Supabase potrebujeta:
- **Authentication → Sign In / Providers → Confirm email: OFF** (sicer registracija čaka na e-pošto),
- **Allow anonymous sign-ins: ON** (gostje in gonjači brez računa).

Geslo testnih računov je `TEST_GESLO` v `.env.local` (ni v repozitoriju).

## Zgradba

```
src/
  auth/        seja, zaščita poti, prijava in registracija
  karta/       Leaflet: podlage iz LiDAR (podlaga.ts), komponenta <Karta>
  lib/         odjemalec Supabase, tipi baze, geometrija, besedila, napake
  postavitev/  ogrodje (stranski meni, spodnja navigacija), aktivna LD
  strani/      strani aplikacije
  ui/          gradniki: Gumb, Polja, Kartica, Dialog, Obvestila, Zavihki …
tests/         integracijski testi in pomočniki
```

Napake iz baze prevede `lib/napake.ts`; sporočila naših RPC funkcij so že v slovenščini.
