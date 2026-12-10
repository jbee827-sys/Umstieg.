import { describe, expect, it } from 'vitest'

/*
 * Wache fuer vitest.config.ts: Die Tests setzen deutsche Ortszeit voraus
 * (Tafelzeiten „HH:MM“ gegen die lokale Uhr). Faellt `process.env.TZ` dort
 * weg, scheitert dieser Test mit klarer Ursache - statt drei Eingabe-Tests,
 * die nur auf Rechnern ausserhalb Deutschlands und in GitHub Actions (UTC)
 * den Zug nicht finden.
 */
describe('Testumgebung', () => {
  it('rechnet in deutscher Ortszeit, auch auf einem UTC-Laeufer', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Berlin')
    // Winter MEZ (+1), Sommer MESZ (+2)
    expect(new Date('2026-12-10T12:00:00Z').getHours()).toBe(13)
    expect(new Date('2026-07-10T12:00:00Z').getHours()).toBe(14)
  })
})
