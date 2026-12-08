# Skupni lov: an offline-first app for organised hunts

A mobile web app for Slovenian hunting clubs to plan and run driven hunts. The hunt leader sets up the hunting ground and stands on a LiDAR terrain map, invites members and guests, draws stand assignments, and plans the route of each beater. On the day, every hunter gets their own stand, their neighbours and the way there on the phone, and all of it works **deep in the forest with no signal**.

> **Status:** phase 1 (MVP) is built and deployed. The first real hunts with it are planned for January 2027.
> **Live app:** https://lovska-aplikacija.maradin-jan.workers.dev (invite-only; every pull request gets its own preview URL)
> **Author:** Jan Maradin. Built with Claude Code.

![On the day: "your stand 25" in 3D with the left and right neighbour (name, distance, bearing) and the beaters' routes](docs/slike/app-moje-stojisce-3d.jpg)
<sub>On the day of the hunt: "your stand 25" on the 3D LiDAR terrain, with the left neighbour (90 m, west) and the right neighbour (90 m, east). The orange lines are the planned route of every beater.</sub>

| Stand assignment | Club home |
|---|---|
| ![Stand assignment: draw, publish, drag people onto stands, beaters with their route length](docs/slike/app-razporeditev.jpg) | ![Home: upcoming hunts with status and sign-ups, hunting ground map](docs/slike/app-domov.jpg) |
| The hunt leader runs the **draw** (respecting locked stands and who is present at the assembly point) or drags people onto stands. The assignment stays hidden until it is published. The beaters and dog handlers are listed with the length of their planned route. | Upcoming hunts with their status (published, in progress) and sign-ups, and the hunting ground map. |

<p>
  <img src="docs/slike/teren-3d.jpg" width="24%" alt="3D terrain with the line of stands">
  <img src="docs/slike/stojisce-sosedi.jpg" width="24%" alt="Selected stand: neighbours and the way from the assembly point">
  <img src="docs/slike/karta-relief.jpg" width="24%" alt="2D LiDAR relief map with the route to the stand">
  <img src="docs/slike/primerjava-orto.jpg" width="24%" alt="Swipe comparison of LiDAR relief and orthophoto">
</p>
<sub>The map on a phone. From left:
<ul>
<li>3D terrain with the stands;</li>
<li>the selected stand with its neighbours and the way from the assembly point (340 m, +34 m, about 9 min);</li>
<li>the relief map with the route;</li>
<li>relief and orthophoto side by side with a slider.</li>
</ul>
All screenshots use the demo club "LD Testna dolina" (<code>app/scripts/demo-lov.ts</code>), so its people and stands are fictional. The live app is invite-only: hunting clubs invite their members, and guests join by link.</sub>

## Why

I hunt, and I know the problem first-hand. On a driven hunt, a group of hunters and beaters spreads out in a forest that many of them don't know well. Mistakes are common:
- people walk to the wrong stand;
- nobody is sure where the neighbours are, which matters for safety;
- beaters drift off their line;
- the paper list of who stands where is the only record.

There is usually no mobile signal where it matters. I compared the existing apps (WeHunt, HuntersMapp, Revierwelt, onX/HuntStand and the Slovenian hunting association's tools) feature by feature ([`docs/nacrt.md`](docs/nacrt.md) §1):
- all of them show positions only with mobile signal;
- none of them works in Slovenian;
- none has LiDAR forest maps.

Offline use is the main gap this app targets.

## What it does (phase 1)

| Before the hunt | On the day | After |
|---|---|---|
| Club, members, roles; hunting ground boundary and permanent stands with photos | Attendance at the assembly point (the official participant list) | Game tally per drive |
| New hunt: assembly point, drives (polygon, stands, direction of the drive, route of each beater) | Draw and publish stand assignments; everyone sees "my card": stand, neighbours, route | Leader's report |
| Invitations: yes / no / maybe, preferred role, dogs, guests; guests and beaters join by link or QR code without an account | **Hunt package** downloaded to the phone while there is Wi-Fi: map, stands, routes, people | |
| Assignment by drag and drop, or a **draw** with locked stands (elderly, guests next to their host); hidden until the leader publishes it | Offline navigation to the stand; left and right neighbour with distance and bearing; warning when a beater leaves their route | |
| Drawings with visibility levels: everyone / leadership / only me | | |

The full product plan by phases (live positions over LoRa mesh without signal, native app, statistics) is in [`docs/nacrt.md`](docs/nacrt.md) (Slovenian).

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Phone: installed PWA"]
        UI["React + TypeScript"]
        SW["Service Worker<br/>app shell + map tiles<br/>(versioned cache)"]
        IDB[("IndexedDB<br/>hunt package")]
    end
    subgraph Supabase
        AUTH["Auth<br/>email + anonymous guests"]
        PG[("Postgres + PostGIS<br/>RLS on all 17 tables")]
        RPC["RPC functions<br/>draw, invitations,<br/>attendance, hunt package"]
        ST["Storage<br/>stand photos"]
    end
    CF["Cloudflare Workers<br/>static hosting"]
    LIDAR["priprava/ (Python)<br/>LiDAR → relief, forest,<br/>contours, 3D mesh"]
    UI <-->|offline| SW
    UI <-->|offline| IDB
    UI <-->|HTTPS| AUTH
    UI <-->|HTTPS| RPC
    RPC --> PG
    UI --> ST
    CF --> UI
    LIDAR -->|map layers| CF
```

### Engineering decisions

- **Permissions live in the database, not in the app.** All 17 tables have row-level security, and roles are leader, member and guest. Multi-step operations (draw, invitations, attendance, building the hunt package) are atomic Postgres functions, so a half-finished draw cannot happen. Integration tests check the RLS policies against a real database.
- **Offline by design.** At the assembly point, while there is signal, the phone downloads a *hunt package* into IndexedDB, and the Service Worker caches the app shell and the map tiles.
  - The tile cache is versioned. A new map version clears the old one at startup, so a hunter never navigates on stale terrain.
  - A missing tile never gets cached as `index.html`. This is a real bug that broke offline maps and was fixed.
- **Maps from open national LiDAR data.** Python scripts in [`priprava/`](priprava/) turn GURS CLSS point clouds (~3 GB per area) into relief, forest height, contour lines, orthophoto and a 3D terrain mesh. With them you can see sinkholes, forest roads and clearings that no standard map shows.
- **Guests without accounts.** Guests and beaters join by link or QR code through Supabase anonymous auth. A guest's access expires 36 hours after the start of the hunt day, which is enforced in the RLS policies.
- **Additive-only migrations.** Local development, PR previews and `main` share one database, so a PR may only add (columns, tables, policies). Removals ship in a separate PR once `main` no longer uses them ([`CONTRIBUTING.md`](CONTRIBUTING.md)).
- **Test on a real phone before merging.** Every PR is built in CI and uploaded to Cloudflare as a preview version. CI posts the link as a PR comment, so a change can be tried on a phone in the forest before it reaches `main`.

## Stack

| Part | Tech |
|---|---|
| App | Vite, React 18, TypeScript (strict), Tailwind CSS, TanStack Query, dnd-kit (drag and drop, works with touch) |
| Maps | Leaflet + Geoman (2D, drawing), three.js (3D terrain from a digital elevation model) |
| Offline | Workbox (vite-plugin-pwa), IndexedDB |
| Backend | Supabase: Auth, Postgres + PostGIS, RLS, RPC, Storage |
| Map data | Python: LiDAR processing from GURS CLSS 2023–2025 (CC BY 4.0) |
| Quality | Vitest + Testing Library (unit and smoke tests), RLS integration tests, ESLint |
| Delivery | GitHub Actions: types, lint, tests, build and a Cloudflare preview on every PR; squash merge; Dependabot |

## Repository layout

```
app/        web app (see app/README.md)
supabase/   migrations (source of truth for the database), RLS tests
demo/       original visual prototype and map data, also used by app/
priprava/   Python scripts that build the map from LiDAR (docs/podatki-karte.md)
docs/       plan, schema, architecture, decision context (Slovenian)
.github/    CI, PR and issue templates, Dependabot
```

## Running it

```bash
cd app
npm install
cp .env.example .env.local   # set VITE_SUPABASE_PUBLISHABLE_KEY (and TEST_GESLO for tests)
npm run dev                  # http://localhost:5173
```

The map prototype runs without any backend:

```bash
python -m http.server 8765 --directory demo   # http://localhost:8765
```

## Documentation (Slovenian)

| File | Content |
|---|---|
| [`docs/nacrt.md`](docs/nacrt.md) | Product plan by phases, roles, data model, open questions |
| [`docs/arhitektura.md`](docs/arhitektura.md) | Data flows, permission model, decisions |
| [`docs/shema-faza1.md`](docs/shema-faza1.md) | Database schema, phase 1 |
| [`docs/podatki-karte.md`](docs/podatki-karte.md) | How the map is built from LiDAR |
| [`STANJE.md`](STANJE.md) / [`SPREMEMBE.md`](SPREMEMBE.md) | Current state / change log |
| [`docs/README.sl.md`](docs/README.sl.md) | Slovenian overview |

Map data: GURS, Cyclic Aerial Laser Scanning of Slovenia (CLSS) 2023–2025, CC BY 4.0. Stands and people in the test data are fictional.
