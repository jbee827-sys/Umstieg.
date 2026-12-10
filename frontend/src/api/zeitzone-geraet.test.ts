import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { meldungsText } from '../navigation/meldung'
import { gruppiereTafel } from './tafelauswahl'
import { abfahrtUm, ankunftUm } from '../navigation/ampel'
import { ersatzFahrt } from '../ort/bahnhofsumfeld'
import { zeigeZeit } from './zeit'
import type { Ort, TafelEintrag } from './typen'

/**
 * Ein Handy, das nicht auf deutscher Zeit steht (Reisende aus dem Ausland,
 * Planung von zu Hause): Die Fahrplanzeiten der DB sind deutsche Ortszeit.
 * Rechnungen dürfen davon nicht abhängen, die Anzeige folgt dem Gerät
 * (Julian, 10.12.2026). Bis dahin lagen Zugauswahl und Ampel um die
 * Zeitdifferenz daneben.
 *
 * Die Tests laufen sonst in deutscher Zeit (vitest.config.ts); hier wird die
 * Zone des „Geräts“ für jeden Fall umgestellt und danach zurückgesetzt.
 */
const DEUTSCH = 'Europe/Berlin'
let vorher: string | undefined

beforeEach(() => {
  vorher = process.env.TZ
  process.env.TZ = 'America/New_York'
})

afterEach(() => {
  process.env.TZ = vorher ?? DEUTSCH
})

// 10.12.2026, 14:00 in Berlin = 08:00 in New York
const JETZT = new Date('2026-12-10T13:00:00Z')

describe('Gerät auf New-York-Zeit', () => {
  it('stellt die Zone für diesen Test wirklich um', () => {
    expect(JETZT.getHours()).toBe(8)
  })

  it('findet den Zug in 10 Minuten im Zeitfenster der Zugauswahl', () => {
    const re: TafelEintrag = { zug: 'RE 2', zeitSoll: '14:10', gleisSoll: '4', ziel: 'Kassel' }
    const spaeter: TafelEintrag = { zug: 'RE 5', zeitSoll: '16:30', gleisSoll: '5', ziel: 'Gießen' }
    const bloecke = gruppiereTafel([re, spaeter], JETZT)
    expect(bloecke.flatMap((b) => b.eintraege.map((e) => e.zug))).toEqual(['RE 2'])
  })

  it('rechnet die Ampel mit dem echten Abfahrtszeitpunkt', () => {
    const abfahrt = abfahrtUm('14:10', JETZT.getTime())
    expect(abfahrt.toISOString()).toBe('2026-12-10T13:10:00.000Z')
    expect(ankunftUm('14:02', abfahrt).toISOString()).toBe('2026-12-10T13:02:00.000Z')
  })

  it('setzt den DB-Zug als Fahrt mit dem richtigen Zeitpunkt ein', () => {
    const bahnhof = { name: 'Kassel Hbf', lat: 51.3, lon: 9.5, eva: '8000193' } as Ort
    const zug: TafelEintrag = { zug: 'ICE 5', zeitSoll: '14:30', zeitIst: '14:35', gleisSoll: '7', ziel: 'München' }
    const fahrt = ersatzFahrt(zug, bahnhof, JETZT)
    expect(fahrt.zeitSoll).toBe('2026-12-10T13:30:00.000Z')
    expect(fahrt.zeitIst).toBe('2026-12-10T13:35:00.000Z')
  })

  it('zeigt die Fahrplanzeit in der Uhrzeit des Geräts', () => {
    expect(zeigeZeit('14:10', JETZT.getTime())).toBe('08:10')
  })

  it('nennt eine neue Abfahrtszeit in der Uhrzeit des Geräts, ein neues Gleis unverändert', () => {
    vi.useFakeTimers({ now: JETZT, toFake: ['Date'] })
    try {
      const zeit = meldungsText({ typ: 'verspaetung', zug: 'RE 2', seite: 'ab', alt: '14:10', neu: '14:25', zeitstempel: JETZT.toISOString() })
      expect(zeit.text).toBe('RE 2 fährt um 08:25 statt 08:10.')
      const gleis = meldungsText({ typ: 'gleiswechsel', zug: 'RE 2', seite: 'ab', alt: '4', neu: '5', zeitstempel: JETZT.toISOString() })
      expect(gleis.text).toBe('RE 2 fährt heute von Gleis 5 statt 4.')
    } finally {
      vi.useRealTimers()
    }
  })
})
