-- Faza 1, korak 5: pravice na tabelah.
-- Projekt privzeto ne dodeli SELECT/INSERT/UPDATE/DELETE vlogi authenticated, dodeli pa TRUNCATE,
-- ki obide RLS. Dostop do vrstic tako ureja samo RLS, tabelo pa ne more izprazniti nihče iz odjemalca.

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
revoke truncate, references, trigger on all tables in schema public from authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
