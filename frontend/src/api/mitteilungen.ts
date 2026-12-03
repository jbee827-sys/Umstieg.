import { apiUrl } from './basis'

/**
 * Mitteilungen ueber Firebase (Konzept Mitteilungen 6.1/6.2): meldet die
 * laufende Reise beim Server an und ab. Der Server haelt eine Reisewache je
 * Geraetetoken und schickt die Mitteilungen auch dann, wenn iOS die App
 * laengst angehalten hat.
 *
 * Bewusst `fetch` statt `holeApi`: Das kennt nur GET und den Vorschalter der
 * Einfuehrungstour - und eine Vorfuehrung darf keine Wache anlegen.
 */

/** Spiegel von `ReiseAnmeldung` in backend/src/core/reisewache.ts. */
export interface ZugDerReise {
  /** Tafelschluessel: DB `zug` („RE 3352“) bzw. Haltestellenpfad `fahrtId` */
  name: string
  /** Linie („RE 3“, „Bus 245“); fehlt beim Fernverkehr */
  anzeige?: string
  /** ISO */
  soll: string
  /** ISO, wenn bei der Anmeldung schon abweichend */
  ist?: string
  gleis: string
  /** Ziel (Anschluss) bzw. Herkunft (Ankunft) */
  richtung: string
}

export interface Halt {
  id: string
  lat: number
  lon: number
}

export type WachOrt = { pfad: 'bahnhof'; eva: string } | { pfad: 'haltestelle'; an: Halt; ab: Halt }

export interface ReiseAnmeldung {
  ort: WachOrt
  bahnhofName: string
  haltWort: 'Gleis' | 'Steig'
  an?: ZugDerReise
  ab: ZugDerReise
  gehzeitSek: number
}

/**
 * 'abgelehnt' = jede Antwort ausser 204, auch kein Netz - die App bleibt dann
 * lokal. `grund` fuer die Diagnose in den Einstellungen: „HTTP 503 voll“,
 * „HTTP 502“, „kein Netz“.
 */
export type Anmeldeergebnis = { ergebnis: 'ok' } | { ergebnis: 'abgelehnt'; grund: string }

const REISE = '/api/mitteilungen/reise'
const JSON_KOPF = { 'content-type': 'application/json' }

export async function meldeReiseAn(token: string, plattform: 'ios', reise: ReiseAnmeldung): Promise<Anmeldeergebnis> {
  let antwort: Response
  try {
    antwort = await fetch(apiUrl(REISE), {
      method: 'PUT',
      headers: JSON_KOPF,
      body: JSON.stringify({ token, plattform, reise }),
    })
  } catch {
    return { ergebnis: 'abgelehnt', grund: 'kein Netz' }
  }
  if (antwort.status === 204) return { ergebnis: 'ok' }
  const body = (await antwort.json().catch(() => null)) as { fehler?: unknown } | null
  const fehler = typeof body?.fehler === 'string' ? ` ${body.fehler.slice(0, 40)}` : ''
  return { ergebnis: 'abgelehnt', grund: `HTTP ${antwort.status}${fehler}` }
}

/** Wirft nie: Scheitert das Abmelden, endet die Wache spaetestens nach der Abfahrt von selbst. */
export async function meldeReiseAb(token: string): Promise<void> {
  try {
    await fetch(apiUrl(REISE), { method: 'DELETE', headers: JSON_KOPF, body: JSON.stringify({ token }) })
  } catch {
    // siehe oben
  }
}
