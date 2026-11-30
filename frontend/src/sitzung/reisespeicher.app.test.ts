import { beforeEach, describe, expect, it, vi } from 'vitest'

const umgebung = vi.hoisted(() => ({ app: true }))
vi.mock('../plattform/istApp', () => ({ istApp: () => umgebung.app }))

const { REISE_HOECHSTALTER_MS, REISE_SCHLUESSEL, leereReise, liesReise, reiseAblage, schreibeReise } =
  await import('./reisespeicher')
type Reise = import('./reisespeicher').Reise

const REISE: Reise = {
  werte: {
    eva: '8010205',
    bahnhofName: 'Leipzig Hbf',
    gleisAn: '6',
    gleisAb: '16',
    wagenAn: '',
    wagenAb: '',
    profil: 'normal',
    variante: 'schnellste',
    abschnitt: 'mitte',
  },
  route: { stufe: 1, schritte: [{ text: 'Über den Bahnhofskopf', typ: 'eben' }], gehzeitSek: 354, hinweise: [] },
  variante: 'schnellste',
  standort: 'mitte',
  gehzeiten: { 'schnellste|mitte': 354 },
  meldungen: [],
  versatz: 0,
}

/**
 * Julian, 30.11.2026: In der App bleibt die Reise gespeichert, bis
 * „Angekommen" - auch wenn iOS die App beendet hat. Sonst oeffnete das
 * Antippen einer Mitteilung eine leere Eingabe statt der Reise.
 */
describe('reisespeicher in der App', () => {
  beforeEach(() => {
    umgebung.app = true
    localStorage.clear()
    sessionStorage.clear()
  })

  it('legt die Reise im localStorage ab, nicht im sessionStorage', () => {
    schreibeReise(REISE)
    expect(localStorage.getItem(REISE_SCHLUESSEL)).not.toBeNull()
    expect(sessionStorage.getItem(REISE_SCHLUESSEL)).toBeNull()
    expect(liesReise()).toEqual(REISE)
  })

  it('ueberlebt das Leeren des Sitzungsspeichers (iOS beendet die App)', () => {
    schreibeReise(REISE)
    sessionStorage.clear()
    expect(liesReise()).toEqual(REISE)
  })

  it('„Angekommen" loescht sie', () => {
    schreibeReise(REISE)
    leereReise()
    expect(localStorage.getItem(REISE_SCHLUESSEL)).toBeNull()
  })

  it('eine zu alte Reise wird nicht nur ignoriert, sondern geloescht', () => {
    schreibeReise(REISE, 0)
    expect(liesReise(REISE_HOECHSTALTER_MS + 1)).toBeNull()
    expect(localStorage.getItem(REISE_SCHLUESSEL)).toBeNull()
  })

  it('die Einfuehrungstour stellt die Reise im localStorage wieder her', async () => {
    const { sichere, stelleWiederHer } = await import('../einfuehrung/sitzungssicherung')
    localStorage.setItem(REISE_SCHLUESSEL, '{"reise":"vom Nutzer"}')
    const sicherung = sichere()
    localStorage.setItem(REISE_SCHLUESSEL, '{"reise":"der Tour"}')
    stelleWiederHer(sicherung)
    expect(localStorage.getItem(REISE_SCHLUESSEL)).toBe('{"reise":"vom Nutzer"}')
  })

  it('die Ablage fuer die Tour-Sicherung ist dieselbe', () => {
    expect(reiseAblage()).toBe(localStorage)
    umgebung.app = false
    expect(reiseAblage()).toBe(sessionStorage)
  })
})
