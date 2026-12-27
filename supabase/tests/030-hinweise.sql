-- Faelle aus Konzept 07, Abschnitt 8 (Nummern in Klammern).
begin;
set local search_path = public, extensions;
select plan(52);
select test.um('2027-01-10 12:00+01');
update intern.einstellwert set wert = '1000' where schluessel like 'grenze_%'; -- Grenzen prueft 010
select test.konto(k) from unnest(array['autor', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6']) k;
select test.konto('jung', '1 day'); select test.konto('jungautor', '1 day');
create function test.beitrag(p_konto text) returns uuid language sql as $$
  select test.als(p_konto, $q$select beitrag_anlegen('{"eva":"8011160","gleis_an":"14","gleis_ab":"6","barrierefrei":false,"titel":"Ein Beitrag"}')$q$)::uuid $$;
create function test.anlage(p_ref text default null, p_lat float8 default 52.525) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('art', 'aufzug', 'osm_ref', p_ref, 'lat', p_lat, 'lon', 13.369, 'level', 2, 'label', 'Aufzug zu Gleis 6')) $$;
create function test.gib(p_konto text, p_beitrag uuid, p_anlage jsonb default null, p_art text default 'aufzug', p_bis date default null) returns text language sql as $$
  select test.als(p_konto, format('select hinweis_geben(%L, %L, %L, null, null, %L)', p_beitrag, p_art, p_anlage, p_bis)) $$;
-- Neuer Hinweis ohne Anlage; die Kennung merkt sich die Sitzung.
create function test.neu(p_konto text default 'autor', p_art text default 'aufzug', p_bis date default null) returns void language sql as $$
  select set_config('test.h', test.gib(p_konto, test.beitrag(p_konto), null, p_art, p_bis)::jsonb->>'id', true) $$;
create function test.s(p_konto text, p_art text) returns text language plpgsql as $$
declare r text; begin
  perform test.weiter('1 minute');
  r := test.als(p_konto, format('select reagieren(%L, %L, %L)', 'hinweis', current_setting('test.h'), p_art));
  return r; end $$;
create function test.z() returns text language sql as $$
  select s.zustand || case when s.wirkt then ' +' else ' -' end from intern.hinweis h, lateral intern.hinweis_stand(h, intern.jetzt()) s where h.id = current_setting('test.h')::uuid $$;

select test.neu(); select is(test.z(), 'neu -', '(1) neu');
select test.s('k1', 'aktuell'); select is(test.z(), 'bestaetigt +', '(1) ein zaehlendes Aktuell bestaetigt');
select test.neu(); select test.s('jung', 'aktuell'); select is(test.z(), 'neu -', '(1) Konto unter 3 Tagen zaehlt nicht');
select test.weiter('2 days'); select is(test.z(), 'bestaetigt +', '(1) am dritten Tag bestaetigt');

select test.um('2027-01-10 13:00+01');
select test.neu('jungautor'); select test.s('k1', 'aktuell'); select is(test.z(), 'neu -', '(2) junger Autor: eins reicht nicht');
select test.s('k2', 'aktuell'); select is(test.z(), 'bestaetigt +', '(2) zwei reichen');

select test.neu(); select test.s('k1', 'aktuell'); select test.s('k1', 'veraltet');
select is(test.z(), 'moeglicherweise_behoben +', '(3) Wechsel auf Veraltet: Wirkung bleibt');
select test.neu(); select test.s('k1', 'veraltet'); select is(test.z(), 'moeglicherweise_behoben -', '(4) ein Veraltet beendet nichts');
select test.s('k2', 'veraltet'); select is(test.z(), 'beendet -', '(4) zwei Veraltet beenden');
select is(test.s('k3', 'aktuell'), 'FEHLER hinweis_beendet', '(4) beendet ist endgueltig');
select test.neu(); select test.s('k1', 'veraltet'); select test.s('k2', 'aktuell'); select test.s('k3', 'veraltet');
select is(test.z(), 'moeglicherweise_behoben +', '(4) Aktuell dazwischen setzt zurueck');

select test.neu(); select test.s('k1', 'aktuell'); select test.s('k2', 'falsch'); select is(test.z(), 'bestaetigt +', '(5) ein Falsch aendert nichts');
select test.s('k3', 'falsch'); select is(test.z(), 'umstritten -', '(5) 2 : 2 umstritten');
select test.s('k4', 'aktuell'); select is(test.z(), 'bestaetigt +', '(5) 3 : 2 bestaetigt');
select test.s('k5', 'falsch'); select is(test.z(), 'umstritten -', '(5) 3 : 3 umstritten');
select test.s('jung', 'aktuell'); select is(test.z(), 'umstritten -', '(5a) junges Konto aendert nichts');
select test.s('k5', null); select is(test.z(), 'bestaetigt +', '(5a) Falsch zurueckgenommen');
select test.s('k5', 'falsch'); select is(test.z(), 'umstritten -', '(5a) wieder umstritten');
select test.weiter('2 days'); select is(test.z(), 'bestaetigt +', '(5a) junges Konto zaehlt ab dem dritten Tag');

select test.um('2027-01-10 15:00+01');
select test.neu(); select test.s(k, 'aktuell') from unnest(array['k1', 'k2', 'k3', 'k4']) k; select test.s('k5', 'falsch'); select test.s('k6', 'falsch');
select is(test.z(), 'bestaetigt +', '(5b) 5 : 2 bleibt bestaetigt');
select test.neu(); select test.s('k1', 'falsch'); select test.s('k2', 'falsch'); select is(test.z(), 'umstritten -', '(5d) umstritten');
select test.weiter('14 days'); select is(test.z(), 'archiviert -', '(5d) nach 14 Tagen archiviert');

select test.um('2027-01-10 16:00+01');
select test.neu(); select test.s('k1', 'veraltet'); select test.s('k2', 'falsch'); select is(test.z(), 'moeglicherweise_behoben -', '(6) 1 Veraltet + 1 Falsch');

select test.neu(); select test.s('k1', 'aktuell'); select test.weiter('7 days'); select is(test.z(), 'lange_nicht_bestaetigt -', '(7) nach 7 Tagen');
select test.s('k2', 'aktuell'); select is(test.z(), 'bestaetigt +', '(7) Aktuell holt zurueck');
select test.weiter('14 days'); select is(test.z(), 'archiviert -', '(7) archiviert');
select is(test.s('k3', 'aktuell'), 'FEHLER hinweis_beendet', '(7) archiviert ist endgueltig');

select test.um('2027-01-10 17:00+01');
select is(test.gib('autor', test.beitrag('autor'), null, 'baustelle'), 'FEHLER angabe_fehlt', '(8) Baustelle braucht ein Ende');
select is(test.gib('autor', test.beitrag('autor'), null, 'baustelle', '2027-02-10'), 'FEHLER angabe_ungueltig', '(8) hoechstens 30 Tage');
select test.neu('autor', 'baustelle', '2027-01-25'); select test.weiter('10 days'); select is(test.z(), 'neu -', '(8) nach 10 Tagen unveraendert');
select test.um('2027-01-25 23:00+01'); select is(test.z(), 'neu -', '(8) am letzten Tag noch da');
select test.um('2027-01-26 00:30+01'); select is(test.z(), 'beendet -', '(8) danach beendet');

-- (9) Doppelte
select test.um('2027-01-10 18:00+01'); delete from intern.beitrag; delete from intern.reaktion; delete from intern.tageszaehler;
select is(test.gib('autor', test.beitrag('autor'), test.anlage('n1'))::jsonb->>'neu', 'true', '(9) erster');
select is(test.gib('k1', test.beitrag('k1'), test.anlage('n1'))::jsonb->>'neu', 'false', '(9) derselbe Aufzug: kein neuer');
select is((select count(*)::int from intern.hinweis), 1, '(9) ein Eintrag');
select is((select (intern.hinweis_stand(h, intern.jetzt())).zustand from intern.hinweis h), 'bestaetigt', '(9) wird zum Aktuell');
select is(test.gib('autor', test.beitrag('autor'), test.anlage('n1'))::jsonb->>'neu', 'false', '(9) eigener doppelt: nichts');
select is(test.gib('k2', test.beitrag('k2'), test.anlage(null, 52.52505))::jsonb->>'neu', 'false', '(9) ohne Kennung: Lage bis 15 m');
select is(test.gib('k2', test.beitrag('k2'), test.anlage(null, 52.5253))::jsonb->>'neu', 'true', '(9) 33 m entfernt: neuer');
select is(test.gib('k3', test.beitrag('k3'), test.anlage('n2'))::jsonb->>'neu', 'true', '(9) andere Kennung: neuer');
select is(test.gib('k3', test.beitrag('k3'), test.anlage('n1') || '{"art":"treppe"}'), 'FEHLER angabe_ungueltig', 'Anlage passt nicht');

-- (10) Beitrag gesperrt, (11) Konto gesperrt
select test.um('2027-01-10 19:00+01'); select test.neu(); select test.s('k1', 'aktuell');
update intern.beitrag set status = 'gesperrt' where id = (select beitrag_id from intern.hinweis where id = current_setting('test.h')::uuid);
select is(test.z(), 'beendet -', '(10) Beitrag gesperrt');
select is(test.als(null, format($$select count(*) from jsonb_array_elements(hinweise_lesen('8011160')) e where e->>'id' = %L$$, current_setting('test.h'))), '0', '(10) nicht mehr lesbar');
select test.neu(); select test.s('k1', 'falsch'); select test.s('k2', 'falsch'); update intern.profil set gesperrt_bis = 'infinity' where id = 'k2';
select is(test.z(), 'neu -', '(11) Stimme des gesperrten Kontos zaehlt nicht');
select is(test.s('k2', 'falsch'), 'FEHLER konto_gesperrt', '(11) gesperrt reagiert nicht');

-- Uebriges
select is(test.s('autor', 'aktuell'), 'FEHLER eigener_inhalt', 'kein eigenes Aktuell');
select is(test.s('k3', 'hilfreich'), 'FEHLER angabe_ungueltig', 'falsche Art');
select test.neu(); select test.s('k1', 'aktuell'); select test.weiter('1 hour'); select test.s('k1', 'aktuell');
select is((select geaendert_am = erstellt_am from intern.reaktion where ziel_id = current_setting('test.h')::uuid), true, 'Aktuell unter 24 h nicht erneuert');
select test.weiter('24 hours'); select test.s('k1', 'aktuell');
select is((select geaendert_am > erstellt_am from intern.reaktion where ziel_id = current_setting('test.h')::uuid), true, 'nach 24 h erneuert');
select is(test.als('k1', format('select hinweis_erledigt(%L)', current_setting('test.h'))), 'FEHLER nicht_gefunden', 'fremden nicht beenden');
select is(test.als('autor', format('select hinweis_erledigt(%L)', current_setting('test.h'))), '', 'eigenen beenden');
select is(test.z(), 'beendet -', 'erledigt');
select * from finish();
rollback;
