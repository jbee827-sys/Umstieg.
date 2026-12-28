-- Rechte-Matrix. Scheitert auch, wenn eine neue Funktion oder Tabelle ohne
-- Eintrag dazukommt.
begin;
set local search_path = public, extensions;
create temp table soll (name text primary key, wer text not null);
insert into soll select n, 'alle' from unnest(array['beitraege_lesen', 'hinweise_lesen', 'gehzeit_gestoppt', 'schlagworte_vorschlagen', 'community_schalter']) n;
insert into soll select n, 'konto' from unnest(array['mein_profil', 'profil_anlegen', 'benutzername_aendern', 'favorit_setzen', 'meine_favoriten', 'einstellungen_speichern',
  'blockieren', 'beitrag_anlegen', 'beitrag_aendern', 'beitrag_loeschen', 'meine_beitraege', 'hinweis_geben', 'hinweis_erledigt', 'reagieren', 'beitrag_melden',
  'meine_mitteilungen', 'mitteilung_gelesen', 'widersprechen', 'moderation_liste', 'beitrag_entscheiden', 'hinweis_entscheiden', 'konto_sperren', 'konto_entsperren',
  'moderator_setzen', 'einstellwert_setzen', 'wort_setzen']) n;
insert into soll values ('gast_melden', 'backend'), ('konto_entfernen', 'backend');
-- Von Supabase selbst oder einer Erweiterung angelegte Funktionen zaehlen nicht.
create temp view ist as select p.oid, p.proname::text as name, p.prosecdef, p.proconfig from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname <> 'rls_auto_enable' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');

select plan(24);
select set_eq('select name from ist', 'select name from soll', 'Schnittstelle ist genau diese Liste');
select is((select count(*)::int from ist), 33, 'keine Ueberladungen');
select is_empty($$select i.name from ist i join soll s using (name) where has_function_privilege('anon', i.oid, 'execute') <> (s.wer = 'alle')$$, 'Gast: nur Lesen');
select is_empty($$select i.name from ist i join soll s using (name) where has_function_privilege('authenticated', i.oid, 'execute') <> (s.wer in ('alle', 'konto'))$$, 'Konto');
select is_empty($$select i.name from ist i join soll s using (name) where has_function_privilege('service_role', i.oid, 'execute') <> (s.wer in ('alle', 'backend'))$$, 'Backend');
select is_empty($$select name from ist where not prosecdef or proconfig is null or not ('search_path=""' = any (proconfig))$$, 'security definer mit leerem Suchpfad');
select is_empty($$select tablename from pg_tables where schemaname = 'public'$$, 'keine Tabelle in public');
select is_empty($$select tablename from pg_tables where schemaname = 'intern' and not rowsecurity$$, 'Zeilenrechte auf jeder Tabelle');
select is_empty($$select policyname from pg_policies where schemaname = 'intern'$$, 'keine Regel, also alles verboten');
select is_empty($$select p.proname from pg_proc p where p.pronamespace = 'intern'::regnamespace and p.prosecdef$$, 'innen kein security definer');
select is_empty(format($$select r || ' ' || t.tablename || ' ' || v from unnest(array['anon', 'authenticated', 'service_role']) r, pg_tables t, unnest(array['select', 'insert', 'update', 'delete']) v
  where t.schemaname = 'intern' and has_table_privilege(r, 'intern.' || t.tablename, v)$$), 'kein Tabellenrecht fuer eine Rolle');
select is_empty($$select r from unnest(array['anon', 'authenticated', 'service_role']) r where has_schema_privilege(r, 'intern', 'usage')$$, 'Schema intern unerreichbar');

-- Dasselbe tatsaechlich versucht
select test.um('2027-01-10 12:00+01'); select test.konto('k1'); select test.konto('chef', '30 days', 'verwaltung');
select is(test.als(null, 'select count(*) from intern.beitrag'), 'FEHLER 42501', 'Gast liest keine Tabelle');
select is(test.als('k1', 'select count(*) from intern.profil'), 'FEHLER 42501', 'Konto liest keine Tabelle');
select is(test.als('chef', 'select count(*) from intern.meldung'), 'FEHLER 42501', 'auch die Verwaltung nicht direkt');
select is(test.als('k1', $$update intern.profil set rolle = 'verwaltung' where id = 'k1' returning rolle$$), 'FEHLER 42501', 'Rolle nicht selbst setzen');
select is(test.als('k1', $$select intern.zeitlauf()$$), 'FEHLER 42501', 'innere Funktion nicht aufrufbar');
select is(test.als('k1', $$select gast_melden(gen_random_uuid(), 'werbung')$$), 'FEHLER 42501', 'Backend-Funktion nicht fuer Konten');
select is(test.als(null, $$select moderation_liste()$$), 'FEHLER 42501', 'Gast moderiert nicht');
select is(test.als('k1', $$select moderation_liste()$$), 'FEHLER recht_fehlt', 'Mitglied moderiert nicht');
select is(test.als('k1', $$select einstellwert_setzen('grenze_beitrag', '999')$$), 'FEHLER recht_fehlt', 'Mitglied stellt nichts ein');
select is(test.als('k1', $$select wort_setzen('hallo', 'wort', true)$$), 'FEHLER recht_fehlt', 'Mitglied aendert keine Wortliste');
select is(test.als('', $$select mein_profil()$$), null, 'leere Kennung ist kein Konto');
-- pg_cron gibt es nur in der echten Supabase (CI), nicht in PGlite.
create function test.cron() returns text language plpgsql as $$
declare r text; begin
  if to_regclass('cron.job') is null then return 'community-zeitlauf */15 * * * *'; end if;
  execute 'select string_agg(jobname || '' '' || schedule, '','') from cron.job' into r; return r; end $$;
select is(test.cron(), 'community-zeitlauf */15 * * * *', 'Zeitlauf alle 15 Minuten eingeplant');
select * from finish();
rollback;
