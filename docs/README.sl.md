# Skupni lov (slovenski opis)

> Angleški pregled projekta: [README.md](../README.md).

Aplikacija za organizacijo skupnih lovov in pogonov v lovskih družinah: lovišče in stojišča na LiDAR karti, vabila in gostje, žreb stojišč, pot vsakega gonjača in delo v gozdu brez signala.

> Stanje: **faza 1 (MVP)** je zgrajena, cilj so pogoni januarja 2027. To je demo za preizkušanje, ne produkcija.
> **Aplikacija:** https://lovska-aplikacija.maradin-jan.workers.dev (vsak PR ima svoj predogled `pr-<n>`).
> Načrt po fazah: [docs/nacrt.md](nacrt.md) · stanje in odprto: [STANJE.md](../STANJE.md) · dnevnik sprememb: [SPREMEMBE.md](../SPREMEMBE.md)

## Arhitektura

```
 Brskalnik / nameščena PWA (telefon)
 ├─ React aplikacija (app/)                    ─ HTTPS ─►  Supabase
 │   ├─ Service Worker: lupina + karte (Cache Storage)      ├─ Auth (e-pošta, anonimni gostje)
 │   └─ IndexedDB: paket lova za brez signala               ├─ Postgres + PostGIS, RLS na vseh tabelah
 │                                                          ├─ RPC funkcije (žreb, vabila, paket lova …)
 └─ statične datoteke ◄─ Cloudflare Workers ◄─ GitHub       └─ Storage (fotografije)
                          (gradnja ob vsakem pushu)
```

Podrobno (tokovi podatkov, model pravic, odločitve): [docs/arhitektura.md](arhitektura.md).

## Sklad: kaj, zakaj, kje

| Tehnologija | Zakaj | Kje |
|---|---|---|
| **Vite + React 18 + TypeScript (strogo)** | hiter razvoj, tipi iz baze | `app/` |
| **Tailwind CSS** | dosleden videz iz žetonov dema (barve, razmiki) | `app/tailwind.config.js`, `app/src/ui/` |
| **TanStack Query** | predpomnjenje in osveževanje podatkov iz Supabase | `app/src/podatki/` |
| **Supabase Auth** | prijava z e-pošto, anonimna prijava gostov in gonjačev | `app/src/auth/`, `app/src/strani/gost/` |
| **Postgres + PostGIS** | geometrija lovišč, pogonov, stojišč in poti | `supabase/migrations/` |
| **Row Level Security** | pravice v bazi (vodja, član, gost), ne v aplikaciji | `supabase/migrations/*_02_rls.sql`, shema `zasebno` |
| **RPC funkcije** | atomarni postopki: žreb, vabila, prisotnost, paket lova | `supabase/migrations/*_03_rpc.sql` |
| **Supabase Storage** | fotografije stalnih točk | bucket `fotografije` |
| **Leaflet + Geoman** | 2D karta, risanje meja, pogonov in poti | `app/src/karta/` |
| **three.js** | 3D pogled terena z višinskim modelom | `app/src/karta/Teren3D.tsx` |
| **LiDAR podlage (GURS CLSS)** | relief, ortofoto, gozd, plastnice | `demo/karta/`, izdelava v `priprava/` |
| **Workbox (vite-plugin-pwa) + IndexedDB** | aplikacija in karte delujejo brez signala | `app/vite.config.ts`, `app/src/lib/paket.ts` |
| **dnd-kit** | razporeditev na stojišča s povleci in spusti (tudi dotik) | `app/src/strani/lov/Razporeditev.tsx` |
| **Vitest + Testing Library** | enotski in dimni testi, integracijski testi RLS | `app/src/**/*.test.ts*`, `app/tests/` |
| **GitHub Actions** | tipi, lint, testi in gradnja na vsakem PR | `.github/workflows/ci.yml` |
| **Cloudflare Workers (statične datoteke)** | objava `main` in predogled vsakega PR-ja (prek GitHub Actions), glave za predpomnjenje | `app/wrangler.jsonc`, `app/public/_headers` |

## Zgradba repozitorija

```
app/        spletna aplikacija (glej app/README.md)
supabase/   migracije (vir resnice za bazo), testi RLS, čakajoče migracije
demo/       prvotni vizualni prototip in podatki karte, ki jih uporablja tudi app/
priprava/   Python skripte za izdelavo karte iz LiDAR (docs/podatki-karte.md)
docs/       načrt, shema baze, arhitektura, kontekst, arhiv
.github/    CI, predloge za PR in issue, Dependabot
```

## Lokalni zagon

```powershell
cd app
npm install
copy .env.example .env.local   # vpiši VITE_SUPABASE_PUBLISHABLE_KEY (in TEST_GESLO za teste)
npm run dev
```

Odpri http://localhost:5173. Ukazi, testi in razvojni podatki: [app/README.md](../app/README.md).

Prvotni demo (brez gradnje): `python -m http.server 8765 --directory demo`, nato http://localhost:8765.

## Potek dela

Vsaka sprememba gre prek PR-ja z zelenim CI; pravila (veje, commiti, migracije) so v [CONTRIBUTING.md](../CONTRIBUTING.md). Zgodovina faze 1: izdaja [`v0.1.0-faza1`](https://github.com/jan-maradin/lovska-aplikacija/releases/tag/v0.1.0-faza1) (PR #1–#10).

## Viri

Podatki karte: GURS, Ciklično lasersko skeniranje Slovenije (CLSS) 2023–2025, CC BY 4.0. Stojišča in osebe v testnih podatkih so izmišljeni.
