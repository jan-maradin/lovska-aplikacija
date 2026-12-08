# Stanje

## Kje smo (8. 12. 2026)
- Baza faze 1 na osebnem Supabase (migracije 01–03), RLS in RPC.
- Spletna aplikacija `app/` s celotnim obsegom faze 1 v osmih zloženih PR-jih (#1–#8). Podrobnosti: `NOCNO-POROCILO.md`.

## Naslednji koraki
- Nastavitve Auth (Confirm email OFF, Anonymous sign-ins ON), nato `npm run test:integracija` in `scripts/seed-razvoj.ts`.
- Preizkus celotne poti v brskalniku in na telefonu (brez signala).
- Pregled in združitev PR-jev po vrsti.

## Odprto
- Migracija 04 (zmogljivost) in `supabase/tests/rls.sql` čakata na potrditev v SQL editorju.
- Odprta vprašanja iz `NACRT.md` (žreb na pogon ali dan, obrazec poročila za Lisjak).
- CAPTCHA za anonimno prijavo; posodobitev lokalnega Node na 20.
