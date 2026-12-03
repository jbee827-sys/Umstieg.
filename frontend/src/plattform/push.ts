import { FirebaseMessaging } from './firebase'
import { meldeReiseAb, meldeReiseAn, type ReiseAnmeldung } from '../api/mitteilungen'
import type { LiveEreignis } from '../api/typen'
import { vorfuehrungLaeuft } from '../einfuehrung/zustand'
import { istApp } from './istApp'
import { vergissErinnerung } from './mitteilungen'

/**
 * Server-Mitteilungen ueber Firebase (Konzept Mitteilungen 6.2): meldet die
 * laufende Reise beim Server an, der sie dann auch bei gesperrtem Handy
 * ueberwacht.
 *
 * Solange die Anmeldung steht (`pushAktiv()`), schweigen die lokalen
 * Mitteilungen (`mitteilungen.ts`) - sonst kaeme alles doppelt. Scheitert sie
 * (keine Erlaubnis, kein Netz, 429/503), bleibt alles wie vorher: Die lokalen
 * Mitteilungen sind der Rueckfall.
 *
 * Der Server haelt die Wachen nur im Arbeitsspeicher; ein Deploy loescht sie.
 * Deshalb meldet die App die Reise bei jedem Zurueckkommen in den Vordergrund
 * erneut an - das ist idempotent.
 */

/** Hoechstens eine Anmeldung je 10 s - Reiterwechsel sollen nichts ausloesen. */
const DROSSEL_MS = 10_000

let token: string | null = null
let aktiv = false
/** Die Reise, die gerade gilt (auch wenn sie noch nicht angemeldet ist). */
let reise: ReiseAnmeldung | null = null
/** Die zuletzt angemeldete Reise als JSON - gleiche Reise = kein Aufruf. */
let angemeldet: string | null = null
let letzterAufruf = Number.NEGATIVE_INFINITY
let wartet: ReturnType<typeof setTimeout> | null = null
let horcht = false
const zuhoerer = new Set<() => void>()

/** `true`, solange der Server die Reise ueberwacht. */
export function pushAktiv(): boolean {
  return aktiv
}

/**
 * Ob die Erinnerung vor der Ankunft vom Server kommt. Ohne Ankunftszug in
 * der Anmeldung (Zug noch aus dem Reisetext) kennt die Wache keine Ankunft -
 * dann bleibt die lokale Erinnerung.
 */
export function erinnerungVomServer(): boolean {
  return aktiv && !!reise?.an
}

/** Meldet jede Aenderung von `pushAktiv`/`erinnerungVomServer` - die App plant die lokale Erinnerung dann neu. */
export function hoereAufPushStand(f: () => void): () => void {
  zuhoerer.add(f)
  return () => zuhoerer.delete(f)
}

function setzeAktiv(neu: boolean): void {
  const vorher = erinnerungVomServer()
  const warAktiv = aktiv
  aktiv = neu
  if (erinnerungVomServer() && !vorher) vergissErinnerung()
  if (warAktiv !== aktiv || vorher !== erinnerungVomServer()) for (const f of zuhoerer) f()
}

function zustaendig(): boolean {
  return istApp() && !vorfuehrungLaeuft()
}

// --- Diagnose fuer die Einstellungen (03.12.2026) ---
//
// Am iPhone kam keine Anmeldung beim Server an, und die App sagte nicht,
// warum: Jeder Fehler vor dem Senden wurde geschluckt, und ein Aufruf, auf den
// iOS nie antwortet, liess die Anmeldung still haengen. Jetzt steht der letzte
// Stand in den Einstellungen - nie mit dem Token.

/** So lange darf iOS fuer Erlaubnis pruefen und Token holen brauchen. */
const GRENZE_MS = 15_000
/** Die Erlaubnisfrage wartet auf eine Antwort im Systemdialog. */
const FRAGE_GRENZE_MS = 120_000

type Schritt = 'Erlaubnis prüfen' | 'Erlaubnis fragen' | 'Token holen'

export type PushDiagnose = { um: number } & (
  | { art: 'ruhe' | 'bereit' | 'aktiv' | 'reise-unvollstaendig' }
  | { art: 'erlaubnis'; wert: string }
  | { art: 'fehler'; schritt: Schritt; meldung: string }
  | { art: 'zeit'; schritt: Schritt }
  | { art: 'server'; grund: string }
)

type OhneZeit<T> = T extends unknown ? Omit<T, 'um'> : never

let diagnose: PushDiagnose = { art: 'ruhe', um: Date.now() }
const diagnoseHoerer = new Set<() => void>()

/** Der letzte Stand der Server-Mitteilungen - fuer die Einstellungen. */
export function pushDiagnose(): PushDiagnose {
  return diagnose
}

export function hoereAufPushDiagnose(f: () => void): () => void {
  diagnoseHoerer.add(f)
  return () => diagnoseHoerer.delete(f)
}

function setzeDiagnose(neu: OhneZeit<PushDiagnose>): void {
  diagnose = { ...neu, um: Date.now() } as PushDiagnose
  for (const f of diagnoseHoerer) f()
}

export function beschreibePushDiagnose(d: PushDiagnose): string {
  switch (d.art) {
    case 'ruhe':
      return 'Noch keine Reise angemeldet.'
    case 'bereit':
      return 'Bereit: Erlaubnis erteilt, Firebase-Token vorhanden.'
    case 'aktiv':
      return 'Reise angemeldet – der Server schickt die Mitteilungen.'
    case 'reise-unvollstaendig':
      return 'Reise lässt sich nicht anmelden (Zug noch nicht in der Tafel gefunden).'
    case 'erlaubnis':
      return `Keine Erlaubnis für Mitteilungen (iOS: ${d.wert}).`
    case 'fehler':
      return `Fehler bei „${d.schritt}“: ${d.meldung}`
    case 'zeit':
      return `Keine Antwort von iOS bei „${d.schritt}“ (${GRENZE_MS / 1000} s).`
    case 'server':
      return `Server hat abgelehnt: ${d.grund}`
  }
}

class Zeitueberschreitung extends Error {}

function mitGrenze<T>(arbeit: Promise<T>, ms: number): Promise<T> {
  let uhr: ReturnType<typeof setTimeout> | undefined
  const grenze = new Promise<never>((_, nein) => {
    uhr = setTimeout(() => nein(new Zeitueberschreitung()), ms)
  })
  return Promise.race([arbeit, grenze]).finally(() => clearTimeout(uhr))
}

function meldungAus(fehler: unknown): string {
  const text = fehler instanceof Error ? fehler.message : String(fehler)
  return text.slice(0, 160) || 'ohne Meldung'
}

/**
 * Erlaubnis (fragt einmal, solange noch nicht geantwortet) und Token - `null`
 * ohne. Wirft nie; warum es nicht ging, steht dann in `pushDiagnose()`.
 */
async function holeToken(): Promise<string | null> {
  let schritt: Schritt = 'Erlaubnis prüfen'
  try {
    let { receive } = await mitGrenze(FirebaseMessaging.checkPermissions(), GRENZE_MS)
    if (receive === 'prompt' || receive === 'prompt-with-rationale') {
      schritt = 'Erlaubnis fragen'
      ;({ receive } = await mitGrenze(FirebaseMessaging.requestPermissions(), FRAGE_GRENZE_MS))
    }
    if (receive !== 'granted') {
      setzeDiagnose({ art: 'erlaubnis', wert: receive })
      return null
    }
    schritt = 'Token holen'
    if (!token) token = (await mitGrenze(FirebaseMessaging.getToken(), GRENZE_MS)).token || null
    if (!token) {
      setzeDiagnose({ art: 'fehler', schritt, meldung: 'leeres Token' })
      return null
    }
    return token
  } catch (fehler) {
    setzeDiagnose(
      fehler instanceof Zeitueberschreitung ? { art: 'zeit', schritt } : { art: 'fehler', schritt, meldung: meldungAus(fehler) },
    )
    return null
  }
}

/** Knopf „Prüfen“ in den Einstellungen: Erlaubnis und Token, ohne etwas anzumelden. */
export async function pruefePush(): Promise<void> {
  if (!istApp()) return
  const t = await holeToken()
  if (t && !aktiv) setzeDiagnose({ art: 'bereit' })
}

function horcheEinmal(): void {
  if (horcht) return
  horcht = true
  // Ein neues Token (iOS vergibt es z. B. nach einer Neuinstallation neu)
  // kennt der Server noch nicht.
  FirebaseMessaging.addListener('tokenReceived', ({ token: neu }) => {
    token = neu
    if (reise) void melde(true)
  }).catch(() => undefined)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && reise) void melde(true)
  })
}

/** `immer`: auch dieselbe Reise und ohne Drossel (Vordergrund, neues Token). */
async function melde(immer: boolean): Promise<void> {
  const jetzt = reise
  if (!jetzt) return
  const json = JSON.stringify(jetzt)
  if (!immer && json === angemeldet) return
  letzterAufruf = Date.now()
  angemeldet = json
  try {
    const t = await holeToken()
    if (!t) {
      angemeldet = null
      return setzeAktiv(false)
    }
    const antwort = await meldeReiseAn(t, 'ios', jetzt)
    // Waehrend der Anfrage beendet oder durch eine ANDERE Reise ersetzt: Das
    // Ergebnis gilt nicht mehr. Nach Inhalt verglichen, nicht nach Objekt -
    // die App meldet bei jedem Reiterwechsel dieselbe Reise als neues Objekt.
    if (!reise || JSON.stringify(reise) !== json) return
    if (antwort.ergebnis === 'ok') {
      setzeDiagnose({ art: 'aktiv' })
    } else {
      angemeldet = null
      setzeDiagnose({ art: 'server', grund: antwort.grund })
    }
    setzeAktiv(antwort.ergebnis === 'ok')
  } catch (fehler) {
    angemeldet = null
    setzeDiagnose({ art: 'fehler', schritt: 'Token holen', meldung: meldungAus(fehler) })
    setzeAktiv(false)
  }
}

/**
 * Bei jeder Aenderung der Reise aufrufen. Gedrosselt: Liegt die letzte
 * Anmeldung keine 10 s zurueck, wartet die neue bis dahin. `null` = die
 * Reise laesst sich (nicht mehr) anmelden; eine bestehende Wache endet.
 */
export function meldeAnWennNoetig(neu: ReiseAnmeldung | null): void {
  if (!zustaendig()) return
  if (!neu) {
    if (reise || aktiv) void meldeAbUndVergiss()
    setzeDiagnose({ art: 'reise-unvollstaendig' })
    return
  }
  horcheEinmal()
  reise = neu
  if (JSON.stringify(neu) === angemeldet) return
  if (wartet) clearTimeout(wartet)
  const rest = letzterAufruf + DROSSEL_MS - Date.now()
  if (rest <= 0) {
    wartet = null
    void melde(false)
    return
  }
  wartet = setTimeout(() => {
    wartet = null
    void melde(false)
  }, rest)
}

/** Reiseende: Wache beim Server beenden, lokal alles vergessen. */
export async function meldeAbUndVergiss(): Promise<void> {
  if (wartet) clearTimeout(wartet)
  wartet = null
  const warAngemeldet = angemeldet !== null || aktiv
  reise = null
  angemeldet = null
  setzeAktiv(false)
  setzeDiagnose({ art: 'ruhe' })
  if (token && warAngemeldet) await meldeReiseAb(token)
}

// --- Nachtragen und Antippen (Konzept Mitteilungen 6.2, Entscheidung A) ---

/** Eine Server-Mitteilung, angetippt oder noch im Mitteilungszentrum. */
export interface ZugestellteMeldung {
  /** Das Ereignis fuer die Meldungsliste - `null` bei Rot und Erinnerung (die stehen schon auf der Uebersicht). */
  ereignis: LiveEreignis | null
  /** `art` aus den Daten (`gleis-ab`, `rot`, ...). */
  art: string
  /** Angetippte Aktion; fehlt beim Antippen der Mitteilung selbst. */
  aktion?: 'weg' | 'oeffnen'
  /** Der Anschluss faellt aus: Die Aktion heisst dann „Andere Verbindung waehlen“. */
  verbindung: boolean
}

const TYP_ZU_ART: Record<string, LiveEreignis['typ']> = { zeit: 'verspaetung', gleis: 'gleiswechsel', ausfall: 'ausfall' }

const text = (x: unknown): string | undefined => (typeof x === 'string' && x !== '' ? x : undefined)

/**
 * Macht aus den `data` einer Mitteilung (`mitteilungsDaten` im Backend) ein
 * `LiveEreignis` - so, als waere es ueber den Live-Strom gekommen.
 */
export function ereignisAusDaten(daten: Record<string, unknown>): LiveEreignis | null {
  const art = text(daten.art)
  const zug = text(daten.zug)
  const treffer = art && /^(zeit|gleis|ausfall)-(an|ab)$/.exec(art)
  if (!treffer || !zug) return null
  const alt = text(daten.alt)
  const neu = text(daten.neu)
  return {
    typ: TYP_ZU_ART[treffer[1]],
    zug,
    seite: treffer[2] as 'an' | 'ab',
    ...(alt ? { alt } : {}),
    ...(neu ? { neu } : {}),
    zeitstempel: new Date().toISOString(),
  }
}

function alsMeldung(daten: unknown, aktion?: 'weg' | 'oeffnen'): ZugestellteMeldung | null {
  if (typeof daten !== 'object' || daten === null) return null
  const d = daten as Record<string, unknown>
  const art = text(d.art)
  // Nur unsere: Fremdes traegt kein Reiseereignis.
  if (!art || !/^(rot|erinnerung|(zeit|gleis|ausfall)-(an|ab))$/.test(art)) return null
  return { ereignis: ereignisAusDaten(d), art, ...(aktion ? { aktion } : {}), verbindung: d.aktion === 'verbindung' }
}

/** Antippen einer Mitteilung oder einer ihrer Aktionen. Wegwischen zaehlt nicht. */
export function hoereAufAntippen(f: (m: ZugestellteMeldung) => void): () => void {
  if (!istApp()) return () => undefined
  let weg: (() => void) | null = null
  let beendet = false
  FirebaseMessaging.addListener('notificationActionPerformed', ({ actionId, notification }) => {
    if (actionId === 'dismiss') return
    const aktion = actionId === 'weg' || actionId === 'oeffnen' ? actionId : undefined
    const m = alsMeldung(notification.data, aktion)
    if (m) f(m)
  })
    .then((h) => {
      weg = () => void h.remove()
      if (beendet) weg()
    })
    .catch(() => undefined)
  return () => {
    beendet = true
    weg?.()
  }
}

/**
 * Was noch im Mitteilungszentrum liegt - beim Oeffnen ohne Antippen. Raeumt
 * es danach: Was in der App steht, braucht dort niemand mehr.
 */
export async function holeZugestellte(): Promise<ZugestellteMeldung[]> {
  if (!istApp()) return []
  try {
    const { notifications } = await FirebaseMessaging.getDeliveredNotifications()
    const liste = notifications.map((n) => alsMeldung(n.data)).filter((m): m is ZugestellteMeldung => m !== null)
    if (liste.length > 0) await FirebaseMessaging.removeAllDeliveredNotifications()
    return liste
  } catch {
    return []
  }
}
