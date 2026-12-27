begin;
set local search_path = public, extensions;
select plan(50);
select test.um('2027-01-10 12:00+01');
insert into intern.wortliste (wort, art) values ('testschimpf', 'teil');
select test.konto(k) from unnest(array['user_a', 'user_b', 'user_c', 'user_d', 'user_e']) k;
create function test.daten(p jsonb default '{}') returns text language sql as $$
  select quote_literal('{"eva":"8011160","gleis_an":"14","gleis_ab":"6","barrierefrei":false,"titel":"Durch die Unterführung"}'::jsonb || p) $$;
create function test.neu(p_konto text, p jsonb default '{}', p_ok boolean default false) returns text language sql as $$
  select test.als(p_konto, format('select beitrag_anlegen(%s, %L)', test.daten(p), p_ok)) $$;
create function test.liste(p_konto text default null, p_rest text default '') returns text language sql as $$
  select test.als(p_konto, format($f$select string_agg(e->>'titel', ',' order by n) from jsonb_array_elements(beitraege_lesen('8011160', '14', '6'%s)) with ordinality t(e, n)$f$, p_rest)) $$;

-- Pruefungen beim Anlegen
select is(test.neu('user_a', '{"titel":"Kurz"}'), 'FEHLER text_zu_kurz', 'Titel zu kurz');
select is(test.neu('user_a', jsonb_build_object('titel', repeat('ab', 41))), 'FEHLER text_zu_lang', 'Titel zu lang');
select is(test.neu('user_a', jsonb_build_object('beschreibung', repeat('ab', 1001))), 'FEHLER text_zu_lang', 'Text zu lang');
select is(test.neu('user_a', '{"beschreibung":"so ein t3stsch1mpf"}'), 'FEHLER wortfilter', 'Wortfilter');
select is(test.neu('user_a', '{"barrierefrei":null}'), 'FEHLER angabe_fehlt', 'Barrierefrei ist Pflicht');
select is(test.neu('user_a', '{"eva":"abc"}'), 'FEHLER angabe_fehlt', 'EVA-Nummer');
select is(test.neu('user_a', '{"status":"sichtbar"}'), 'FEHLER feld_unbekannt', 'fremde Felder abgewiesen');
select is(test.neu('user_a', '{"barrierefrei":true,"bausteine":{"anlagen":["treppe"]}}'), 'FEHLER treppe_barrierefrei', 'barrierefrei ueber Treppe');
select matches(test.neu('user_a', '{"barrierefrei":true,"titel":"Mit Aufzug","bausteine":{"anlagen":["treppe","aufzug"]}}'), '^[0-9a-f-]{36}$', 'mit Aufzug erlaubt');
select is(test.neu('user_a', '{"barrierefrei":true,"bausteine":{"anlagen":["rolltreppe"]}}'), 'FEHLER treppe_barrierefrei', 'barrierefrei ueber Rolltreppe');
select matches(test.neu('user_a', '{"barrierefrei":true,"titel":"Rampe daneben","bausteine":{"anlagen":["rolltreppe","rampe"]}}'), '^[0-9a-f-]{36}$', 'Rolltreppe mit Rampe erlaubt');
select is(test.neu('user_a', '{"gleis_ab":"14"}'), 'FEHLER gleiches_gleis', 'gleiches Gleis');
select matches(test.neu('user_a', '{"gleis_ab":"14","bausteine":{"abschnitt":"C"}}'), '^[0-9a-f-]{36}$', 'gleiches Gleis mit Abschnitt');
select is(test.neu('user_a', '{"gehzeit_sek":20}'), 'FEHLER rueckfrage_gehzeit', 'Rueckfrage kurze Zeit');
select matches(test.neu('user_a', '{"gehzeit_sek":20,"titel":"Zeit bestaetigt"}', true), '^[0-9a-f-]{36}$', 'bestaetigt geht');
select is(test.neu('user_a', '{"gueltig_bis":"2029-06-01"}'), 'FEHLER rueckfrage_gueltigkeit', 'Rueckfrage lange Gueltigkeit');
select is(test.neu('user_a', '{"bausteine":{"zauberei":"ja"}}'), 'FEHLER baustein_ungueltig', 'unbekannter Baustein');
select is(test.neu('user_a', '{"bausteine":{"anlagen":["leiter"]}}'), 'FEHLER baustein_ungueltig', 'unbekannter Wert');
select is(test.neu('user_a', '{"schlagworte":["aa","bb","cc","dd","ee","ff"]}'), 'FEHLER schlagworte_zu_viele', 'hoechstens 5 Schlagworte');
select is(test.neu('user_a', '{"schlagworte":["zwei Worte"]}'), 'FEHLER schlagwort_ungueltig', 'Leerzeichen im Schlagwort');
select is(test.neu('user_a', '{"schlagworte":["testschimpf"]}'), 'FEHLER wortfilter', 'Wortfilter im Schlagwort');
delete from intern.beitrag; delete from intern.tageszaehler;

-- Lesen
select ok(test.neu('user_a', '{"titel":"Beitrag A","schlagworte":["#Bäcker","bäcker","Tunnel"],"bausteine":{"linie":"re 3"},"gehzeit_sek":300}') is not null, 'A');
select test.weiter('1 minute');
select ok(test.neu('user_b', '{"titel":"Beitrag B","barrierefrei":true,"gehzeit_sek":400}') is not null, 'B');
select is(test.liste(), 'Beitrag B,Beitrag A', 'Gast liest, neuester zuerst');
select is((select schlagworte from intern.beitrag where titel = 'Beitrag A'), '{Bäcker,Tunnel}', 'Schlagworte bereinigt und ohne Doppelte');
select is(test.als(null, $$select count(*) from jsonb_array_elements(beitraege_lesen('8011160')) e where e::text ~ '"user_|autor|"rang|like|"status'$$), '0', 'keine Kennung, keine Like-Zahl');
select is(test.als(null, $$select beitraege_lesen('8011160', '6', '14')::text$$), '[]', 'keine Gegenrichtung');
select is(test.liste(null, ', p_linie => ''RE 3'''), 'Beitrag A,Beitrag B', 'passende Linie vorn');
select is(test.liste(null, ', p_schlagwort => ''BÄCKER'''), 'Beitrag A', 'Schlagwortfilter');
select is(test.als(null, $$select (schlagworte_vorschlagen('8011160'))[1:2]::text$$), '{Bäcker,Tunnel}', 'Vorschlaege: erst die des Bahnhofs');
select is(test.als(null, $$select gehzeit_gestoppt('8011160', '14', '6')::text$$), null, 'Gehzeit erst ab 3 Personen');
select test.weiter('1 minute');
select ok(test.neu('user_c', '{"titel":"Beitrag C","gehzeit_sek":330,"gueltig_bis":"2027-01-20"}') is not null, 'C');
select is(test.als(null, $$select gehzeit_gestoppt('8011160', '14', '6')::text$$), '{"anzahl": 3, "median_sek": 330}', 'Median');

-- Likes und Vermerke
create function test.re(p_konto text, p_titel text, p_art text) returns text language sql as $$
  select test.als(p_konto, format('select reagieren(%L, %L, %L)', 'beitrag', (select id from intern.beitrag where titel = p_titel), p_art)) $$;
create function test.vermerk(p_titel text) returns text language sql stable as $$
  select (intern.beitrag_stand(b, intern.jetzt())).vermerk from intern.beitrag b where titel = p_titel $$;
select is(test.re('user_a', 'Beitrag A', 'hilfreich'), 'FEHLER eigener_inhalt', 'kein eigenes Like');
select is(test.re('user_d', 'Beitrag A', 'hilfreich'), '', 'Like');
select is(test.liste(), 'Beitrag A,Beitrag C,Beitrag B', 'Like bringt nach vorn');
select test.weiter('1 hour'); select test.re('user_b', 'Beitrag A', 'veraltet');
select is(test.vermerk('Beitrag A'), 'einmal_veraltet', '1x Veraltet: nur Vermerk');
select test.re('user_c', 'Beitrag A', 'veraltet');
select is(test.liste(), 'Beitrag C,Beitrag B,Beitrag A', '2x Veraltet: ans Ende');
select test.weiter('1 hour');
select is(test.als('user_a', format('select beitrag_aendern(%L, %s)', (select id from intern.beitrag where titel = 'Beitrag A'), test.daten('{"titel":"Beitrag A","beschreibung":"Neu geprüft"}'))), '', 'Aendern');
select is(test.vermerk('Beitrag A'), null, 'Aenderung setzt Veraltet zurueck');
select test.re(k, 'Beitrag A', 'falsch') from unnest(array['user_b', 'user_c']) k; select test.weiter('1 hour');
select test.als('user_a', format('select beitrag_aendern(%L, %s)', (select id from intern.beitrag where titel = 'Beitrag A'), test.daten('{"titel":"Beitrag A","beschreibung":"Komma,"}')));
select is(test.vermerk('Beitrag A'), 'falsch', 'Falsch bleibt trotz Aenderung');
select is(test.als('user_b', format('select beitrag_aendern(%L, %s)', (select id from intern.beitrag where titel = 'Beitrag A'), test.daten())), 'FEHLER nicht_gefunden', 'fremden Beitrag nicht aendern');
select is(test.als('user_a', format('select beitrag_aendern(%L, %s)', (select id from intern.beitrag where titel = 'Beitrag A'), test.daten('{"gleis_ab":"7"}'))), 'FEHLER gleise_fest', 'Gleise fest');
select is(test.als('user_b', format('select beitrag_loeschen(%L)', (select id from intern.beitrag where titel = 'Beitrag A'))), 'FEHLER nicht_gefunden', 'fremden Beitrag nicht loeschen');

-- Blockieren, Ablauf, Loeschen, Alter
select test.als('user_e', $$select blockieren('Nutzer user_b', true)$$);
select is(test.liste('user_e'), 'Beitrag C,Beitrag A', 'Blockierte ausgeblendet');
select test.weiter('11 days');
select is(test.liste(), 'Beitrag B,Beitrag A', 'befristeter Beitrag abgelaufen');
select is(test.als('user_a', format('select beitrag_loeschen(%L)', (select id from intern.beitrag where titel = 'Beitrag A'))), '', 'eigenen loeschen');
select is((select titel || coalesce(beschreibung, '') || bausteine::text from intern.beitrag where status = 'geloescht'), '{}', 'Inhalt entfernt');
select test.weiter('12 months');
select is(test.vermerk('Beitrag B'), 'lange_nicht_bestaetigt', '12 Monate ohne Like');
select is(test.als('user_b', $$select jsonb_array_length(meine_beitraege())$$), '1', 'eigene Beitraege');
select * from finish();
rollback;
