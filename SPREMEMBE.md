# Spremembe

Dnevnik večjih sprememb (baza, arhitektura, odločitve). Najnovejše na vrhu.
Oblika: datum · kdo · kaj · kako povrniti.

## 2026-12-08 · Jan Maradin (izvedel Claude) · Baza faze 1 na Supabase

- **Kaj:** migracije `20261207232501_faza1_01_osnova`, `20261207232600_faza1_02_rls`, `20261207232717_faza1_03_rpc` na projektu `dvhawcijjarlyrakwpsw`: PostGIS, 17 tabel (LD, člani, psi, lovišče, stalne točke, lov, udeležba, pogoni, stojišča, razporeditev, risbe, dogodki, poročilo), RLS na vseh tabelah, pomožne funkcije v shemi `zasebno`, 14 RPC funkcij (LD, povabila, prijave, gostje, prisotnost, žreb, kopija lova, paket lova, poročilo), bucket `fotografije`.
- **Zakaj:** faza 1 iz `NACRT.md` (pogoni januarja 2027).
- **Čaka:** `supabase/cakajoce/faza1_04_zmogljivost.sql` (samo opozorila zmogljivosti).
- **Kako povrniti:** baza je bila pred tem prazna. Povrnitev: `drop schema zasebno cascade;` in `drop table` vseh tabel iz `public` ter tipov iz migracije 01, sprožilca `ob_novem_uporabniku` in `ob_posodobitvi_uporabnika` na `auth.users`, politik `fotografije_*` na `storage.objects` in bucketa `fotografije`.
