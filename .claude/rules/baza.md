---
paths:
  - "supabase/**"
  - "app/tests/**"
  - "app/src/lib/database.types.ts"
---

# Baza (Supabase)

- Lokalni razvoj, predogledi PR-jev in `main` uporabljajo isto bazo. Migracija v PR-ju je le aditivna (nov stolpec, tabela, funkcija, politika); brisanje ali preimenovanje gre v ločen PR, ko ga `main` ne uporablja več.
- Izvedene migracije ne spreminjaj; popravek je nova migracija. Ime = različica s strežnika + opis (`20261210204247_faza1_07_varnost.sql`).
- Nov stolpec v `lov` ali `udelezba` potrebuje `grant select (<stolpec>) … to authenticated`, sicer ga aplikacija ne vidi (migracija `faza1_08_odvzem_zetonov`).
- Nova tabela: RLS vklopljen, politike in test v `app/tests/rls.integracija.test.ts`.
- Vsaka sprememba baze dobi vnos v `SPREMEMBE.md` z načinom povrnitve.
- Tipe generiraj prek MCP `generate_typescript_types` v `app/src/lib/database.types.ts`.
