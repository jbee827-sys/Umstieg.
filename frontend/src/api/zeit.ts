/**
 * Zeit in Umstieg (Julian, 10.12.2026): Umstieg kennt nur deutsche Bahnhöfe,
 * Fahrplanzeiten „HH:MM“ sind deshalb deutsche Ortszeit – so liefern sie
 * DB-Tafel und Reise-Import, und so werden sie intern weitergereicht.
 *
 * - **Gerechnet** wird über echte Zeitpunkte (`fahrplanZeitpunkt`), nie mit
 *   `setHours`/`getHours` auf der Uhr des Geräts. Sonst stünden Zeitfenster
 *   der Zugauswahl und Ampel auf einem Handy mit anderer Zeitzone um Stunden
 *   daneben.
 * - **Angezeigt** wird die Uhrzeit des Geräts (`zeigeZeit`,
 *   `uhrzeitAnzeige`). Steht es auf deutscher Zeit, ändert sich nichts.
 */
const FAHRPLANZONE = 'Europe/Berlin'

const UHRZEIT = new Intl.DateTimeFormat('de-DE', {
  timeZone: FAHRPLANZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/**
 * ISO-Zeitstempel → „HH:MM“ in deutscher Ortszeit – die interne Fahrplanzeit,
 * zum Vergleichen und Weiterreichen. Für die Anzeige `uhrzeitAnzeige`.
 */
export function uhrzeit(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : UHRZEIT.format(d)
}

const MINUTE_MS = 60_000
const STUNDE_MS = 60 * MINUTE_MS
const TAG_MS = 24 * STUNDE_MS

/** „14:26“ → Minuten seit Mitternacht; Unlesbares gibt null. */
function minutenAus(hhmm: string): number | null {
  const treffer = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!treffer) return null
  const h = Number(treffer[1])
  const m = Number(treffer[2])
  return h < 24 && m < 60 ? h * 60 + m : null
}

/** Minuten seit Mitternacht auf der deutschen Uhr – unabhängig vom Gerät. */
export function berlinMinuten(zeitpunkt: Date): number {
  const teile = UHRZEIT.formatToParts(zeitpunkt)
  const wert = (typ: string) => Number(teile.find((t) => t.type === typ)?.value ?? 0)
  return wert('hour') * 60 + wert('minute')
}

/** Auf die volle Minute abgerundet (deutsche Zeit hat ganze Stunden Versatz). */
function minuteVon(ms: number): number {
  return ms - (((ms % MINUTE_MS) + MINUTE_MS) % MINUTE_MS)
}

/**
 * Deutsche Fahrplanzeit „HH:MM“ → echter Zeitpunkt am heutigen deutschen
 * Tag; liegt er mehr als 6 h zurück, ist er morgen (kurz vor Mitternacht
 * zählt eine frühe Abfahrt als morgen). Unlesbares gibt einen ungültigen
 * Zeitpunkt.
 */
export function fahrplanZeitpunkt(hhmm: string, jetztMs: number): Date {
  const ziel = minutenAus(hhmm)
  if (ziel === null) return new Date(Number.NaN)
  const jetzt = new Date(jetztMs)
  let ms = minuteVon(jetztMs) + (ziel - berlinMinuten(jetzt)) * MINUTE_MS
  if (ms < jetztMs - 6 * STUNDE_MS) ms += TAG_MS
  return new Date(ms)
}

/**
 * Deutsche Fahrplanzeit am selben Tag wie `anker`; weicht sie um mehr als
 * 12 h ab, gehört sie zum Nachbartag (Ankunft 23:58, Abfahrt 00:10 → Vortag).
 */
export function fahrplanZeitpunktNeben(hhmm: string, anker: Date): Date {
  const ziel = minutenAus(hhmm)
  if (ziel === null) return new Date(Number.NaN)
  let ms = minuteVon(anker.getTime()) + (ziel - berlinMinuten(anker)) * MINUTE_MS
  const abstand = ms - anker.getTime()
  if (abstand > TAG_MS / 2) ms -= TAG_MS
  else if (abstand < -TAG_MS / 2) ms += TAG_MS
  return new Date(ms)
}

/** „HH:MM“ eines Zeitpunkts auf der Uhr des Geräts (oder in `zone`, für Tests). */
function geraeteUhrzeit(zeitpunkt: Date, zone?: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    ...(zone ? { timeZone: zone } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(zeitpunkt)
}

/**
 * Deutsche Fahrplanzeit für die Anzeige: in der Uhrzeit des Geräts. Auf
 * deutscher Zeit unverändert; Unlesbares bleibt stehen.
 */
export function zeigeZeit(hhmm: string, jetztMs: number = Date.now(), zone?: string): string {
  const zeitpunkt = fahrplanZeitpunkt(hhmm, jetztMs)
  return Number.isNaN(zeitpunkt.getTime()) ? hhmm : geraeteUhrzeit(zeitpunkt, zone)
}

/** ISO-Zeitstempel für die Anzeige: „HH:MM“ in der Uhrzeit des Geräts. */
export function uhrzeitAnzeige(iso: string, zone?: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : geraeteUhrzeit(d, zone)
}
