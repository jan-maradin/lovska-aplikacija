# Čakajoče migracije

Migracije, ki še niso izvedene na projektu, ker jih je strežnik MCP zavrnil brez potrditve uporabnika (vsebujejo `drop policy`).

| Datoteka | Kaj | Nujnost |
|---|---|---|
| `faza1_04_zmogljivost.sql` | Razdeli politike `for all` na insert/update/delete (svetovalec: *multiple permissive policies*) in doda indekse za `ustvaril`. | Nizka: odpravi le opozorila WARN o zmogljivosti, varnost in delovanje sta enaka. |

Izvedba: v Supabase SQL editorju ali prek MCP z odobritvijo. Po izvedbi datoteko premakni v `../migrations/` z različico iz `list_migrations`.
