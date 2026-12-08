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
| `npx vite-node scripts/demo-lov.ts` | demo za predstavitev: 14 članov, lov danes (zbor, žreb, poti gonjačev, risbe) in potrjen jesenski lov |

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

## Objava (Cloudflare Workers)

Dve poti, obe gradita isto `app/` na Node 20:

| Veja | Ukaz | Naslov |
|---|---|---|
| `main` | Cloudflare Workers Builds: `npm run build`, `npx wrangler deploy` | https://lovska-aplikacija.maradin-jan.workers.dev |
| PR | GitHub Actions (`ci.yml`, posel *Predogled na Cloudflare*): `npx wrangler versions upload --preview-alias pr-<n>` | `https://pr-<n>-lovska-aplikacija.maradin-jan.workers.dev`, povezava v komentarju PR-ja |

- **Cloudflare (main):** Settings → Builds → Production: root `app`, build `npm run build`, deploy `npx wrangler deploy`, build variables `NODE_VERSION=20`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (vgradijo se v kodo ob gradnji). Cloudflarove gradnje vej so izklopljene: njihova beta (`wrangler preview`) ne upošteva nastavitev gradnje.
- **GitHub (PR):** secret `CLOUDFLARE_API_TOKEN` (predloga *Edit Cloudflare Workers*) in variable `VITE_SUPABASE_PUBLISHABLE_KEY`. Brez njiju CI uspe, predogled pa se preskoči z opozorilom. PR iz forka predogleda nima (nima dostopa do secretov).
- Predogled je nova *različica* Workerja z vzdevkom; glavnega naslova ne spremeni. Hrani se zadnjih 1000 vzdevkov.
- `wrangler.jsonc`: statične datoteke iz `dist`, usmerjanje SPA (neznana pot → `index.html`, manjkajoča datoteka → 404).
- `public/_headers`: predpomnjenje (`/assets` za vedno, karte en dan, `sw.js` vedno svež) in varnostne glave.
- Supabase → Authentication → URL Configuration mora poznati glavni in predogledne naslove (povezave za povabila, goste in geslo gradi aplikacija iz `window.location.origin`).
- **Povrnitev:** Cloudflare → Workers → `lovska-aplikacija` → Deployments → prejšnja različica → *Rollback*. Baze povrnitev ne spremeni.
- **Baza je skupna** lokalnemu razvoju, predogledom in glavnemu naslovu: migracije v PR-ju so le aditivne ([CONTRIBUTING.md](../CONTRIBUTING.md)).
- **Nova karta:** povečaj `IME_PREDPOMNILNIKA_KARTE` v `src/lib/predpomnilnikKarte.ts`; telefoni nato stare ploščice zbrišejo in ponudijo nov prenos.
