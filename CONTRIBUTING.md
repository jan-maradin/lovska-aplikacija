# Kako delamo

## Veje in PR-ji

- `main` je vedno zelen in objavljen (Cloudflare Workers). Neposrednih pushov ni; vse gre prek PR-ja z zelenim CI. To izvaja zaščita veje na GitHubu (obvezen PR in posel *Aplikacija (tipi, lint, testi, gradnja)*, velja tudi za skrbnika).
- Veja na spremembo: `vrsta/kratek-opis`, npr. `funkcija/sos-gumb`, `popravek/razdalja-sosedov`.

  | Vrsta | Za |
  |---|---|
  | `funkcija/` | novo vedenje |
  | `popravek/` | napako |
  | `objava/` | gradnjo, CI, Cloudflare |
  | `urejanje/` | dokumentacijo, strukturo, preimenovanja brez spremembe vedenja |
  | `baza/` | migracijo brez sprememb aplikacije |

- En PR = ena zaokrožena sprememba. Opis po predlogi (Kaj, Zakaj, Kako preverjeno, Baza). Vsak PR dobi predogledni naslov `https://pr-<n>-lovska-aplikacija.maradin-jan.workers.dev` (komentar v PR-ju) za preizkus na telefonu.
- Združevanje: **squash merge**, naslov PR-ja postane commit v `main`. Veja se po združitvi samodejno izbriše.

## Commiti

`vrsta(področje): opis` v slovenščini, v velevniku ali opisno, brez pike na koncu.

```
funkcija(teren): opozorilo ob odmiku od poti gonjača
popravek(karta): manjkajoča ploščica ne gre v predpomnilnik
baza(rls): risbe lova vidne le udeležencem
```

Področja: `app`, `karta`, `teren`, `lov`, `auth`, `baza`, `rls`, `ci`, `docs`, `objava`.

## Baza

- Migracije so v `supabase/migrations/` in so vir resnice. Ime = različica s strežnika + opis (`20261208062755_faza1_06_pot_gonjaca.sql`).
- Izvedena migracija se ne spreminja; popravek je nova migracija.
- **Le aditivne spremembe v PR-ju** (nov stolpec, tabela, funkcija, politika). Lokalni razvoj, predogledi in `main` uporabljajo isto bazo, zato bi brisanje ali preimenovanje pokvarilo `main` že med pregledom. Odstranitev starega gre v ločen PR po tem, ko ga `main` ne uporablja več.
- Vsaka sprememba baze dobi vnos v [SPREMEMBE.md](SPREMEMBE.md) z načinom povrnitve.
- Nova tabela: RLS vklopljen, politike in test v `app/tests/rls.integracija.test.ts`.

## Kakovost

- TypeScript strogo, ESLint brez opozoril, Prettier.
- Čista logika (geometrija, razporeditev, uvoz, izvoz) ima enotske teste ob datoteki (`*.test.ts`).
- Besedila v slovenščini, cilji dotika ≥ 44 px, deluje na telefonu.
- Skrivnosti (`.env.local`, gesla, ključi service role) nikoli v repozitorij. Publishable ključ Supabase je javen, a gre prek spremenljivk okolja. Hook `.githooks/pre-commit` zavrne commit z `.env*` (razen `.env.example`) ali mapo `zasebno/`; vklop enkrat na klon: `git config core.hooksPath .githooks`.

## Oznake

`faza-1`, `faza-2`, `faza-3`, `baza`, `karta`, `brez-signala`, `ui`, `objava`, `varnost`, `odvisnosti` ter privzete `bug`, `enhancement`, `documentation`.
