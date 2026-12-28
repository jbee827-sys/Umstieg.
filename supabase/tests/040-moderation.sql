begin;
set local search_path = public, extensions;
select plan(57);
select test.um('2027-01-10 12:00+01');
select test.konto(k) from unnest(array['autor', 'k1', 'k2', 'k3', 'k4', 'mod', 'mod2']) k;
select test.konto('jung', '1 day'); select test.konto('chef', '30 days', 'verwaltung');
create function test.neu() returns void language sql as $$
  select set_config('test.b', test.als('autor', $q$select beitrag_anlegen('{"eva":"8011160","gleis_an":"14","gleis_ab":"6","barrierefrei":false,"titel":"Ein Beitrag"}')$q$), true) $$;
create function test.m(p_konto text, p_grund text default 'werbung') returns text language sql as $$
  select test.als(p_konto, format('select beitrag_melden(%L, %L)', current_setting('test.b'), p_grund)) $$;
create function test.st() returns text language sql as $$ select status from intern.beitrag where id = current_setting('test.b')::uuid $$;
create function test.e(p_konto text, p_handlung text, p_vorlage text default null, p_email text default null) returns text language sql as $$
  select test.als(p_konto, format('select beitrag_entscheiden(%L, %L, %L)', current_setting('test.b'), p_handlung, p_vorlage), p_email) $$;
create function test.post(p_art text) returns int language sql as $$ select count(*)::int from intern.mitteilung where art = p_art and beitrag_id = current_setting('test.b')::uuid $$;

-- Rechte vergeben
select is(test.als('k1', $$select moderator_setzen('k1@example.org', '{meldungen}')$$), 'FEHLER recht_fehlt', 'Mitglied vergibt keine Rechte');
select is(test.als('chef', $$select moderator_setzen('Mod@Example.org', '{meldungen}')$$), '', 'Verwaltung vergibt');
select is(test.als('mod', $$select moderator_setzen('mod@example.org', '{konten}')$$, 'mod@example.org'), 'FEHLER recht_fehlt', 'Moderator erweitert sich nicht selbst');
select is((select count(*)::int from intern.moderation where concat(ziel_id, handlung, begruendung_text) ilike '%example.org%'), 0, 'keine E-Mail im Protokoll');

-- Frist
select test.neu();
select is(test.m('autor'), 'FEHLER eigener_inhalt', 'eigenen nicht melden');
select is(test.m('k1', 'quatsch'), 'FEHLER angabe_ungueltig', 'unbekannter Grund');
select is(test.m('k1'), '', 'erste Meldung'); select is(test.st(), 'sichtbar', 'eine Meldung: nichts');
select test.m('k1'); select is(test.st(), 'sichtbar', 'dasselbe Konto zaehlt einmal');
select test.m('jung'); select is(test.st(), 'sichtbar', 'junges Konto zaehlt nicht');
select is(test.als(null, format('select gast_melden(%L, %L)', current_setting('test.b'), 'rechtswidrig'), null, 'service_role'), '', 'Gast ueber das Backend');
select is(test.st(), 'sichtbar', 'Gast zaehlt nicht');
select test.m('k2'); select is(test.st(), 'gemeldet', 'zwei zaehlende: Frist');
select is((select sperre_ab from intern.beitrag where id = current_setting('test.b')::uuid), intern.jetzt() + interval '24 hours', '24 Stunden');
select is(test.post('beitrag_gemeldet'), 1, 'Mitteilung');
select is(test.als(null, $$select jsonb_array_length(beitraege_lesen('8011160'))$$), '1', 'bleibt sichtbar');
select test.weiter('23 hours'); select intern.zeitlauf(); select is(test.st(), 'gemeldet', 'vor Ablauf nichts');

-- Behalten
select is(test.e('k1', 'behalten'), 'FEHLER recht_fehlt', 'Mitglied entscheidet nicht');
select is(test.e('mod', 'behalten'), 'FEHLER recht_fehlt', 'ohne E-Mail im Token kein Recht');
select is(test.e('mod2', 'behalten', null, 'anders@example.org'), 'FEHLER recht_fehlt', 'andere Adresse');
select is(test.als('mod', $$select jsonb_array_length(moderation_liste()->'beitraege')$$, 'mod@example.org'), '1', 'Liste');
select is(test.als('mod', $$select moderation_liste()->'hinweise'$$, 'mod@example.org'), 'null', 'nur mit passendem Recht');
select ok(test.als('mod', $$select moderation_liste()::text$$, 'mod@example.org') !~ '"(k1|k2|jung|autor)"', 'Liste nennt keine Melder');
select is(test.e('mod', 'behalten', null, 'MOD@example.org'), '', 'Behalten'); select is(test.st(), 'sichtbar', 'Frist aufgehoben');
select test.m('k1'); select test.m('k3'); select is(test.st(), 'sichtbar', 'eine neue Meldung reicht nicht');
select test.m('k4'); select is(test.st(), 'gemeldet', 'zwei neue: neue Frist');

-- Automatische Sperre, Widerspruch, Wiederherstellen
select test.weiter('24 hours'); select is(intern.zeitlauf()->>'gesperrt', '1', 'Zeitlauf sperrt'); select is(test.st(), 'gesperrt', 'gesperrt');
select is((select handlung from intern.moderation order by id desc limit 1), 'automatisch_gesperrt', 'Protokoll');
select is(test.als(null, $$select beitraege_lesen('8011160')::text$$), '[]', 'nicht mehr lesbar');
select is(test.als('autor', $$select meine_beitraege()->0->>'status'$$), 'gesperrt', 'Autor sieht ihn');
select is(test.als('k1', format('select widersprechen(%L, %L)', (select id from intern.mitteilung where art = 'beitrag_gesperrt'), 'Bitte pruefen')), 'FEHLER nicht_gefunden', 'fremder Widerspruch');
select is(test.als('autor', format('select widersprechen(%L, %L)', (select id from intern.mitteilung where art = 'beitrag_gesperrt'), 'Bitte pruefen')), '', 'Widerspruch');
select is(test.als('mod', $$select moderation_liste()->'beitraege'->0->>'widerspruch'$$, 'mod@example.org'), 'Bitte pruefen', 'in der Liste');
select test.weiter('1 minute'); select is(test.e('mod', 'wiederherstellen', null, 'mod@example.org'), '', 'Wiederherstellen'); select is(test.st(), 'sichtbar', 'wieder da');
select is(test.als('autor', $$select meine_mitteilungen()->0->>'art'$$), 'beitrag_wiederhergestellt', 'Mitteilung dazu');

-- Schwere Gruende, Sperren mit Begruendung
select test.neu(); select test.m('k1', 'foto_person'); select test.m('k2', 'rechtswidrig'); select is(test.st(), 'gemeldet', 'verschiedene schwere Gruende: Frist');
select test.m('k3', 'foto_person'); select is(test.st(), 'ausgeblendet', 'zweimal derselbe: sofort ausgeblendet');
select is(test.e('mod', 'sperren', null, 'mod@example.org'), 'FEHLER begruendung_fehlt', 'Begruendung ist Pflicht');
select is(test.e('mod', 'sperren', 'foto_person', 'mod@example.org'), '', 'Sperren');

-- Konten, Hinweise, Einstellwerte, Woerter
select is(test.als('mod', $$select konto_sperren('Nutzer k1', 7, 'werbung')$$, 'mod@example.org'), 'FEHLER recht_fehlt', 'Recht „konten“ noetig');
select is(test.als('chef', $$select konto_sperren('Nutzer k1', 7, 'werbung')$$), '', 'Konto sperren');
select is(test.als('k1', $$select favorit_setzen('8011160', true)$$), 'FEHLER konto_gesperrt', 'gesperrt');
select is(test.als('chef', $$select konto_entsperren('Nutzer k1')$$), '', 'entsperren');
select is(test.als('chef', $$select konto_sperren('Nutzer chef', null, 'werbung')$$), 'FEHLER nicht_gefunden', 'Verwaltung nicht sperrbar');
select test.neu(); select set_config('test.h', test.als('autor', format('select hinweis_geben(%L, %L)', current_setting('test.b'), 'aufzug'))::jsonb->>'id', true);
select test.weiter('1 minute'); select test.als(k, format('select reagieren(%L, %L, %L)', 'hinweis', current_setting('test.h'), 'falsch')) from unnest(array['k1', 'k2']) k;
select is(test.als('chef', $$select moderation_liste()->'hinweise'->0->>'zustand'$$), 'umstritten', 'umstrittener Hinweis in der Liste');
select test.weiter('1 minute'); select test.als('chef', format('select hinweis_entscheiden(%L, %L)', current_setting('test.h'), 'stimmt'));
select test.weiter('1 minute'); select test.als('k3', format('select reagieren(%L, %L, %L)', 'hinweis', current_setting('test.h'), 'falsch'));
select is(test.als(null, format('select e->>%L from jsonb_array_elements(hinweise_lesen(%L)) e where e->>%L = %L', 'zustand', '8011160', 'id', current_setting('test.h'))), 'bestaetigt', '(5c) Moderator „stimmt“, ein neues Falsch aendert nichts');
select is(test.als('chef', $$select einstellwert_setzen('hinweis_tage_aufzug', '10')$$), '', 'Einstellwert');
select is(test.als('chef', $$select einstellwert_setzen('community_aktiv', '5')$$), 'FEHLER angabe_ungueltig', 'falsche Art');
select is(test.als('chef', $$select wort_setzen('Testschimpf', 'teil', true)$$), '', 'Wort ergaenzen');
select ok(intern.wort_gesperrt('testschimpf'), 'wirkt sofort');
select is(test.als('autor', $$select konto_entfernen('autor')$$), 'FEHLER 42501', 'Konto entfernt sich nicht selbst');
select is(test.als(null, $$select konto_entfernen('autor')$$, null, 'service_role'), 'true', 'Backend entfernt');
select ok((select count(*) > 0 and bool_and(autor_id is null) from intern.beitrag), 'Beitraege bleiben ohne Namen');
select test.weiter('13 months'); select intern.zeitlauf(); select is((select count(*)::int from intern.moderation), 0, 'Protokoll nach 12 Monaten geloescht');
select * from finish();
rollback;
