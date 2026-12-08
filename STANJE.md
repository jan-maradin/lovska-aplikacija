# Stanje

## Kje smo (8. 12. 2026)
- **Faza 1 je v `main`** (PR #1–#10, izdaja `v0.1.0-faza1`): baza na osebnem Supabase (migracije 01–03, 05, 06) z RLS in RPC; spletna aplikacija `app/` s celotnim obsegom faze 1, potmi gonjačev in 3D pogledom. Poročilo nočnega dela: [docs/arhiv/nocno-porocilo-faza1.md](docs/arhiv/nocno-porocilo-faza1.md).
- Repozitorij urejen: dokumenti v `docs/`, README s skladom, pravila v `CONTRIBUTING.md`, predloge in Dependabot v `.github/`.
- Aplikacija je objavljena na Cloudflare Workers (https://lovska-aplikacija.maradin-jan.workers.dev), vsak PR ima svoj predogled.
- README v angleščini s posnetki zaslona (slovenski opis v `docs/README.sl.md`).

## Naslednji koraki
- Preizkus na telefonu: namestitev PWA, prenos na zboru, delo brez signala, GPS.
- CAPTCHA (Turnstile) pred deljenjem povezave drugim.

## Odprto
Odprto delo je v [GitHub Issues](../../issues): migracija 04 (zmogljivost) in `supabase/tests/rls.sql`, CAPTCHA, Node 20 lokalno, preizkus na telefonu. Odprta vprašanja produkta: [docs/nacrt.md](docs/nacrt.md) (žreb na pogon ali dan, obrazec poročila za Lisjak).
