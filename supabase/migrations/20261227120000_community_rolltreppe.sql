-- Julian, 27.12.2026: Auch eine Rolltreppe ist nicht barrierefrei. Einzige
-- Aenderung gegenueber 20261227090100: die Regel `treppe_barrierefrei`.
create or replace function intern.pruefe_beitrag(d jsonb, p_bestaetigt boolean) returns intern.beitrag language plpgsql stable set search_path = '' as $$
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
  if b.barrierefrei and b.bausteine->'anlagen' ?| array['treppe', 'rolltreppe'] and not (b.bausteine->'anlagen' ?| array['aufzug', 'rampe']) then
    perform intern.fehler('treppe_barrierefrei', 'Ein barrierefreier Weg kann nicht nur über eine Treppe oder Rolltreppe führen. Wähle einen Aufzug oder eine Rampe, oder stelle „Barrierefrei“ auf Nein.', 'barrierefrei');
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
