import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Eingabe } from './Eingabe'

/**
 * Diagnose der Server-Mitteilungen in den Einstellungen (03.12.2026): Am
 * iPhone kam keine Anmeldung beim Server an, und die App sagte nicht, warum.
 */
const umgebung = vi.hoisted(() => {
  const hoerer = new Set<() => void>()
  return {
    app: false,
    stand: { art: 'ruhe', um: new Date(2026, 11, 3, 20, 31).getTime() } as { art: string; um: number },
    hoerer,
    pruefe: vi.fn(),
  }
})
vi.mock('../plattform/istApp', () => ({ istApp: () => umgebung.app }))
vi.mock('../plattform/push', () => ({
  pushDiagnose: () => umgebung.stand,
  hoereAufPushDiagnose: (f: () => void) => {
    umgebung.hoerer.add(f)
    return () => umgebung.hoerer.delete(f)
  },
  beschreibePushDiagnose: (d: { art: string }) => `Text für ${d.art}`,
  pruefePush: umgebung.pruefe,
}))
vi.mock('../api/client', () => ({ holeTafel: vi.fn() }))
vi.mock('../api/orte', () => ({ sucheOrte: vi.fn() }))
vi.mock('../api/haltestellen', () => ({ holeHaltestellenTafel: vi.fn() }))

afterEach(() => {
  umgebung.app = false
  umgebung.stand = { art: 'ruhe', um: new Date(2026, 11, 3, 20, 31).getTime() }
  vi.clearAllMocks()
})

const zeige = () => render(<Eingabe laden={false} fehler={null} onBerechnen={vi.fn()} />)

describe('Eingabe: Diagnose der Server-Mitteilungen', () => {
  it('gibt es im Browser nicht', () => {
    zeige()
    expect(screen.queryByRole('button', { name: 'Mitteilungen prüfen' })).toBeNull()
  })

  it('zeigt in der App den Stand mit Uhrzeit und folgt Aenderungen', () => {
    umgebung.app = true
    zeige()
    expect(screen.getByRole('status', { name: 'Mitteilungen vom Server' }).textContent).toBe('20:31 – Text für ruhe')
    act(() => {
      umgebung.stand = { art: 'aktiv', um: new Date(2026, 11, 3, 20, 35).getTime() }
      for (const f of umgebung.hoerer) f()
    })
    expect(screen.getByRole('status', { name: 'Mitteilungen vom Server' }).textContent).toBe('20:35 – Text für aktiv')
  })

  it('prueft auf Knopfdruck Erlaubnis und Token', async () => {
    umgebung.app = true
    umgebung.pruefe.mockResolvedValue(undefined)
    zeige()
    await userEvent.click(screen.getByRole('button', { name: 'Mitteilungen prüfen' }))
    expect(umgebung.pruefe).toHaveBeenCalledTimes(1)
  })
})
