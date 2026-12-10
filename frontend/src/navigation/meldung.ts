import type { LiveEreignis } from '../api/typen'
import { zeigeZeit } from '../api/zeit'

/** Text der Störmeldung – eigene Datei, damit die Komponente nur sich selbst exportiert. */
export function meldungsText(ereignis: LiveEreignis): { titel: string; text: string } {
  // Im Haltestellenpfad ist `zug` eine Fahrt-ID; zu lesen ist `anzeige`.
  const name = ereignis.anzeige ?? ereignis.zug
  const zug = name ? `${name} ` : ''
  if (ereignis.typ === 'ausfall') {
    return {
      titel: 'Fahrt fällt aus',
      text: `${name ?? 'Deine Fahrt'} fällt aus. Bitte eine andere Verbindung wählen.`,
    }
  }
  if (ereignis.typ === 'gleiswechsel') {
    // An Haltestellen heisst der Halt eines Busses Steig, der einer Bahn Gleis.
    const ort = ereignis.haltWort ?? 'Gleis'
    return {
      titel: `${ort}wechsel`,
      text: `${zug}fährt heute von ${ort} ${ereignis.neu} statt ${ereignis.alt}.`,
    }
  }
  // Neue Zeiten sind deutsche Fahrplanzeit - angezeigt in der des Geraets.
  const neu = anzeigeZeit(ereignis.neu)
  const alt = anzeigeZeit(ereignis.alt)
  if (ereignis.seite === 'an') {
    return {
      titel: 'Neue Ankunftszeit',
      text: `${zug}kommt um ${neu} statt ${alt} an.`,
    }
  }
  return {
    titel: 'Neue Abfahrtszeit',
    text: `${zug}fährt um ${neu} statt ${alt}.`,
  }
}

/**
 * Alte bzw. neue Angabe eines Ereignisses für die Anzeige: bei einer neuen
 * Zeit in der Uhrzeit des Geräts (api/zeit.ts), beim Gleiswechsel das Gleis.
 */
export function anzeigeWert(ereignis: LiveEreignis, wert: string | undefined): string | undefined {
  return ereignis.typ === 'verspaetung' ? anzeigeZeit(wert) : wert
}

function anzeigeZeit(hhmm: string | undefined): string | undefined {
  return hhmm ? zeigeZeit(hhmm) : hhmm
}

/** "2026-08-27T14:32:10.000Z" → "14:32" in Ortszeit. */
export function uhrzeit(iso: string): string {
  const zeitpunkt = new Date(iso)
  if (Number.isNaN(zeitpunkt.getTime())) return '–'
  return zeitpunkt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
}

/** Nur der Fernverkehr hat eine Wagenreihung mit Bahnsteigabschnitten. */
export function istFernverkehr(zug?: string): boolean {
  return /^(ICE|IC|EC|ECE)\b/i.test((zug ?? '').trim())
}
