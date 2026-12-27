begin;
set local search_path = public, extensions;
select plan(37);
select test.um('2027-01-10 12:00+01');
insert into intern.wortliste (wort, art) values ('testschimpf', 'teil'), ('doof', 'wort');

-- Profil
select is(test.als(null, $$select profil_anlegen('Querbahnsteig 17', true)$$), 'FEHLER 42501', 'Gast darf kein Profil anlegen');
select is(test.als('user_a', $$select profil_anlegen('Querbahnsteig 17', false)$$), 'FEHLER regeln_fehlen', 'Regeln sind Pflicht');
select is(test.als('user_a', $$select profil_anlegen('Querbahnsteig 17', true)->>'benutzername'$$), 'Querbahnsteig 17', 'Profil angelegt');
select is(test.als('user_a', $$select profil_anlegen('Anders', true)$$), 'FEHLER profil_vorhanden', 'nur ein Profil je Konto');
select is(test.als('user_b', $$select profil_anlegen('quer-bahnsteig  17', true)$$), 'FEHLER name_vergeben', 'aehnliche Schreibweise gilt als vergeben');
select is(test.als('user_b', $$select profil_anlegen('ab', true)$$), 'FEHLER name_ungueltig', 'zu kurz');
select is(test.als('user_b', $$select profil_anlegen(repeat('a', 25), true)$$), 'FEHLER name_ungueltig', 'zu lang');
select is(test.als('user_b', $$select profil_anlegen('<b>Max</b>', true)$$), 'FEHLER name_ungueltig', 'Sonderzeichen');
select is(test.als('user_b', $$select profil_anlegen('Umstieg Team', true)$$), 'FEHLER name_reserviert', 'reservierter Name');
select is(test.als('user_b', $$select profil_anlegen('T3stsch1mpf', true)$$), 'FEHLER wortfilter', 'Wortfilter im Namen');
select is(test.als('user_b', $$select profil_anlegen('Jörg Weiß-Übel', true)->>'benutzername'$$), 'Jörg Weiß-Übel', 'Umlaute erlaubt');
select is(test.als('user_b', $$select benutzername_aendern('Querbahnsteig 17')$$), 'FEHLER name_vergeben', 'Aendern prueft Vergabe');
select is(test.als('user_b', $$select benutzername_aendern('Jörg')->>'benutzername'$$), 'Jörg', 'Aendern geht');
select is(test.als('user_a', $$select (mein_profil() ? 'id')::text$$), 'false', 'Kennung bleibt innen');
select is(test.als('user_neu', $$select mein_profil()::text$$), null, 'ohne Profil leer');

-- Wortfilter
select ok(intern.wort_gesperrt('Das ist TESTSCHIMPF hier'), 'Grossschreibung');
select ok(intern.wort_gesperrt('t3st5ch1mpf'), 'Ersatzzeichen');
select ok(intern.wort_gesperrt('t e s t s c h i m p f'), 'gesperrt geschrieben');
select ok(intern.wort_gesperrt('teeestschimpfff'), 'gedehnt');
select ok(intern.wort_gesperrt('du bist d-o-o-f'), 'ganzes Wort mit Strichen');
select ok(intern.wort_gesperrt('du bist doof!'), 'ganzes Wort');
select ok(not intern.wort_gesperrt('Bahnhof Doofenshmirtz'), 'Wortart „wort“ trifft nur ganze Woerter');
select ok(not intern.wort_gesperrt('Von Gleis 14 nach Gleis 6, dann links die Treppe hoch.'), 'normaler Text');
select ok(not intern.wort_gesperrt(null), 'leer');

-- Zentrale Schreibpruefung
select is(test.als('user_neu', $$select favorit_setzen('8011160', true)$$), 'FEHLER profil_fehlt', 'ohne Profil kein Schreiben');
select is(test.als('user_a', $$select favorit_setzen('8011160', true)$$), '', 'Favorit gesetzt');
select is(test.als('user_a', $$select meine_favoriten()::text$$), '{8011160}', 'eigene Favoriten');
select is(test.als('user_b', $$select meine_favoriten()::text$$), '{}', 'fremde Favoriten unsichtbar');
update intern.profil set gesperrt_bis = intern.jetzt() + interval '7 days' where id = 'user_a';
select throws_ok($$select set_config('request.jwt.claims', '{"sub":"user_a","role":"authenticated"}', true), intern.pruefe_schreiben('beitrag')$$, 'konto_gesperrt', 'gesperrt: kein Schreiben');
select test.weiter('8 days');
select lives_ok($$select set_config('request.jwt.claims', '{"sub":"user_a","role":"authenticated"}', true), intern.pruefe_schreiben('beitrag')$$, 'Sperre laeuft ab');
update intern.einstellwert set wert = 'false' where schluessel = 'community_aktiv';
select throws_ok($$select intern.pruefe_schreiben('beitrag')$$, 'abgeschaltet', 'Notschalter');
update intern.einstellwert set wert = 'true' where schluessel = 'community_aktiv';

-- Tagesgrenzen: ein Beitrag heute schon gezaehlt
select lives_ok($$select intern.pruefe_schreiben('beitrag') from generate_series(1, 9)$$, 'bis zur Grenze');
select throws_ok($$select intern.pruefe_schreiben('beitrag')$$, 'tagesgrenze', 'elfter Beitrag');
select test.weiter('1 day');
select lives_ok($$select intern.pruefe_schreiben('beitrag')$$, 'naechster Tag');
select test.konto('user_frisch', '1 hour');
select set_config('request.jwt.claims', '{"sub":"user_frisch","role":"authenticated"}', true);
select lives_ok($$select intern.pruefe_schreiben('beitrag') from generate_series(1, 5)$$, 'neues Konto: halbe Grenze');
select throws_ok($$select intern.pruefe_schreiben('beitrag')$$, 'tagesgrenze', 'neues Konto: sechster Beitrag');
select is(test.als(null, $$select community_schalter()->>'community_aktiv'$$), 'true', 'Schalter fuer alle lesbar');
select * from finish();
rollback;
