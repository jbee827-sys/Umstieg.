import { describe, it, expect } from 'vitest'
import {
  berlinMinuten,
  fahrplanZeitpunkt,
  fahrplanZeitpunktNeben,
  uhrzeit,
  uhrzeitAnzeige,
  zeigeZeit,
} from './zeit'

describe('uhrzeit', () => {
  it('deutsche Ortszeit, auch wenn der Rechner anders steht', () => {
    expect(uhrzeit('2026-10-16T14:28:00Z')).toBe('16:28')
    expect(uhrzeit('2026-11-16T14:28:00Z')).toBe('15:28')
  })
  it('kaputter Wert ergibt leeren Text', () => expect(uhrzeit('bald')).toBe(''))
})

/**
 * Umstieg kennt nur deutsche Bahnhöfe: Fahrplanzeiten „HH:MM“ sind deutsche
 * Ortszeit. Gerechnet wird deshalb über echte Zeitpunkte, unabhängig von der
 * Uhr des Geräts; angezeigt wird die Uhrzeit des Geräts (Julian, 10.12.2026).
 * Alle Fälle hier nennen ihre Zone ausdrücklich - die Tests laufen in
 * deutscher Zeit (vitest.config.ts), das Gerät eines Reisenden nicht immer.
 */
const WINTER = new Date('2026-12-10T13:00:00Z') // Berlin 14:00 MEZ
const SOMMER = new Date('2026-07-01T12:00:00Z') // Berlin 14:00 MESZ

describe('berlinMinuten', () => {
  it('liest die deutsche Uhr, nicht die des Geräts', () => {
    expect(berlinMinuten(WINTER)).toBe(14 * 60)
    expect(berlinMinuten(SOMMER)).toBe(14 * 60)
  })
})

describe('fahrplanZeitpunkt', () => {
  it('macht aus der deutschen Fahrplanzeit den echten Zeitpunkt', () => {
    expect(fahrplanZeitpunkt('14:10', WINTER.getTime()).toISOString()).toBe('2026-12-10T13:10:00.000Z')
    expect(fahrplanZeitpunkt('14:10', SOMMER.getTime()).toISOString()).toBe('2026-07-01T12:10:00.000Z')
  })

  it('lässt eine gerade vergangene Zeit heute', () => {
    expect(fahrplanZeitpunkt('13:30', WINTER.getTime()).toISOString()).toBe('2026-12-10T12:30:00.000Z')
  })

  it('legt eine frühe Zeit kurz vor Mitternacht auf morgen', () => {
    const spaet = new Date('2026-12-10T22:50:00Z') // Berlin 23:50
    expect(fahrplanZeitpunkt('00:20', spaet.getTime()).toISOString()).toBe('2026-12-10T23:20:00.000Z')
  })

  it('schneidet die Sekunden von jetzt ab', () => {
    const krumm = new Date('2026-12-10T13:00:37.500Z')
    expect(fahrplanZeitpunkt('14:00', krumm.getTime()).toISOString()).toBe('2026-12-10T13:00:00.000Z')
  })

  it('gibt bei Unlesbarem einen ungültigen Zeitpunkt', () => {
    expect(Number.isNaN(fahrplanZeitpunkt('bald', WINTER.getTime()).getTime())).toBe(true)
  })
})

describe('fahrplanZeitpunktNeben', () => {
  it('legt die Ankunft an den Tag der Abfahrt', () => {
    const abfahrt = new Date('2026-12-10T13:10:00Z') // 14:10
    expect(fahrplanZeitpunktNeben('14:02', abfahrt).toISOString()).toBe('2026-12-10T13:02:00.000Z')
  })

  it('nimmt über Mitternacht den Vortag', () => {
    const abfahrt = new Date('2026-12-10T23:10:00Z') // 00:10 am 11.12.
    expect(fahrplanZeitpunktNeben('23:58', abfahrt).toISOString()).toBe('2026-12-10T22:58:00.000Z')
  })
})

describe('zeigeZeit', () => {
  it('zeigt in Deutschland die Fahrplanzeit unverändert', () => {
    expect(zeigeZeit('14:10', WINTER.getTime(), 'Europe/Berlin')).toBe('14:10')
  })

  it('rechnet auf die Uhr des Geräts um, wenn es nicht auf deutscher Zeit steht', () => {
    expect(zeigeZeit('14:10', WINTER.getTime(), 'Europe/Lisbon')).toBe('13:10')
    expect(zeigeZeit('14:10', WINTER.getTime(), 'America/New_York')).toBe('08:10')
    expect(zeigeZeit('14:10', SOMMER.getTime(), 'Europe/London')).toBe('13:10')
  })

  it('lässt Unlesbares stehen', () => {
    expect(zeigeZeit('heute', WINTER.getTime(), 'Europe/Lisbon')).toBe('heute')
  })
})

describe('uhrzeitAnzeige', () => {
  it('zeigt einen Zeitpunkt in der Uhrzeit des Geräts', () => {
    expect(uhrzeitAnzeige('2026-12-10T13:10:00Z', 'Europe/Berlin')).toBe('14:10')
    expect(uhrzeitAnzeige('2026-12-10T13:10:00Z', 'Europe/Lisbon')).toBe('13:10')
  })

  it('kaputter Wert ergibt leeren Text', () => expect(uhrzeitAnzeige('bald', 'Europe/Berlin')).toBe(''))
})
