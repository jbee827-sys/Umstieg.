-- Community (D1), Teil 4: Rechte. Grundzustand „alles verboten“; eine neue
-- Funktion gehoert hier UND in supabase/tests/090-rechte.sql eingetragen.
do $$
declare r record; f record; wer text;
begin
  for r in select tablename from pg_tables where schemaname = 'intern' loop
    execute format('alter table intern.%I enable row level security', r.tablename);
  end loop;
  execute 'revoke all on all tables in schema intern from public, anon, authenticated, service_role';
  execute 'revoke all on all functions in schema intern from public, anon, authenticated, service_role';
  execute 'revoke all on schema intern from public, anon, authenticated, service_role';
  for f in
    select p.oid::regprocedure as sig, z.wer from (values
      ('alle', array['beitraege_lesen', 'hinweise_lesen', 'gehzeit_gestoppt', 'schlagworte_vorschlagen', 'community_schalter']),
      ('konto', array['mein_profil', 'profil_anlegen', 'benutzername_aendern', 'favorit_setzen', 'meine_favoriten', 'einstellungen_speichern', 'blockieren',
        'beitrag_anlegen', 'beitrag_aendern', 'beitrag_loeschen', 'meine_beitraege', 'hinweis_geben', 'hinweis_erledigt', 'reagieren', 'beitrag_melden',
        'meine_mitteilungen', 'mitteilung_gelesen', 'widersprechen', 'moderation_liste', 'beitrag_entscheiden', 'hinweis_entscheiden', 'konto_sperren',
        'konto_entsperren', 'moderator_setzen', 'einstellwert_setzen', 'wort_setzen']),
      ('backend', array['gast_melden'])) z(wer, namen)
    join pg_proc p on p.proname = any (z.namen) and p.pronamespace = 'public'::regnamespace
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    wer := case f.wer when 'alle' then 'anon, authenticated, service_role' when 'konto' then 'authenticated' else 'service_role' end;
    execute format('grant execute on function %s to %s', f.sig, wer);
  end loop;
end $$;
