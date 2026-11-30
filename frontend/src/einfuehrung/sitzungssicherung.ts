import { SCHLUESSEL as ENTWURF_SCHLUESSEL } from '../sitzung/eingabespeicher'
import { REISE_SCHLUESSEL, reiseAblage } from '../sitzung/reisespeicher'

/**
 * Was der Nutzer vor der Einführungstour im Sitzungsspeicher hatte - roh, so
 * wie es dort stand. `null` heißt: Der Eintrag fehlte.
 *
 * Roh und nicht über `lies()`: Ein Entwurf, den die Speichermodule nicht
 * lesen können (ältere Fassung, zu alte Reise), wäre sonst nach der Tour
 * gelöscht, obwohl die Tour ihn gar nicht angefasst haben sollte.
 */
export interface Sicherung {
  eintraege: Record<string, string | null>
}

/** Wie in den Speichermodulen: Schon der Zugriff kann werfen (Safari privat). */
function sitzungsspeicher(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/**
 * Je Schlüssel die Ablage, in der das Speichermodul ihn führt. Die Reise
 * liegt in der App im localStorage (`reiseAblage`, seit 30.11.2026).
 */
const ABLAGEN: Record<string, () => Storage | null> = {
  [ENTWURF_SCHLUESSEL]: sitzungsspeicher,
  [REISE_SCHLUESSEL]: reiseAblage,
}

export function sichere(): Sicherung {
  const eintraege: Record<string, string | null> = {}
  for (const [schluessel, ablage] of Object.entries(ABLAGEN)) {
    try {
      eintraege[schluessel] = ablage()?.getItem(schluessel) ?? null
    } catch {
      eintraege[schluessel] = null
    }
  }
  return { eintraege }
}

export function stelleWiederHer(sicherung: Sicherung): void {
  for (const [schluessel, wert] of Object.entries(sicherung.eintraege)) {
    try {
      const s = ABLAGEN[schluessel]?.()
      if (!s) continue
      if (wert === null) s.removeItem(schluessel)
      else s.setItem(schluessel, wert)
    } catch {
      // Gesperrter Speicher: Dann hat auch die Tour nichts hineingeschrieben.
    }
  }
}
