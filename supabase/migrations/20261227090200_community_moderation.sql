-- Community (D1), Teil 3: Melden, Moderation, Mitteilungen, Zeitlauf.
-- Regeln: Konzept V2.0.0, 04 (7).

create table intern.moderator (
  email text primary key check (email = lower(email) and email like '%_@_%' and length(email) <= 200),
  rechte text[] not null check (cardinality(rechte) > 0 and rechte <@ array['meldungen', 'hinweise', 'konten']),
  vergeben_am timestamptz not null default now()
);

create table intern.meldung (
  id uuid primary key default gen_random_uuid(),
  beitrag_id uuid not null references intern.beitrag on delete cascade,
  grund text not null check (grund in ('anstoessig', 'werbung', 'foto_person', 'persoenliche_daten', 'rechtswidrig', 'sonstiges')),
  text text check (length(text) <= 1000),
  betrifft text not null default 'beitrag' check (betrifft in ('beitrag', 'hinweis', 'foto')),
  melder_id text references intern.profil on delete set null,
  quelle text not null check (quelle in ('konto', 'gast')),
  zaehlt boolean not null,
  status text not null default 'offen' check (status in ('offen', 'abgewiesen', 'bestaetigt')),
  erstellt_am timestamptz not null,
  unique (beitrag_id, melder_id)                                  -- je Konto einmal, auch nach „Behalten“
);

-- Protokoll jeder Handlung (DSA Art. 17); moderator_id leer = automatisch.
create table intern.moderation (
  id bigint generated always as identity primary key,
  ziel text not null check (ziel in ('beitrag', 'hinweis', 'konto', 'moderator', 'einstellwert', 'wort')),
  ziel_id text not null,
  handlung text not null,
  begruendung_vorlage text, begruendung_text text,
  moderator_id text references intern.profil on delete set null,
  erstellt_am timestamptz not null
);
create index moderation_ziel on intern.moderation (ziel, ziel_id);

create function intern.protokoll(p_ziel text, p_id text, p_handlung text, p_vorlage text default null, p_text text default null, p_wer text default null)
returns void language sql set search_path = '' as $$
  insert into intern.moderation (ziel, ziel_id, handlung, begruendung_vorlage, begruendung_text, moderator_id, erstellt_am)
  values (p_ziel, p_id, p_handlung, p_vorlage, p_text, p_wer, intern.jetzt())
$$;

-- ---------------------------------------------------------------- Melden
create function intern.beitrag_sperren(p_id uuid, p_vorlage text, p_text text, p_wer text, p_handlung text) returns void language plpgsql set search_path = '' as $$
declare a text;
begin
  update intern.beitrag set status = 'gesperrt', sperre_ab = null, entschieden_am = intern.jetzt() where id = p_id returning autor_id into a;
  update intern.meldung set status = 'bestaetigt' where beitrag_id = p_id and status = 'offen';
  perform intern.protokoll('beitrag', p_id::text, p_handlung, p_vorlage, p_text, p_wer);
  perform intern.mitteilen(a, 'beitrag_gesperrt', p_id, p_vorlage, p_text);
end $$;

create function intern.meldung_auswerten(p_id uuid) returns void language plpgsql set search_path = '' as $$
declare b intern.beitrag; n int; schwer text; ab int := intern.zahl('meldung_frist_ab')::int;
begin
  select * into b from intern.beitrag where id = p_id for update;
  select count(*) into n from intern.meldung where beitrag_id = p_id and zaehlt and status = 'offen';
  select grund into schwer from intern.meldung where beitrag_id = p_id and zaehlt and status = 'offen' and grund in ('foto_person', 'rechtswidrig')
    group by grund having count(*) >= ab limit 1;
  if schwer is not null and b.status in ('sichtbar', 'gemeldet') then
    update intern.beitrag set status = 'ausgeblendet', sperre_ab = null where id = p_id;
    perform intern.protokoll('beitrag', p_id::text, 'automatisch_ausgeblendet', schwer);
    perform intern.mitteilen(b.autor_id, 'beitrag_ausgeblendet', p_id, schwer);
  elsif n >= ab and b.status = 'sichtbar' then
    update intern.beitrag set status = 'gemeldet', sperre_ab = intern.jetzt() + make_interval(hours => intern.zahl('meldung_frist_std')::int) where id = p_id;
    perform intern.protokoll('beitrag', p_id::text, 'frist_begonnen');
    perform intern.mitteilen(b.autor_id, 'beitrag_gemeldet', p_id,
      (select grund from intern.meldung where beitrag_id = p_id and zaehlt and status = 'offen' group by grund order by count(*) desc, grund limit 1));
  end if;
end $$;

create function intern.melden(p_beitrag uuid, p_grund text, p_text text, p_betrifft text, p_konto text) returns void language plpgsql set search_path = '' as $$
declare a text; txt text := intern.saeubere(p_text);
begin
  if p_grund is null or p_grund not in ('anstoessig', 'werbung', 'foto_person', 'persoenliche_daten', 'rechtswidrig', 'sonstiges')
     or coalesce(p_betrifft, '') not in ('beitrag', 'hinweis', 'foto') then perform intern.fehler('angabe_ungueltig', 'Bitte wähle einen Grund.', 'grund'); end if;
  if length(txt) > 1000 then perform intern.fehler('text_zu_lang', 'Höchstens 1000 Zeichen.', 'text'); end if;
  select coalesce(autor_id, '') into a from intern.beitrag where id = p_beitrag and status in ('sichtbar', 'gemeldet') for update;
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Beitrag gibt es nicht mehr.'); end if;
  if a = p_konto then perform intern.fehler('eigener_inhalt', 'Eigene Beiträge kannst du löschen statt melden.'); end if;
  insert into intern.meldung (beitrag_id, grund, text, betrifft, melder_id, quelle, zaehlt, erstellt_am)
    values (p_beitrag, p_grund, txt, p_betrifft, p_konto, case when p_konto is null then 'gast' else 'konto' end, intern.zaehlt(p_konto, intern.jetzt()), intern.jetzt())
    on conflict (beitrag_id, melder_id) do nothing;
  if found then perform intern.meldung_auswerten(p_beitrag); end if;
end $$;

create function public.beitrag_melden(p_beitrag uuid, p_grund text, p_text text default null, p_betrifft text default 'beitrag') returns void
language plpgsql security definer set search_path = '' as $$
begin perform intern.melden(p_beitrag, p_grund, p_text, p_betrifft, intern.pruefe_schreiben('meldung')); end $$;

-- Meldung ohne Konto (DSA Art. 16): nur das Backend, zaehlt nie.
create function public.gast_melden(p_beitrag uuid, p_grund text, p_text text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin perform intern.melden(p_beitrag, p_grund, p_text, 'beitrag', null); end $$;

-- ---------------------------------------------------------------- Rechte der Moderation
create function intern.ist_verwaltung() returns boolean language sql stable set search_path = '' as
$$ select exists (select 1 from intern.profil where id = intern.konto() and rolle = 'verwaltung') $$;

-- Gilt fuer das Konto mit dieser BESTAETIGTEN E-Mail-Adresse. Gibt die Kennung zurueck.
create function intern.pruefe_recht(p_recht text) returns text language plpgsql stable set search_path = '' as $$
begin
  if intern.ist_verwaltung() then return intern.konto(); end if;
  if p_recht = 'verwaltung' or intern.konto() is null or not exists (select 1 from intern.profil where id = intern.konto() and coalesce(gesperrt_bis, '-infinity') <= intern.jetzt())
     or auth.jwt()->'email_verified' is distinct from 'true'::jsonb
     or not exists (select 1 from intern.moderator where email = lower(auth.jwt()->>'email') and p_recht = any (rechte)) then
    perform intern.fehler('recht_fehlt', 'Dafür fehlt dir das Recht.');
  end if;
  return intern.konto();
end $$;

create function intern.pruefe_vorlage(p text) returns void language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p not in ('beleidigung', 'werbung', 'foto_person', 'falscher_weg', 'persoenliche_daten', 'urheberrecht') then
    perform intern.fehler('begruendung_fehlt', 'Bitte wähle eine Begründung.', 'begruendung'); end if;
end $$;

create function public.moderation_liste() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m boolean := true; h boolean := true;
begin
  begin perform intern.pruefe_recht('meldungen'); exception when raise_exception then m := false; end;
  begin perform intern.pruefe_recht('hinweise'); exception when raise_exception then h := false; end;
  if not m and not h then perform intern.fehler('recht_fehlt', 'Dafür fehlt dir das Recht.'); end if;
  return jsonb_build_object(
    'beitraege', case when m then (select coalesce(jsonb_agg(intern.beitrag_json(b, s.vermerk) || jsonb_build_object('status', b.status, 'sperre_ab', b.sperre_ab,
        'meldungen', (select coalesce(jsonb_agg(jsonb_build_object('grund', x.grund, 'text', x.text, 'betrifft', x.betrifft, 'zaehlt', x.zaehlt, 'quelle', x.quelle, 'erstellt_am', x.erstellt_am) order by x.erstellt_am), '[]')
          from intern.meldung x where x.beitrag_id = b.id and x.status = 'offen'),
        'widerspruch', (select w.widerspruch_text from intern.mitteilung w where w.beitrag_id = b.id and w.widerspruch_am is not null and w.widerspruch_erledigt_am is null order by w.widerspruch_am desc limit 1))
        order by b.sperre_ab nulls last, b.erstellt_am), '[]')
      from intern.beitrag b, lateral intern.beitrag_stand(b, intern.jetzt()) s where b.status <> 'geloescht' and (b.status in ('gemeldet', 'ausgeblendet')
        or (b.status = 'sichtbar' and s.vermerk = 'falsch') or exists (select 1 from intern.meldung x where x.beitrag_id = b.id and x.status = 'offen')
        or exists (select 1 from intern.mitteilung w where w.beitrag_id = b.id and w.widerspruch_am is not null and w.widerspruch_erledigt_am is null))) end,
    'hinweise', case when h then (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'beitrag_id', x.beitrag_id, 'eva', x.eva, 'kategorie', x.kategorie, 'anlage', x.anlage,
        'text', x.text, 'zustand', s.zustand, 'aktuell', s.aktuell, 'veraltet', s.veraltet, 'falsch', s.falsch) order by x.erstellt_am), '[]')
      from intern.hinweis x, lateral intern.hinweis_stand(x, intern.jetzt()) s where x.beendet_am is null and s.zustand = 'umstritten') end);
end $$;

create function public.beitrag_entscheiden(p_id uuid, p_handlung text, p_vorlage text default null, p_text text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('meldungen'); b intern.beitrag;
begin
  select * into b from intern.beitrag where id = p_id and status <> 'geloescht' for update;
  if not found then perform intern.fehler('nicht_gefunden', 'Diesen Beitrag gibt es nicht mehr.'); end if;
  if p_handlung = 'sperren' and b.status <> 'gesperrt' then
    perform intern.pruefe_vorlage(p_vorlage);
    perform intern.beitrag_sperren(p_id, p_vorlage, p_text, k, 'gesperrt');
  elsif p_handlung = 'sperren' or (p_handlung = 'behalten' and b.status in ('sichtbar', 'gemeldet'))
     or (p_handlung = 'wiederherstellen' and b.status in ('gesperrt', 'ausgeblendet')) then
    if p_handlung <> 'sperren' then
      update intern.beitrag set status = 'sichtbar', sperre_ab = null, entschieden_am = intern.jetzt() where id = p_id;
      update intern.meldung set status = 'abgewiesen' where beitrag_id = p_id and status = 'offen';
    end if;
    perform intern.protokoll('beitrag', p_id::text, case p_handlung when 'behalten' then 'behalten' when 'sperren' then 'sperre_bestaetigt' else 'wiederhergestellt' end, p_vorlage, p_text, k);
    if p_handlung = 'wiederherstellen' then perform intern.mitteilen(b.autor_id, 'beitrag_wiederhergestellt', p_id, null, p_text); end if;
  else perform intern.fehler('angabe_ungueltig', 'Das geht in diesem Zustand nicht.', 'handlung');
  end if;
  update intern.mitteilung set widerspruch_erledigt_am = intern.jetzt() where beitrag_id = p_id and widerspruch_am is not null and widerspruch_erledigt_am is null;
end $$;

create function public.hinweis_entscheiden(p_id uuid, p_handlung text, p_text text default null) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('hinweise'); t timestamptz := intern.jetzt();
begin
  perform intern.hinweis_nachfuehren(p_id);
  if p_handlung = 'stimmt' then
    update intern.hinweis set entschieden_am = t, bestaetigt_am = coalesce(bestaetigt_am, t), letzte_bestaetigung_am = t where id = p_id and beendet_am is null;
  elsif p_handlung = 'stimmt_nicht' then
    update intern.hinweis set entschieden_am = t, beendet_am = t, beendet_grund = 'moderation' where id = p_id and beendet_am is null;
  else perform intern.fehler('angabe_ungueltig', 'Unbekannte Entscheidung.', 'handlung');
  end if;
  if not found then perform intern.fehler('nicht_gefunden', 'Dieser Hinweis ist schon beendet.'); end if;
  perform intern.protokoll('hinweis', p_id::text, p_handlung, null, p_text, k);
end $$;

-- p_tage leer = dauerhaft.
create function public.konto_sperren(p_benutzername text, p_tage int, p_vorlage text, p_text text default null) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('konten'); z text; bis timestamptz;
begin
  perform intern.pruefe_vorlage(p_vorlage);
  if p_tage not between 1 and 3650 then perform intern.fehler('angabe_ungueltig', 'Bitte wähle eine Dauer.', 'tage'); end if;
  bis := case when p_tage is null then 'infinity' else intern.jetzt() + make_interval(days => p_tage) end;
  update intern.profil set gesperrt_bis = bis, sperrgrund = coalesce(p_text, p_vorlage)
    where intern.namensschluessel(benutzername) = intern.namensschluessel(p_benutzername) and rolle <> 'verwaltung' and id <> k returning id into z;
  if z is null then perform intern.fehler('nicht_gefunden', 'Dieses Konto kannst du nicht sperren.', 'benutzername'); end if;
  perform intern.protokoll('konto', z, 'gesperrt', p_vorlage, concat_ws(' · ', case when p_tage is null then 'dauerhaft' else p_tage || ' Tage' end, p_text), k);
  perform intern.mitteilen(z, 'konto_gesperrt', null, p_vorlage, p_text);
end $$;
create function public.konto_entsperren(p_benutzername text, p_text text default null) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('konten'); z text;
begin
  update intern.profil set gesperrt_bis = null, sperrgrund = null
    where intern.namensschluessel(benutzername) = intern.namensschluessel(p_benutzername) and gesperrt_bis is not null returning id into z;
  if z is null then perform intern.fehler('nicht_gefunden', 'Dieses Konto ist nicht gesperrt.', 'benutzername'); end if;
  perform intern.protokoll('konto', z, 'entsperrt', null, p_text, k);
end $$;

-- ---------------------------------------------------------------- Verwaltung
create function public.moderator_setzen(p_email text, p_rechte text[]) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('verwaltung'); e text := lower(btrim(p_email));
begin
  if coalesce(cardinality(p_rechte), 0) = 0 then delete from intern.moderator where email = e;
  else insert into intern.moderator values (e, p_rechte, intern.jetzt()) on conflict (email) do update set rechte = excluded.rechte, vergeben_am = excluded.vergeben_am; end if;
  -- Die Adresse selbst gehoert nicht ins Protokoll.
  perform intern.protokoll('moderator', md5(e), 'rechte: ' || coalesce(array_to_string(p_rechte, ', '), 'keine'), null, null, k);
end $$;
create function public.einstellwert_setzen(p_schluessel text, p_wert jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('verwaltung');
begin
  update intern.einstellwert set wert = p_wert where schluessel = p_schluessel and jsonb_typeof(wert) = jsonb_typeof(p_wert)
    and (jsonb_typeof(p_wert) <> 'number' or (p_wert #>> '{}')::numeric >= 1);
  if not found then perform intern.fehler('angabe_ungueltig', 'Schlüssel oder Wert passt nicht.', p_schluessel); end if;
  perform intern.protokoll('einstellwert', p_schluessel, 'gesetzt: ' || p_wert::text, null, null, k);
end $$;
create function public.wort_setzen(p_wort text, p_art text, p_an boolean) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_recht('verwaltung');
begin
  if p_an then
    if length(regexp_replace(intern.entziffere(p_wort), '[^a-z]', '', 'g')) < (case when p_art = 'teil' then 4 else 2 end) then
      perform intern.fehler('angabe_ungueltig', 'Zu kurz: Das Wort träfe zu viel.', 'wort'); end if;
    insert into intern.wortliste values (lower(p_wort), p_art) on conflict do nothing;
  else delete from intern.wortliste where wort = lower(p_wort) and art = p_art; end if;
  perform intern.protokoll('wort', md5(lower(p_wort)), case when p_an then 'ergaenzt' else 'entfernt' end, null, null, k);
end $$;

-- ---------------------------------------------------------------- Mitteilungen
create function public.meine_mitteilungen() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'art', m.art, 'beitrag_id', m.beitrag_id, 'beitrag_titel', b.titel, 'grund', m.grund, 'text', m.text,
    'erstellt_am', m.erstellt_am, 'gelesen', m.gelesen_am is not null, 'widerspruch_am', m.widerspruch_am, 'widerspruch_erledigt', m.widerspruch_erledigt_am is not null,
    'widerspruch_moeglich', m.widerspruch_am is null and m.art in ('beitrag_gesperrt', 'beitrag_ausgeblendet') and b.status in ('gesperrt', 'ausgeblendet')) order by m.erstellt_am desc, m.id), '[]')
  from intern.mitteilung m left join intern.beitrag b on b.id = m.beitrag_id where m.profil_id = intern.konto()
$$;
create function public.mitteilung_gelesen(p_id uuid) returns void language sql security definer set search_path = '' as
$$ update intern.mitteilung set gelesen_am = coalesce(gelesen_am, intern.jetzt()) where id = p_id and profil_id = intern.konto() $$;
-- Auch gesperrte Konten duerfen widersprechen; einmal je Mitteilung.
create function public.widersprechen(p_mitteilung uuid, p_text text) returns void language plpgsql security definer set search_path = '' as $$
declare txt text := intern.saeubere(p_text);
begin
  if coalesce(length(txt), 0) not between 5 and 1000 then perform intern.fehler('text_zu_kurz', '5 bis 1000 Zeichen.', 'text'); end if;
  update intern.mitteilung m set widerspruch_text = txt, widerspruch_am = intern.jetzt() from intern.beitrag b
    where m.id = p_mitteilung and m.profil_id = intern.konto() and m.widerspruch_am is null and b.id = m.beitrag_id
      and m.art in ('beitrag_gesperrt', 'beitrag_ausgeblendet') and b.status in ('gesperrt', 'ausgeblendet');
  if not found then perform intern.fehler('nicht_gefunden', 'Hier ist kein Widerspruch möglich.'); end if;
end $$;

-- ---------------------------------------------------------------- Zeitlauf
create function intern.zeitlauf() returns jsonb language plpgsql set search_path = '' as $$
declare i uuid; n int := 0; m int := 0; t timestamptz := intern.jetzt();
begin
  for i in select id from intern.beitrag where status = 'gemeldet' and sperre_ab <= t for update skip locked loop
    perform intern.beitrag_sperren(i, null, null, null, 'automatisch_gesperrt'); n := n + 1;
  end loop;
  for i in select id from intern.hinweis where beendet_am is null loop
    perform intern.hinweis_nachfuehren(i); m := m + 1;
  end loop;
  delete from intern.tageszaehler where tag < intern.heute() - 7;
  -- Speicherdauer 12 Monate (04, 8.5); offene Meldungen bleiben.
  delete from intern.meldung where status <> 'offen' and erstellt_am < t - interval '12 months';
  delete from intern.moderation where erstellt_am < t - interval '12 months';
  return jsonb_build_object('gesperrt', n, 'hinweise', m);
end $$;

-- pg_cron gibt es in der Supabase, nicht im lokalen Testlauf ohne Docker.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('community-zeitlauf', '*/15 * * * *', 'select intern.zeitlauf()');
  end if;
end $$;
