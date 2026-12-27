-- Community (D1), Teil 1: Schema, Einstellwerte, Konten, Wortfilter und die
-- zentrale Schreibpruefung. Spec: docs/superpowers/specs/2026-12-27-…
-- Tabellen liegen in `intern` (nicht erreichbar), `public` hat nur Funktionen.

create schema intern;
revoke all on schema intern from public;

-- Uhr. Die Tests stellen sie; ueber die Schnittstelle ist session_user
-- `authenticator`, dort gilt immer now().
create function intern.jetzt() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(
    case when session_user in ('postgres', 'supabase_admin') then nullif(current_setting('umstieg.jetzt', true), '')::timestamptz end,
    now())
$$;

-- message = fester Code, detail = Satz fuer Menschen, hint = Feld.
create function intern.fehler(p_code text, p_text text, p_feld text default '') returns void language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_code, detail = p_text, hint = p_feld;
end $$;

-- ---------------------------------------------------------------- Einstellwerte
create table intern.einstellwert (
  schluessel text primary key,
  wert jsonb not null check (jsonb_typeof(wert) in ('number', 'boolean')),
  oeffentlich boolean not null default false
);
insert into intern.einstellwert (schluessel, wert, oeffentlich) values
  ('community_aktiv', 'true', true), ('fotos_aktiv', 'false', true), ('web_schreiben_aktiv', 'true', true),
  ('passkeys_aktiv', 'true', true), ('zweifaktor_pflicht', 'true', true),
  ('konto_zaehlt_ab_tagen', '3', false),
  ('hinweis_bestaetigt_ab', '2', false), ('hinweis_veraltet_beendet_ab', '2', false), ('hinweis_falsch_umstritten_ab', '2', false),
  ('hinweis_tage_aufzug', '7', false), ('hinweis_tage_rolltreppe', '7', false), ('hinweis_tage_treppe', '14', false),
  ('hinweis_tage_zugang', '14', false), ('hinweis_tage_gleis', '14', false), ('hinweis_tage_umleitung', '14', false),
  ('hinweis_baustelle_max_tage', '30', false), ('hinweis_archiv_faktor', '2', false),
  ('hinweis_aktuell_erneuern_std', '24', false), ('hinweis_doppelt_abstand_m', '15', false),
  ('beitrag_veraltet_ab', '2', false), ('beitrag_falsch_ab', '2', false), ('beitrag_ohne_like_monate', '12', false),
  ('meldung_frist_ab', '2', false), ('meldung_frist_std', '24', false),
  ('grenze_beitrag', '10', false), ('grenze_aenderung', '30', false), ('grenze_hinweis', '20', false),
  ('grenze_reaktion', '100', false), ('grenze_meldung', '20', false), ('grenze_konto', '50', false);

create function intern.zahl(p text) returns numeric language sql stable set search_path = '' as
$$ select (wert #>> '{}')::numeric from intern.einstellwert where schluessel = p $$;
create function intern.schalter(p text) returns boolean language sql stable set search_path = '' as
$$ select coalesce((select (wert #>> '{}')::boolean from intern.einstellwert where schluessel = p), false) $$;

-- ---------------------------------------------------------------- Text und Wortfilter
-- art: teil = irgendwo im Text, wort = nur als ganzes Wort, name = nicht als
-- Benutzername. Schimpfwoerter stehen nur in der Datenbank, nicht im Repo.
create table intern.wortliste (
  wort text not null check (length(wort) between 2 and 40),
  art text not null check (art in ('teil', 'wort', 'name')),
  primary key (wort, art)
);
insert into intern.wortliste (wort, art) values
  ('umstieg', 'name'), ('moderator', 'name'), ('moderation', 'name'), ('verwaltung', 'name'), ('administrator', 'name'),
  ('admin', 'name'), ('support', 'name'), ('deutsche bahn', 'name'), ('bundespolizei', 'name'), ('dbinfrago', 'name');

-- Entfernt Steuer-, Null-Breiten- und Richtungszeichen; Zeilenumbrueche bleiben.
create function intern.saeubere(p text) returns text language sql immutable set search_path = '' as $$
  select nullif(btrim(regexp_replace(replace(p, E'\r', ''),
    U&'[\0001-\0009\000B-\001F\007F-\009F\00AD\200B-\200F\202A-\202E\2060-\2064\2066-\206F\FEFF]', '', 'g')), '')
$$;

-- Kleinbuchstaben ohne Umlaute, Akzente und Ersatzzeichen, Dehnungen gekuerzt.
create function intern.entziffere(p text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(
    replace(replace(replace(replace(lower(translate(regexp_replace(coalesce(p, ''), '!+(?=\s|$)', ' ', 'g'), 'ÄÖÜ', 'äöü')), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'),
    '4310578@$!|áàâãåéèêëíìîïóòôõúùûñçÁÀÂÃÅÉÈÊËÍÌÎÏÓÒÔÕÚÙÛÑÇ', 'aeiostbasiiaaaaaeeeeiiiioooouuuncaaaaaeeeeiiiioooouuunc'),
    '(.)\1+', '\1', 'g')
$$;

create function intern.wort_gesperrt(p text) returns boolean language sql stable set search_path = '' as $$
  with t as (
    -- „d-o-o-f“ und „d o o f“: einzelne Zeichen zusammenziehen
    select regexp_replace(intern.entziffere(p), '(?<=\m\w)[^\w]+(?=\w\M)', '', 'g') as text
  ), u as (
    select regexp_replace(text, '(.)\1+', '\1', 'g') as text from t
  )
  select p is not null and exists (
    select 1 from u, intern.wortliste w, lateral (select regexp_replace(intern.entziffere(w.wort), '[^a-z]', '', 'g') as wort) n
    where (w.art = 'teil' and position(n.wort in regexp_replace(u.text, '[^a-z]', '', 'g')) > 0)
       or (w.art = 'wort' and u.text ~ ('\m' || n.wort || '\M')))
$$;

create function intern.pruefe_text(p text, p_feld text, p_min int, p_max int) returns text language plpgsql stable set search_path = '' as $$
declare t text := intern.saeubere(p);
begin
  if coalesce(length(t), 0) < p_min then perform intern.fehler('text_zu_kurz', format('Mindestens %s Zeichen.', p_min), p_feld); end if;
  if length(t) > p_max then perform intern.fehler('text_zu_lang', format('Höchstens %s Zeichen.', p_max), p_feld); end if;
  if intern.wort_gesperrt(t) then perform intern.fehler('wortfilter', 'Dieser Text enthält ein Wort, das hier nicht erlaubt ist.', p_feld); end if;
  return t;
end $$;

-- ---------------------------------------------------------------- Konten
create table intern.profil (
  id text primary key check (length(id) between 1 and 100),        -- Clerk-Kennung, nie nach aussen
  benutzername text not null check (length(benutzername) between 3 and 24),
  rolle text not null default 'mitglied' check (rolle in ('mitglied', 'verwaltung')),
  erstellt_am timestamptz not null default now(),
  regeln_akzeptiert_am timestamptz not null,
  gesperrt_bis timestamptz,
  sperrgrund text
);
-- „Quer-bahnsteig 17“ und „Querbahnsteig 17“ sind derselbe Name.
create function intern.namensschluessel(p text) returns text language sql immutable set search_path = '' as
$$ select regexp_replace(lower(translate(p, 'ÄÖÜ', 'äöü')), '[ -]', '', 'g') $$;
create unique index profil_name on intern.profil (intern.namensschluessel(benutzername));

create table intern.tageszaehler (
  profil_id text not null references intern.profil on delete cascade,
  tag date not null, art text not null, anzahl int not null,
  primary key (profil_id, tag, art)
);
create table intern.favorit (
  profil_id text not null references intern.profil on delete cascade,
  eva text not null check (eva ~ '^[0-9]{7}$'),
  erstellt_am timestamptz not null default now(),
  primary key (profil_id, eva)
);
create table intern.einstellung (
  profil_id text primary key references intern.profil on delete cascade,
  daten jsonb not null check (jsonb_typeof(daten) = 'object' and length(daten::text) <= 4000)
);
create table intern.blockade (
  profil_id text not null references intern.profil on delete cascade,
  blockiert_id text not null references intern.profil on delete cascade,
  primary key (profil_id, blockiert_id), check (profil_id <> blockiert_id)
);

create function intern.konto() returns text language sql stable set search_path = '' as
$$ select case when auth.jwt()->>'role' = 'authenticated' then nullif(auth.jwt()->>'sub', '') end $$;

-- Zaehlt fuer Schwellen: alt genug und nicht gesperrt.
create function intern.zaehlt(p_konto text, p_jetzt timestamptz) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from intern.profil where id = p_konto
    and erstellt_am <= p_jetzt - make_interval(days => intern.zahl('konto_zaehlt_ab_tagen')::int)
    and (gesperrt_bis is null or gesperrt_bis <= p_jetzt))
$$;

-- Das Nadeloehr: Jede schreibende Funktion ruft das zuerst. App Attest (C,
-- Teil 2) kommt hierher.
create function intern.pruefe_schreiben(p_art text) returns text language plpgsql set search_path = '' as $$
declare k text := intern.konto(); p intern.profil; grenze int; n int; t timestamptz := intern.jetzt();
begin
  if k is null then perform intern.fehler('anmeldung_noetig', 'Bitte melde dich an.'); end if;
  if not intern.schalter('community_aktiv') then perform intern.fehler('abgeschaltet', 'Beiträge sind gerade nicht möglich.'); end if;
  select * into p from intern.profil where id = k;
  if not found then perform intern.fehler('profil_fehlt', 'Bitte wähle zuerst einen Benutzernamen.'); end if;
  if p.gesperrt_bis > t then perform intern.fehler('konto_gesperrt', coalesce(p.sperrgrund, 'Dein Konto ist gesperrt.')); end if;
  grenze := intern.zahl('grenze_' || p_art)::int;
  if grenze is null then raise exception 'unbekannte Art %', p_art; end if;
  if p.erstellt_am > t - interval '24 hours' then grenze := ceil(grenze / 2.0); end if;
  insert into intern.tageszaehler values (k, (t at time zone 'Europe/Berlin')::date, p_art, 1)
    on conflict (profil_id, tag, art) do update set anzahl = intern.tageszaehler.anzahl + 1 returning anzahl into n;
  if n > grenze then perform intern.fehler('tagesgrenze', 'Für heute ist die Grenze erreicht. Morgen geht es weiter.'); end if;
  return k;
end $$;

create function intern.pruefe_name(p text, p_konto text) returns text language plpgsql stable set search_path = '' as $$
declare n text := regexp_replace(coalesce(intern.saeubere(p), ''), '\s+', ' ', 'g');
begin
  if length(n) not between 3 and 24 or n !~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ]([0-9A-Za-zÀ-ÖØ-öø-ÿ -]*[0-9A-Za-zÀ-ÖØ-öø-ÿ])$' then
    perform intern.fehler('name_ungueltig', '3 bis 24 Zeichen: Buchstaben, Ziffern, Leerzeichen und Bindestrich.', 'benutzername');
  end if;
  if intern.wort_gesperrt(n) then perform intern.fehler('wortfilter', 'Dieser Name ist nicht erlaubt.', 'benutzername'); end if;
  if exists (select 1 from intern.wortliste where art = 'name'
             and position(intern.namensschluessel(wort) in intern.namensschluessel(n)) > 0) then
    perform intern.fehler('name_reserviert', 'Dieser Name ist reserviert.', 'benutzername');
  end if;
  if exists (select 1 from intern.profil where intern.namensschluessel(benutzername) = intern.namensschluessel(n) and id <> p_konto) then
    perform intern.fehler('name_vergeben', 'Dieser Name ist schon vergeben.', 'benutzername');
  end if;
  return n;
end $$;

create function public.mein_profil() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('benutzername', p.benutzername, 'mitglied_seit', p.erstellt_am, 'rolle', p.rolle,
    'gesperrt_bis', case when p.gesperrt_bis > intern.jetzt() then p.gesperrt_bis end,
    'sperrgrund', case when p.gesperrt_bis > intern.jetzt() then p.sperrgrund end,
    'zaehlt', intern.zaehlt(p.id, intern.jetzt()),
    'einstellungen', (select daten from intern.einstellung e where e.profil_id = p.id))
  from intern.profil p where p.id = intern.konto()
$$;

create function public.profil_anlegen(p_benutzername text, p_regeln_akzeptiert boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := intern.konto();
begin
  if k is null then perform intern.fehler('anmeldung_noetig', 'Bitte melde dich an.'); end if;
  if p_regeln_akzeptiert is not true then perform intern.fehler('regeln_fehlen', 'Bitte akzeptiere die Community-Regeln.', 'regeln'); end if;
  if exists (select 1 from intern.profil where id = k) then perform intern.fehler('profil_vorhanden', 'Du hast schon einen Benutzernamen.'); end if;
  begin
    insert into intern.profil (id, benutzername, erstellt_am, regeln_akzeptiert_am)
      values (k, intern.pruefe_name(p_benutzername, k), intern.jetzt(), intern.jetzt());
  exception when unique_violation then perform intern.fehler('name_vergeben', 'Dieser Name ist schon vergeben.', 'benutzername');
  end;
  return public.mein_profil();
end $$;

create function public.benutzername_aendern(p_benutzername text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('konto');
begin
  begin
    update intern.profil set benutzername = intern.pruefe_name(p_benutzername, k) where id = k;
  exception when unique_violation then perform intern.fehler('name_vergeben', 'Dieser Name ist schon vergeben.', 'benutzername');
  end;
  return public.mein_profil();
end $$;

create function public.favorit_setzen(p_eva text, p_an boolean) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('konto');
begin
  if p_an then insert into intern.favorit (profil_id, eva) values (k, p_eva) on conflict do nothing;
  else delete from intern.favorit where profil_id = k and eva = p_eva; end if;
end $$;
create function public.meine_favoriten() returns text[] language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(eva order by erstellt_am, eva), '{}') from intern.favorit where profil_id = intern.konto() $$;

create function public.einstellungen_speichern(p_daten jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('konto');
begin
  insert into intern.einstellung values (k, p_daten) on conflict (profil_id) do update set daten = excluded.daten;
end $$;

create function public.blockieren(p_benutzername text, p_an boolean) returns void language plpgsql security definer set search_path = '' as $$
declare k text := intern.pruefe_schreiben('konto'); z text;
begin
  select id into z from intern.profil where intern.namensschluessel(benutzername) = intern.namensschluessel(p_benutzername);
  if z is null or z = k then perform intern.fehler('nicht_gefunden', 'Diesen Namen gibt es nicht.', 'benutzername'); end if;
  if p_an then insert into intern.blockade values (k, z) on conflict do nothing;
  else delete from intern.blockade where profil_id = k and blockiert_id = z; end if;
end $$;

create function public.community_schalter() returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_object_agg(schluessel, wert) from intern.einstellwert where oeffentlich $$;
