import { describe, expect, it, vi } from 'vitest'
import { erzeugeRoutenSpeicher } from './routenSpeicher'
import type { RouteErgebnis, RouteParameter } from './typen'

/**
 * Routenspeicher (04.12.2026): Wer zwischen den Varianten hin- und
 * herschaltet, loeste bei jedem Tipp eine neue Anfrage aus - und lief nach
 * wenigen Tipps in die Grenze von 14 Routen je Minute (HTTP 429).
 */
const basis: RouteParameter = {
  eva: '8000085',
  gleisAn: '15',
  gleisAb: '10',
  profil: 'normal',
  variante: 'schnellste',
  abschnitt: 'mitte',
}

const route = (gehzeitSek: number) => ({ gehzeitSek }) as RouteErgebnis

describe('Routenspeicher', () => {
  it('merkt sich jede geholte Route und liefert sie ohne neue Anfrage', async () => {
    const hole = vi.fn().mockResolvedValue(route(240))
    const s = erzeugeRoutenSpeicher(hole)
    expect(s.gemerkt(basis)).toBeUndefined()
    expect(await s.hole(basis)).toEqual(route(240))
    expect(s.gemerkt({ ...basis })).toEqual(route(240))
    expect(hole).toHaveBeenCalledTimes(1)
  })

  it('unterscheidet nach jedem Parameter der Route', async () => {
    const hole = vi.fn().mockResolvedValue(route(240))
    const s = erzeugeRoutenSpeicher(hole)
    await s.hole(basis)
    expect(s.gemerkt({ ...basis, variante: 'barrierefrei' })).toBeUndefined()
    expect(s.gemerkt({ ...basis, abschnitt: 'anfang' })).toBeUndefined()
    expect(s.gemerkt({ ...basis, gleisAb: '11' })).toBeUndefined()
    expect(s.gemerkt({ ...basis, zugAn: 'ICE 852' })).toBeUndefined()
    expect(s.gemerkt({ ...basis, wagen: '3' })).toBeUndefined()
    expect(s.gemerkt({ ...basis, profil: 'langsam' })).toBeUndefined()
  })

  it('vergisst eine Route nach 5 Minuten - Aufzuege koennen inzwischen ausgefallen sein', async () => {
    let uhr = 0
    const s = erzeugeRoutenSpeicher(vi.fn().mockResolvedValue(route(240)), () => uhr)
    await s.hole(basis)
    uhr = 5 * 60_000 - 1
    expect(s.gemerkt(basis)).toBeDefined()
    uhr = 5 * 60_000
    expect(s.gemerkt(basis)).toBeUndefined()
  })

  it('merkt sich keinen Fehler', async () => {
    const hole = vi.fn().mockRejectedValue(new Error('429'))
    const s = erzeugeRoutenSpeicher(hole)
    await expect(s.hole(basis)).rejects.toThrow('429')
    expect(s.gemerkt(basis)).toBeUndefined()
  })

  it('leert sich fuer eine neue Reise', async () => {
    const s = erzeugeRoutenSpeicher(vi.fn().mockResolvedValue(route(240)))
    await s.hole(basis)
    s.leere()
    expect(s.gemerkt(basis)).toBeUndefined()
  })
})
