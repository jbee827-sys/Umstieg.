import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Testband } from './Testband'

/**
 * Test-Umgebung für Version 2.0 (Konzept V2.0.0/10-test-umgebung.md): Wer die
 * Testadresse oder einen TestFlight-Testbau öffnet, soll nie glauben, er sei
 * in der echten App. Das Band erscheint nur mit VITE_UMGEBUNG=test.
 */
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Testband', () => {
  it('erscheint in der Test-Umgebung', () => {
    vi.stubEnv('VITE_UMGEBUNG', 'test')
    render(<Testband />)
    expect(screen.getByRole('status').textContent).toBe('Testumgebung – nicht die echte App')
  })

  it('fehlt in der Produktion', () => {
    vi.stubEnv('VITE_UMGEBUNG', '')
    const { container } = render(<Testband />)
    expect(container.innerHTML).toBe('')
  })

  it('fehlt bei jedem anderen Wert', () => {
    vi.stubEnv('VITE_UMGEBUNG', 'produktion')
    const { container } = render(<Testband />)
    expect(container.innerHTML).toBe('')
  })
})

describe('testband.css', () => {
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'testband.css'), 'utf8')

  // Fest oben und ohne Platz im Layout: Es soll keine Seite verschieben, die
  // in der Test-Umgebung geprüft wird.
  it('liegt fest über der Seite und fängt keine Berührung ab', () => {
    expect(css).toMatch(/\.testband\s*\{[^}]*position:\s*fixed/)
    expect(css).toMatch(/\.testband\s*\{[^}]*pointer-events:\s*none/)
  })

  it('hält den sicheren Bereich oben frei (iPhone)', () => {
    expect(css).toMatch(/\.testband\s*\{[^}]*env\(safe-area-inset-top/)
  })

  // DESIGN.md: Warnung in Bernstein mit tintenschwarzer Schrift (6,2:1).
  it('trägt Bernstein mit tintenschwarzer Schrift', () => {
    expect(css).toMatch(/\.testband\s*\{[^}]*background:\s*#e08a00/)
    expect(css).toMatch(/\.testband\s*\{[^}]*color:\s*#201e1d/)
  })
})
