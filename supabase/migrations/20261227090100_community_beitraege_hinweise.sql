-- Community (D1), Teil 2: Beitraege, Hinweise, Reaktionen und das Lesen.
-- Regeln: Konzept V2.0.0, 04 (3, 6) und 07.

create table intern.beitrag (
  id uuid primary key default gen_random_uuid(),
  eva text not null check (eva ~ '^[0-9]{7}$'),
  gleis_an text not null check (gleis_an ~ '^[0-9A-Za-z][0-9A-Za-z /-]{0,9}$'),
  gleis_ab text not null check (gleis_ab ~ '^[0-9A-Za-z][0-9A-Za-z /-]{0,9}$'),
  barrierefrei boolean not null,
  titel text not null check (length(titel) <= 80),
  beschreibung text check (length(beschreibung) <= 2000),
  bausteine jsonb not null default '{}',
  schlagworte text[] not null default '{}' check (cardinality(schlagworte) <= 5),
  gehzeit_sek int check (gehzeit_sek between 1 and 7200),
  tempo text check (tempo in ('zuegig', 'normal', 'gemuetlich')),
  gueltig_von date, gueltig_bis date,
  autor_id text references intern.profil on delete set null,       -- leer: Konto geloescht, Beitrag anonym
  status text not null default 'sichtbar' check (status in ('sichtbar', 'gemeldet', 'ausgeblendet', 'gesperrt', 'geloescht')),
  sperre_ab timestamptz,
  erstellt_am timestamptz not null, geaendert_am timestamptz,
  inhalt_geaendert_am timestamptz, entschieden_am timestamptz, zuletzt_gemocht_am timestamptz,
  check (gueltig_bis >= gueltig_von)
);
create index beitrag_gleise on intern.beitrag (eva, gleis_an, gleis_ab);
create index beitrag_autor on intern.beitrag (autor_id);
create index beitrag_frist on intern.beitrag (sperre_ab) where status = 'gemeldet';

create table intern.hinweis (
  id uuid primary key default gen_random_uuid(),
  beitrag_id uuid not null references intern.beitrag on delete cascade,
  eva text not null,
  kategorie text not null check (kategorie in ('baustelle', 'aufzug', 'rolltreppe', 'treppe', 'zugang', 'gleis', 'umleitung')),
  anlage jsonb,
  text text check (length(text) <= 280),
  gueltig_von date not null, gueltig_bis date,
  autor_id text references intern.profil on delete set null,
  erstellt_am timestamptz not null,
  letzte_bestaetigung_am timestamptz not null,                    -- letztes zaehlendes „Aktuell“
  bestaetigt_am timestamptz, entschieden_am timestamptz,
  beendet_am timestamptz,
  beendet_grund text check (beendet_grund in ('enddatum', 'erledigt', 'moderation', 'veraltet', 'archiviert')),
  check (gueltig_bis >= gueltig_von), check ((beendet_am is null) = (beendet_grund is null)),
  check (kategorie <> 'baustelle' or gueltig_bis is not null)
);
create index hinweis_offen on intern.hinweis (eva) where beendet_am is null;
create index hinweis_beitrag on intern.hinweis (beitrag_id);

create table intern.reaktion (
  ziel text not null check (ziel in ('beitrag', 'hinweis')),
  ziel_id uuid not null,
  profil_id text not null references intern.profil on delete cascade,
  art text not null check (art in ('hilfreich', 'aktuell', 'veraltet', 'falsch')),
  erstellt_am timestamptz not null, geaendert_am timestamptz not null,
  primary key (ziel, ziel_id, profil_id),
  check ((ziel = 'beitrag' and art <> 'aktuell') or (ziel = 'hinweis' and art <> 'hilfreich'))
);
create index reaktion_konto on intern.reaktion (profil_id);

-- Nachricht an die eintragende Person, mit Platz fuer den Widerspruch (04, 7.2).
create table intern.mitteilung (
  id uuid primary key default gen_random_uuid(),
  profil_id text not null references intern.profil on delete cascade,
  art text not null check (art in ('beitrag_veraltet', 'beitrag_gemeldet', 'beitrag_ausgeblendet', 'beitrag_gesperrt', 'beitrag_wiederhergestellt', 'konto_gesperrt')),
  beitrag_id uuid references intern.beitrag on delete set null,
  grund text, text text check (length(text) <= 1000),
  erstellt_am timestamptz not null, gelesen_am timestamptz,
  widerspruch_text text check (length(widerspruch_text) <= 1000), widerspruch_am timestamptz, widerspruch_erledigt_am timestamptz
);
create index mitteilung_konto on intern.mitteilung (profil_id, erstellt_am desc);
create function intern.mitteilen(p_konto text, p_art text, p_beitrag uuid, p_grund text default null, p_text text default null) returns void language sql set search_path = '' as $$
  insert into intern.mitteilung (profil_id, art, beitrag_id, grund, text, erstellt_am) select p_konto, p_art, p_beitrag, p_grund, p_text, intern.jetzt() where p_konto is not null
$$;

create table intern.schlagwort_vorschlag (wort text primary key, reihenfolge int not null);
insert into intern.schlagwort_vorschlag select w, n from unnest(array['Aufzug', 'Rolltreppe', 'Treppe', 'Tunnel', 'WC', 'Rampe',
  'Überführung', 'Bahnsteig', 'Zugang/Ausgang', 'Baustelle', 'Fahrkarten', 'Information', 'Barrierefreiheit']) with ordinality as t(w, n);

create function intern.heute() returns date language sql stable set search_path = '' as
$$ select (intern.jetzt() at time zone 'Europe/Berlin')::date $$;

-- ---------------------------------------------------------------- Pruefen
-- Liefert die bereinigten Bausteine; unbekannte Schluessel oder Werte: Fehler.
create function intern.pruefe_bausteine(b jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare k text; v jsonb; w text; erlaubt text[]; r jsonb := '{}';
begin
  if b is null or b = 'null' then return '{}'; end if;
  if jsonb_typeof(b) <> 'object' then perform intern.fehler('baustein_ungueltig', 'Unbekannte Angabe.', 'bausteine'); end if;
  for k, v in select * from jsonb_each(b) loop
    erlaubt := case k
      when 'einstieg' then array['vorne', 'mitte', 'hinten']
      when 'abschnitt' then array['A', 'B', 'C', 'D', 'E', 'F', 'G']
      when 'richtung' then array['links', 'rechts', 'geradeaus']
      when 'fuehrt_ueber' then array['unterfuehrung', 'ueberfuehrung', 'querbahnsteig', 'bahnhofshalle', 'aussen_herum']
      when 'anlagen' then array['treppe', 'rolltreppe', 'aufzug', 'rampe']
      when 'geeignet' then array['koffer', 'kinderwagen', 'rollstuhl', 'rollator', 'fahrrad'] end;
    if k = 'linie' and jsonb_typeof(v) = 'string' then
      w := upper(regexp_replace(intern.pruefe_text(v #>> '{}', 'linie', 1, 12), '\s+', ' ', 'g'));
      if w !~ '^[0-9A-ZÄÖÜ][0-9A-ZÄÖÜ ]*$' then perform intern.fehler('baustein_ungueltig', 'Die Linie enthält unerlaubte Zeichen.', 'linie'); end if;
      r := r || jsonb_build_object(k, w);
    elsif k in ('einstieg', 'abschnitt', 'richtung') and jsonb_typeof(v) = 'string' and v #>> '{}' = any (erlaubt) then
      r := r || jsonb_build_object(k, v);
    elsif k in ('fuehrt_ueber', 'anlagen', 'geeignet') and jsonb_typeof(v) = 'array'
      and not exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string' or e #>> '{}' <> all (erlaubt)) then
      if jsonb_array_length(v) > 0 then
        r := r || jsonb_build_object(k, (select jsonb_agg(distinct e) from jsonb_array_elements(v) e));
      end if;
    else
      perform intern.fehler('baustein_ungueltig', 'Unbekannte Angabe.', k);
    end if;
  end loop;
  return r;
end $$;

create function intern.pruefe_schlagworte(p jsonb) returns text[] language plpgsql stable set search_path = '' as $$
declare e text; r text[] := '{}';
begin
  if p is null or p = 'null' then return r; end if;
  if jsonb_typeof(p) <> 'array' then perform intern.fehler('schlagwort_ungueltig', 'Unbekannte Angabe.', 'schlagworte'); end if;
  for e in select * from jsonb_array_elements_text(p) loop
    e := ltrim(btrim(e), '#');
    if e is null or e !~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ/-]{2,24}$' then
      perform intern.fehler('schlagwort_ungueltig', '2 bis 24 Zeichen: Buchstaben, Ziffern, Bindestrich, Schrägstrich.', 'schlagworte'); end if;
    if intern.wort_gesperrt(e) then perform intern.fehler('wortfilter', 'Dieses Schlagwort ist nicht erlaubt.', 'schlagworte'); end if;
    if not exists (select 1 from unnest(r) x where lower(x) = lower(e)) then r := r || e; end if;
  end loop;
  if cardinality(r) > 5 then perform intern.fehler('schlagworte_zu_viele', 'Höchstens 5 Schlagworte.', 'schlagworte'); end if;
  return r;
end $$;

-- Feste Angaben und Konsistenzregeln (04, 3.6). p_bestaetigt beantwortet die
-- Rueckfragen „Stimmt die Zeit?“ und „So lange gültig?“.
create function intern.pruefe_beitrag(d jsonb, p_bestaetigt boolean) returns intern.beitrag language plpgsql stable set search_path = '' as $$
declare b intern.beitrag; k text;
begin
  select key into k from jsonb_object_keys(d) key where key not in ('eva', 'gleis_an', 'gleis_ab', 'barrierefrei', 'titel', 'beschreibung',
    'bausteine', 'schlagworte', 'gehzeit_sek', 'tempo', 'gueltig_von', 'gueltig_bis') limit 1;
  if k is not null then perform intern.fehler('feld_unbekannt', 'Unbekanntes Feld.', k); end if;
  begin
    b.eva := d->>'eva'; b.gleis_an := btrim(d->>'gleis_an'); b.gleis_ab := btrim(d->>'gleis_ab');
    b.gehzeit_sek := (d->>'gehzeit_sek')::int; b.tempo := d->>'tempo';
    b.gueltig_von := (d->>'gueltig_von')::date; b.gueltig_bis := (d->>'gueltig_bis')::date;
  exception when data_exception then perform intern.fehler('angabe_ungueltig', 'Eine Angabe hat die falsche Form.');
  end;
  if b.eva is null or b.eva !~ '^[0-9]{7}$' then perform intern.fehler('angabe_fehlt', 'Bitte wähle einen Bahnhof.', 'eva'); end if;
  if b.gleis_an is null or b.gleis_an !~ '^[0-9A-Za-z][0-9A-Za-z /-]{0,9}$' then perform intern.fehler('angabe_fehlt', 'Bitte wähle das Ankunftsgleis.', 'gleis_an'); end if;
  if b.gleis_ab is null or b.gleis_ab !~ '^[0-9A-Za-z][0-9A-Za-z /-]{0,9}$' then perform intern.fehler('angabe_fehlt', 'Bitte wähle das Abfahrtsgleis.', 'gleis_ab'); end if;
  if jsonb_typeof(d->'barrierefrei') is distinct from 'boolean' then perform intern.fehler('angabe_fehlt', 'Ist der Weg barrierefrei?', 'barrierefrei'); end if;
  b.barrierefrei := (d->>'barrierefrei')::boolean;
  b.titel := regexp_replace(intern.pruefe_text(d->>'titel', 'titel', 5, 80), '\s+', ' ', 'g');
  b.beschreibung := intern.pruefe_text(d->>'beschreibung', 'beschreibung', 0, 2000);
  b.bausteine := intern.pruefe_bausteine(d->'bausteine');
  b.schlagworte := intern.pruefe_schlagworte(d->'schlagworte');
  if b.tempo not in ('zuegig', 'normal', 'gemuetlich') then perform intern.fehler('angabe_ungueltig', 'Unbekanntes Tempo.', 'tempo'); end if;
  if b.gehzeit_sek not between 1 and 7200 then perform intern.fehler('angabe_ungueltig', 'Die Gehzeit ist nicht möglich.', 'gehzeit_sek'); end if;
  if b.gueltig_bis < coalesce(b.gueltig_von, intern.heute()) then perform intern.fehler('angabe_ungueltig', 'Das Ende liegt vor dem Beginn.', 'gueltig_bis'); end if;
  if b.barrierefrei and b.bausteine->'anlagen' ? 'treppe' and not (b.bausteine->'anlagen' ?| array['aufzug', 'rampe']) then
    perform intern.fehler('treppe_barrierefrei', 'Ein barrierefreier Weg kann nicht über eine Treppe führen. Wähle einen Aufzug oder eine Rampe, oder stelle „Barrierefrei“ auf Nein.', 'barrierefrei');
  end if;
  if b.gleis_an = b.gleis_ab and not (b.bausteine ?| array['einstieg', 'abschnitt']) then
    perform intern.fehler('gleiches_gleis', 'Ankunft und Abfahrt am selben Gleis: Bitte gib Einstieg oder Gleisabschnitt an.', 'gleis_ab');
  end if;
  if p_bestaetigt is not true then
    if b.gehzeit_sek not between 30 and 1800 then perform intern.fehler('rueckfrage_gehzeit', 'Stimmt die Zeit?', 'gehzeit_sek'); end if;
    if b.gueltig_bis > coalesce(b.gueltig_von, intern.heute()) + interval '2 years' then perform intern.fehler('rueckfrage_gueltigkeit', 'Gilt das wirklich so lange?', 'gueltig_bis'); end if;
  end if;
  return b;
end $$;

-- ---------------------------------------------------------------- Auswerten
create function intern.beitrag_stand(b intern.beitrag, p_jetzt timestamptz,
  out letzter_like timestamptz, out veraltet int, out falsch int, out rang numeric, out vermerk text, out gruppe int)
language plpgsql stable set search_path = '' as $$
declare lange boolean;
begin
  select greatest(b.zuletzt_gemocht_am, max(r.geaendert_am)),
    coalesce(sum(case when r.geaendert_am > p_jetzt - interval '3 months' then 1.0 when r.geaendert_am > p_jetzt - interval '12 months' then 0.5 else 0.25 end), 0)
    into letzter_like, rang from intern.reaktion r
    where r.ziel = 'beitrag' and r.ziel_id = b.id and r.art = 'hilfreich' and intern.zaehlt(r.profil_id, p_jetzt);
  select count(*) filter (where r.art = 'veraltet' and r.geaendert_am > greatest(letzter_like, b.inhalt_geaendert_am, '-infinity')),
         count(*) filter (where r.art = 'falsch' and r.geaendert_am > coalesce(b.entschieden_am, '-infinity'))
    into veraltet, falsch from intern.reaktion r
    where r.ziel = 'beitrag' and r.ziel_id = b.id and intern.zaehlt(r.profil_id, p_jetzt);
  lange := greatest(letzter_like, b.erstellt_am) + make_interval(months => intern.zahl('beitrag_ohne_like_monate')::int) <= p_jetzt;
  vermerk := case when falsch >= intern.zahl('beitrag_falsch_ab') then 'falsch'
    when veraltet >= intern.zahl('beitrag_veraltet_ab') then 'veraltet'
    when veraltet = 1 then 'einmal_veraltet' when lange then 'lange_nicht_bestaetigt' end;
  gruppe := case when vermerk in ('falsch', 'veraltet') or lange then 1 else 0 end;
end $$;

create function intern.hinweis_tage(p_kategorie text) returns int language sql stable set search_path = '' as
$$ select intern.zahl('hinweis_tage_' || p_kategorie)::int $$;

-- 07, 4.1: die erste zutreffende Zeile gilt.
create function intern.hinweis_stand(h intern.hinweis, p_jetzt timestamptz,
  out aktuell int, out veraltet int, out falsch int, out letzte timestamptz, out bestaetigt boolean, out zustand text, out wirkt boolean)
language plpgsql stable set search_path = '' as $$
declare tage int := intern.hinweis_tage(h.kategorie); heute date := (p_jetzt at time zone 'Europe/Berlin')::date; b_status text;
begin
  select count(*) filter (where r.art = 'aktuell') + case when intern.zaehlt(h.autor_id, p_jetzt) then 1 else 0 end,
         greatest(h.letzte_bestaetigung_am, max(r.geaendert_am) filter (where r.art = 'aktuell'))
    into aktuell, letzte from intern.reaktion r
    where r.ziel = 'hinweis' and r.ziel_id = h.id and intern.zaehlt(r.profil_id, p_jetzt);
  select count(*) filter (where r.art = 'veraltet' and r.geaendert_am > letzte),
         count(*) filter (where r.art = 'falsch' and r.geaendert_am > coalesce(h.entschieden_am, '-infinity'))
    into veraltet, falsch from intern.reaktion r
    where r.ziel = 'hinweis' and r.ziel_id = h.id and intern.zaehlt(r.profil_id, p_jetzt);
  select status into b_status from intern.beitrag where id = h.beitrag_id;
  bestaetigt := h.bestaetigt_am is not null or aktuell >= intern.zahl('hinweis_bestaetigt_ab');
  zustand := case
    when h.beendet_grund = 'archiviert' then 'archiviert'
    when h.beendet_am is not null or h.gueltig_bis < heute or veraltet >= intern.zahl('hinweis_veraltet_beendet_ab')
      or b_status not in ('sichtbar', 'gemeldet') then 'beendet'
    when h.kategorie <> 'baustelle' and letzte + make_interval(days => (tage * intern.zahl('hinweis_archiv_faktor'))::int) <= p_jetzt then 'archiviert'
    when falsch >= intern.zahl('hinweis_falsch_umstritten_ab') and aktuell <= falsch then 'umstritten'
    when h.kategorie <> 'baustelle' and letzte + make_interval(days => tage) <= p_jetzt then 'lange_nicht_bestaetigt'
    when veraltet = 1 then 'moeglicherweise_behoben'
    when bestaetigt then 'bestaetigt' else 'neu' end;
  wirkt := bestaetigt and zustand in ('bestaetigt', 'moeglicherweise_behoben') and h.kategorie in ('aufzug', 'rolltreppe', 'treppe', 'zugang')
    and h.gueltig_von <= heute;
end $$;

-- Haelt fest, was bestehen bleibt: erste Bestaetigung, letzter Zeitpunkt, Ende.
create function intern.hinweis_nachfuehren(p_id uuid) returns void language plpgsql set search_path = '' as $$
declare h intern.hinweis; s record; t timestamptz := intern.jetzt();
begin
  select * into h from intern.hinweis where id = p_id and beendet_am is null for update;
  if not found then return; end if;
  s := intern.hinweis_stand(h, t);
  update intern.hinweis set letzte_bestaetigung_am = s.letzte,
    bestaetigt_am = coalesce(bestaetigt_am, case when s.bestaetigt then t end) where id = p_id;
  if s.zustand = 'archiviert' then
    update intern.hinweis set beendet_am = t, beendet_grund = 'archiviert' where id = p_id;
  elsif h.gueltig_bis < intern.heute() then
    update intern.hinweis set beendet_am = t, beendet_grund = 'enddatum' where id = p_id;
  elsif s.veraltet >= intern.zahl('hinweis_veraltet_beendet_ab') then
    update intern.hinweis set beendet_am = t, beendet_grund = 'veraltet' where id = p_id;
  end if;
end $$;

-- ---------------------------------------------------------------- Beitraege schreiben
create function public.beitrag_anlegen(p_daten jsonb, p_bestaetigt boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('beitrag'); b intern.beitrag; n uuid;
begin
  b := intern.pruefe_beitrag(p_daten, p_bestaetigt);
  insert into intern.beitrag (eva, gleis_an, gleis_ab, barrierefrei, titel, beschreibung, bausteine, schlagworte, gehzeit_sek, tempo, gueltig_von, gueltig_bis, autor_id, erstellt_am)
    values (b.eva, b.gleis_an, b.gleis_ab, b.barrierefrei, b.titel, b.beschreibung, b.bausteine, b.schlagworte, b.gehzeit_sek, b.tempo, b.gueltig_von, b.gueltig_bis, k, intern.jetzt())
    returning id into n;
  return n;
end $$;

create function public.beitrag_aendern(p_id uuid, p_daten jsonb, p_bestaetigt boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('aenderung'); a intern.beitrag; b intern.beitrag; t timestamptz := intern.jetzt();
begin
  select * into a from intern.beitrag where id = p_id and autor_id = k and status in ('sichtbar', 'gemeldet') for update;
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Beitrag kannst du nicht ändern.'); end if;
  b := intern.pruefe_beitrag(p_daten, p_bestaetigt);
  if (b.eva, b.gleis_an, b.gleis_ab) <> (a.eva, a.gleis_an, a.gleis_ab) then
    perform intern.fehler('gleise_fest', 'Bahnhof und Gleise lassen sich nicht ändern. Schreib dafür einen neuen Beitrag.', 'eva'); end if;
  if (b.barrierefrei, b.titel, b.beschreibung, b.bausteine, b.schlagworte, b.gehzeit_sek, b.tempo, b.gueltig_von, b.gueltig_bis)
     is not distinct from (a.barrierefrei, a.titel, a.beschreibung, a.bausteine, a.schlagworte, a.gehzeit_sek, a.tempo, a.gueltig_von, a.gueltig_bis) then return; end if;
  update intern.beitrag set barrierefrei = b.barrierefrei, titel = b.titel, beschreibung = b.beschreibung, bausteine = b.bausteine, schlagworte = b.schlagworte,
    gehzeit_sek = b.gehzeit_sek, tempo = b.tempo, gueltig_von = b.gueltig_von, gueltig_bis = b.gueltig_bis, geaendert_am = t, inhalt_geaendert_am = t where id = p_id;
end $$;

-- Loeschen darf auch, wer gesperrt ist oder wenn die Community aus ist.
create function public.beitrag_loeschen(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update intern.beitrag set status = 'geloescht', titel = '', beschreibung = null, bausteine = '{}', schlagworte = '{}', gehzeit_sek = null, tempo = null,
    sperre_ab = null, geaendert_am = intern.jetzt() where id = p_id and autor_id = intern.konto() and status <> 'geloescht';
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Beitrag kannst du nicht löschen.'); end if;
  update intern.hinweis set text = null where beitrag_id = p_id;
end $$;

-- ---------------------------------------------------------------- Reaktionen
create function intern.stimme(p_konto text, p_ziel text, p_id uuid, p_art text) returns void language plpgsql set search_path = '' as $$
declare t timestamptz := intern.jetzt(); alt intern.reaktion;
begin
  if p_ziel = 'hinweis' then perform intern.hinweis_nachfuehren(p_id); end if;
  select * into alt from intern.reaktion where ziel = p_ziel and ziel_id = p_id and profil_id = p_konto for update;
  if p_art is null then
    -- Ein zaehlendes „Hilfreich“ bleibt als Zeitpunkt stehen.
    if p_ziel = 'beitrag' then update intern.beitrag b set zuletzt_gemocht_am = (intern.beitrag_stand(b, t)).letzter_like where id = p_id; end if;
    delete from intern.reaktion where ziel = p_ziel and ziel_id = p_id and profil_id = p_konto;
  elsif alt.art is distinct from p_art
     or (p_art = 'aktuell' and alt.geaendert_am <= t - make_interval(hours => intern.zahl('hinweis_aktuell_erneuern_std')::int)) then
    if p_ziel = 'beitrag' then update intern.beitrag b set zuletzt_gemocht_am = (intern.beitrag_stand(b, t)).letzter_like where id = p_id; end if;
    insert into intern.reaktion values (p_ziel, p_id, p_konto, p_art, t, t)
      on conflict (ziel, ziel_id, profil_id) do update set art = excluded.art, geaendert_am = t;
  end if;
  if p_ziel = 'hinweis' then perform intern.hinweis_nachfuehren(p_id); end if;
  -- Einmal Bescheid geben, bis der Beitrag geaendert wird.
  if p_ziel = 'beitrag' and p_art = 'veraltet' then
    perform intern.mitteilen(b.autor_id, 'beitrag_veraltet', b.id) from intern.beitrag b, lateral intern.beitrag_stand(b, t) s
      where b.id = p_id and s.veraltet >= intern.zahl('beitrag_veraltet_ab') and not exists (select 1 from intern.mitteilung m
        where m.beitrag_id = b.id and m.art = 'beitrag_veraltet' and m.erstellt_am > coalesce(b.inhalt_geaendert_am, '-infinity'));
  end if;
end $$;

create function public.reagieren(p_ziel text, p_id uuid, p_art text) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('reaktion'); autor text; h intern.hinweis;
begin
  if p_ziel = 'beitrag' and (p_art is null or p_art in ('hilfreich', 'veraltet', 'falsch')) then
    select coalesce(autor_id, '') into autor from intern.beitrag where id = p_id and status in ('sichtbar', 'gemeldet');
  elsif p_ziel = 'hinweis' and (p_art is null or p_art in ('aktuell', 'veraltet', 'falsch')) then
    select * into h from intern.hinweis where id = p_id;
    if found then
      if (intern.hinweis_stand(h, intern.jetzt())).zustand in ('beendet', 'archiviert') then
        perform intern.fehler('hinweis_beendet', 'Dieser Hinweis ist beendet. Du kannst einen neuen geben.'); end if;
      autor := coalesce(h.autor_id, '');
    end if;
  else perform intern.fehler('angabe_ungueltig', 'Unbekannte Reaktion.');
  end if;
  if autor is null then perform intern.fehler('nicht_gefunden', 'Das gibt es nicht mehr.'); end if;
  if autor = k then perform intern.fehler('eigener_inhalt', 'Auf eigene Beiträge und Hinweise kannst du nicht reagieren.'); end if;
  perform intern.stimme(k, p_ziel, p_id, p_art);
end $$;

-- ---------------------------------------------------------------- Hinweise schreiben
create function intern.pruefe_anlage(p jsonb, p_kategorie text) returns jsonb language plpgsql stable set search_path = '' as $$
declare r jsonb;
begin
  if p is null or p = 'null' then return null; end if;
  begin
    r := jsonb_strip_nulls(jsonb_build_object('art', p->>'art', 'osm_ref', p->>'osm_ref', 'lat', (p->>'lat')::float8, 'lon', (p->>'lon')::float8,
      'level', (p->>'level')::numeric, 'gleise', p->'gleise', 'label', intern.pruefe_text(p->>'label', 'anlage', 0, 60)));
  exception when data_exception then perform intern.fehler('angabe_ungueltig', 'Die Anlage ist nicht lesbar.', 'anlage');
  end;
  if coalesce(r->>'art', '') not in ('aufzug', 'rolltreppe', 'treppe', 'rampe', 'zugang', 'gleis')
     or not (r ?& array['lat', 'lon', 'level']) or (r->>'lat')::float8 not between 45 and 56 or (r->>'lon')::float8 not between 5 and 16
     or coalesce(r->>'osm_ref', 'n1') !~ '^[nwr][0-9]{1,15}$'
     or (r ? 'gleise' and (jsonb_typeof(r->'gleise') <> 'array' or length((r->'gleise')::text) > 100))
     or (p_kategorie in ('aufzug', 'rolltreppe', 'treppe', 'zugang') and r->>'art' <> p_kategorie) then
    perform intern.fehler('angabe_ungueltig', 'Die Anlage passt nicht zur Störung.', 'anlage');
  end if;
  return r;
end $$;

create function intern.gleiche_anlage(a jsonb, b jsonb) returns boolean language sql stable set search_path = '' as $$
  select case when a is null or b is null then false
    when a ? 'osm_ref' and b ? 'osm_ref' then a->>'osm_ref' = b->>'osm_ref'
    else a->>'art' = b->>'art' and (a->>'level')::numeric = (b->>'level')::numeric
      and sqrt(power(((a->>'lat')::float8 - (b->>'lat')::float8) * 111320, 2)
             + power(((a->>'lon')::float8 - (b->>'lon')::float8) * 111320 * cos(radians((a->>'lat')::float8)), 2)) <= intern.zahl('hinweis_doppelt_abstand_m') end
$$;

-- Ist dieselbe Anlage schon gemeldet, wird daraus ein „Aktuell“ (07, 4.3).
create function public.hinweis_geben(p_beitrag uuid, p_kategorie text, p_anlage jsonb default null, p_text text default null,
  p_gueltig_von date default null, p_gueltig_bis date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('hinweis'); t timestamptz := intern.jetzt(); e text; a jsonb; h intern.hinweis; n uuid; von date := coalesce(p_gueltig_von, intern.heute());
begin
  select eva into e from intern.beitrag where id = p_beitrag and status in ('sichtbar', 'gemeldet');
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Beitrag gibt es nicht mehr.'); end if;
  if p_kategorie is null or p_kategorie not in ('baustelle', 'aufzug', 'rolltreppe', 'treppe', 'zugang', 'gleis', 'umleitung') then
    perform intern.fehler('angabe_ungueltig', 'Bitte wähle die Art der Störung.', 'kategorie'); end if;
  a := intern.pruefe_anlage(p_anlage, p_kategorie);
  if p_kategorie = 'baustelle' and p_gueltig_bis is null then perform intern.fehler('angabe_fehlt', 'Bis wann dauert die Baustelle?', 'gueltig_bis'); end if;
  if p_gueltig_bis < greatest(von, intern.heute()) then perform intern.fehler('angabe_ungueltig', 'Das Ende liegt vor dem Beginn.', 'gueltig_bis'); end if;
  if p_kategorie = 'baustelle' and p_gueltig_bis > von + intern.zahl('hinweis_baustelle_max_tage')::int then
    perform intern.fehler('angabe_ungueltig', 'Höchstens 30 Tage. Danach kannst du sie neu eintragen.', 'gueltig_bis'); end if;
  if a is not null then
    -- Zwei gleichzeitige Meldungen derselben Anlage nacheinander behandeln.
    perform pg_advisory_xact_lock(hashtext(e || p_kategorie));
    for h in select * from intern.hinweis where eva = e and kategorie = p_kategorie and beendet_am is null order by erstellt_am loop
      if intern.gleiche_anlage(h.anlage, a) and (intern.hinweis_stand(h, t)).zustand not in ('beendet', 'archiviert') then
        if h.autor_id is distinct from k then perform intern.stimme(k, 'hinweis', h.id, 'aktuell'); end if;
        return jsonb_build_object('id', h.id, 'neu', false);
      end if;
    end loop;
  end if;
  insert into intern.hinweis (beitrag_id, eva, kategorie, anlage, text, gueltig_von, gueltig_bis, autor_id, erstellt_am, letzte_bestaetigung_am)
    values (p_beitrag, e, p_kategorie, a, intern.pruefe_text(p_text, 'text', 0, 280), von, p_gueltig_bis, k, t, t) returning id into n;
  return jsonb_build_object('id', n, 'neu', true);
end $$;

create function public.hinweis_erledigt(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('reaktion');
begin
  update intern.hinweis set beendet_am = intern.jetzt(), beendet_grund = 'erledigt' where id = p_id and autor_id = k and beendet_am is null;
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Hinweis kannst du nicht beenden.'); end if;
end $$;

-- ---------------------------------------------------------------- Lesen
create function public.hinweise_lesen(p_eva text, p_beitrag uuid default null) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'beitrag_id', h.beitrag_id, 'kategorie', h.kategorie, 'anlage', h.anlage, 'text', h.text,
      'gueltig_von', h.gueltig_von, 'gueltig_bis', h.gueltig_bis, 'erstellt_am', h.erstellt_am, 'letzte_bestaetigung_am', s.letzte,
      'zustand', s.zustand, 'wirkt', s.wirkt, 'aktuell', s.aktuell, 'veraltet', s.veraltet, 'falsch', s.falsch,
      'benutzername', p.benutzername, 'eigener', coalesce(h.autor_id = intern.konto(), false),
      'meine_reaktion', (select art from intern.reaktion r where r.ziel = 'hinweis' and r.ziel_id = h.id and r.profil_id = intern.konto())
    ) order by h.erstellt_am desc), '[]')
  from intern.hinweis h left join intern.profil p on p.id = h.autor_id, lateral intern.hinweis_stand(h, intern.jetzt()) s
  where h.eva = p_eva and h.beendet_am is null and (p_beitrag is null or h.beitrag_id = p_beitrag) and s.zustand not in ('beendet', 'archiviert')
    and not exists (select 1 from intern.blockade x where x.profil_id = intern.konto() and x.blockiert_id = h.autor_id)
$$;

create function intern.beitrag_json(b intern.beitrag, s_vermerk text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', b.id, 'eva', b.eva, 'gleis_an', b.gleis_an, 'gleis_ab', b.gleis_ab, 'barrierefrei', b.barrierefrei,
    'titel', b.titel, 'beschreibung', b.beschreibung, 'bausteine', b.bausteine, 'schlagworte', b.schlagworte,
    'gehzeit_sek', b.gehzeit_sek, 'tempo', b.tempo, 'gueltig_von', b.gueltig_von, 'gueltig_bis', b.gueltig_bis,
    'erstellt_am', b.erstellt_am, 'geaendert_am', b.geaendert_am, 'vermerk', s_vermerk,
    'benutzername', (select benutzername from intern.profil where id = b.autor_id),
    'eigener', coalesce(b.autor_id = intern.konto(), false),
    'meine_reaktion', (select art from intern.reaktion r where r.ziel = 'beitrag' and r.ziel_id = b.id and r.profil_id = intern.konto()))
$$;

create function public.beitraege_lesen(p_eva text, p_gleis_an text default null, p_gleis_ab text default null, p_barrierefrei boolean default false,
  p_linie text default null, p_schlagwort text default null, p_anzahl int default 50) returns jsonb
language sql stable security definer set search_path = '' as $$
  with treffer as (
    select b as beitrag, s.vermerk, row_number() over (order by s.gruppe, (p_barrierefrei and not b.barrierefrei),
      (p_linie is not null and coalesce(b.bausteine->>'linie', '') <> upper(p_linie)), s.rang desc, s.letzter_like desc nulls last, b.erstellt_am desc, b.id) as platz
    from intern.beitrag b, lateral intern.beitrag_stand(b, intern.jetzt()) s
    where b.eva = p_eva and (p_gleis_an is null or b.gleis_an = p_gleis_an) and (p_gleis_ab is null or b.gleis_ab = p_gleis_ab)
      and b.status in ('sichtbar', 'gemeldet') and (b.gueltig_bis is null or b.gueltig_bis >= intern.heute())
      and (p_schlagwort is null or exists (select 1 from unnest(b.schlagworte) w where lower(w) = lower(p_schlagwort)))
      and not exists (select 1 from intern.blockade x where x.profil_id = intern.konto() and x.blockiert_id = b.autor_id)
  )
  select coalesce(jsonb_agg(intern.beitrag_json(beitrag, vermerk) || jsonb_build_object('hinweise', public.hinweise_lesen(p_eva, (beitrag).id)) order by platz), '[]')
  from treffer where platz <= least(greatest(p_anzahl, 1), 100)
$$;

create function public.meine_beitraege() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(intern.beitrag_json(b, s.vermerk) || jsonb_build_object('status', b.status, 'sperre_ab', b.sperre_ab) order by b.erstellt_am desc), '[]')
  from intern.beitrag b, lateral intern.beitrag_stand(b, intern.jetzt()) s where b.autor_id = intern.konto() and b.status <> 'geloescht'
$$;

-- „6 min · von 4 Reisenden gestoppt“: Median, erst ab 3 Personen (04, 5.4).
create function public.gehzeit_gestoppt(p_eva text, p_gleis_an text, p_gleis_ab text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when count(*) >= 3 then jsonb_build_object('median_sek', round(percentile_cont(0.5) within group (order by z)), 'anzahl', count(*)) end
  from (select distinct on (coalesce(autor_id, id::text)) gehzeit_sek as z from intern.beitrag
        where eva = p_eva and gleis_an = p_gleis_an and gleis_ab = p_gleis_ab and status in ('sichtbar', 'gemeldet') and gehzeit_sek is not null
        order by coalesce(autor_id, id::text), erstellt_am desc) x
$$;

create function public.schlagworte_vorschlagen(p_eva text) returns text[] language sql stable security definer set search_path = '' as $$
  with alle as (
    select min(w) as wort, 0 as stufe, -count(*) as nr from intern.beitrag b, unnest(b.schlagworte) w where b.eva = p_eva and b.status = 'sichtbar' group by lower(w)
    union all select wort, 1, reihenfolge from intern.schlagwort_vorschlag
  ), einmal as (select distinct on (lower(wort)) wort, stufe, nr from alle order by lower(wort), stufe)
  select coalesce(array_agg(wort order by stufe, nr, wort), '{}') from (select * from einmal order by stufe, nr, wort limit 20) x
$$;
