-- Erfundene Beispieldaten, NUR fuer umstieg-test. Wiederholbar: raeumt die
-- eigenen Zeilen vorher weg. Laeuft nicht von selbst (kein seed.sql, sonst
-- stuenden sie auch in den Tests).
begin;
delete from intern.beitrag where autor_id like 'beispiel_%';
delete from intern.profil where id like 'beispiel_%';
insert into intern.profil (id, benutzername, erstellt_am, regeln_akzeptiert_am)
  select 'beispiel_' || n, 'Beispiel ' || w, now() - interval '30 days', now() - interval '30 days'
  from unnest(array['Anna', 'Berta', 'Cem', 'Dora']) with ordinality t(w, n);
create function pg_temp.als(n int) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub', 'beispiel_' || n, 'role', 'authenticated')::text, true) $$;
do $$
declare a uuid; b uuid; c uuid; h uuid;
begin
  perform pg_temp.als(1);
  a := public.beitrag_anlegen('{"eva":"8011160","gleis_an":"14","gleis_ab":"6","barrierefrei":true,"titel":"Beispiel: Mit dem Aufzug direkt nach unten","beschreibung":"Erfundener Beitrag zum Testen. Hinten aussteigen, dann sind es nur ein paar Schritte bis zum Aufzug.","bausteine":{"einstieg":"hinten","anlagen":["aufzug"],"geeignet":["rollstuhl","kinderwagen","koffer"]},"schlagworte":["Aufzug","Barrierefreiheit"],"gehzeit_sek":300,"tempo":"normal"}');
  c := public.beitrag_anlegen('{"eva":"8000207","gleis_an":"4","gleis_ab":"7","barrierefrei":false,"titel":"Beispiel: Durch die hintere Unterführung","beschreibung":"Erfundener Beitrag zum Testen.","bausteine":{"fuehrt_ueber":["unterfuehrung"],"anlagen":["treppe"],"richtung":"links"},"schlagworte":["Tunnel"],"gehzeit_sek":180,"tempo":"zuegig"}');
  perform pg_temp.als(2);
  b := public.beitrag_anlegen('{"eva":"8011160","gleis_an":"14","gleis_ab":"6","barrierefrei":false,"titel":"Beispiel: Rolltreppe in der Mitte nehmen","beschreibung":"Erfundener Beitrag zum Testen. Morgens ist es dort voll.","bausteine":{"einstieg":"mitte","anlagen":["rolltreppe"],"linie":"ICE"},"schlagworte":["Rolltreppe","Bäcker"],"gehzeit_sek":240}');
  perform public.reagieren('beitrag', a, 'hilfreich');
  perform pg_temp.als(3);
  perform public.reagieren('beitrag', a, 'hilfreich');
  perform public.reagieren('beitrag', b, 'veraltet');
  h := (public.hinweis_geben(b, 'rolltreppe', '{"art":"rolltreppe","lat":52.5248,"lon":13.3690,"level":2,"label":"Rolltreppe an Gleis 14"}', 'Beispiel: steht seit heute früh')->>'id')::uuid;
  perform public.hinweis_geben(c, 'baustelle', null, 'Beispiel: Bauzaun in der Unterführung', null, (now() + interval '20 days')::date);
  perform pg_temp.als(4);
  perform public.reagieren('hinweis', h, 'aktuell');
end $$;
commit;
