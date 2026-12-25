import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppHinweisReise } from './AppHinweisReise'
import { istApp } from '../plattform/istApp'
import { vorfuehrungLaeuft } from '../einfuehrung/zustand'
import { diesesGeraet } from './zielgeraet'
import { UA } from '../testhilfen/geraete'
import { REISE_TEXT, REISE_TITEL, appStoreLink } from './texte'

/**
 * Hinweis auf die App in der Übersicht, nach einer berechneten Reise
 * (Spec 2026-12-14, Weg C): im Moment des Nutzens, mit dem Vorteil, den nur
 * die App hat - Mitteilungen auf dem Sperrbildschirm. Nur iOS, nicht in der
 * App, nicht in der Einführungstour, einmal je Sitzung.
 */
vi.mock('../plattform/istApp', () => ({ istApp: vi.fn(() => false) }))
vi.mock('../einfuehrung/zustand', () => ({ vorfuehrungLaeuft: vi.fn(() => false) }))
vi.mock('./zielgeraet', async (original) => ({
  ...(await original<typeof import('./zielgeraet')>()),
  diesesGeraet: vi.fn(),
}))

const SCHLUESSEL = 'umstieg.appHinweisReise'
const titel = () => screen.queryByText(REISE_TITEL)

beforeEach(() => {
  vi.mocked(diesesGeraet).mockReturnValue({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 })
})

afterEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  vi.mocked(istApp).mockReturnValue(false)
  vi.mocked(vorfuehrungLaeuft).mockReturnValue(false)
})

describe('AppHinweisReise', () => {
  it('nennt auf dem iPhone den Vorteil der App und verlinkt sichtbar zum App Store', () => {
    render(<AppHinweisReise />)
    expect(titel()).not.toBeNull()
    expect(screen.getByText(REISE_TEXT)).not.toBeNull()
    const link = screen.getByRole('link', { name: 'Kostenlos im App Store laden' })
    expect(link.getAttribute('href')).toBe(appStoreLink('uebersicht'))
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  // In Safari steht Apples Banner oben - der Hinweis hier sagt aber, WARUM
  // die App: Er erscheint auch dort.
  it('erscheint in Safari und in anderen Browsern auf dem iPhone', () => {
    render(<AppHinweisReise />)
    expect(titel()).not.toBeNull()
  })

  it.each([
    ['Android', UA.androidChrome],
    ['Windows', UA.windowsChrome],
  ])('erscheint nicht auf %s', (_name, ua) => {
    vi.mocked(diesesGeraet).mockReturnValue({ userAgent: ua, maxTouchPoints: 0 })
    render(<AppHinweisReise />)
    expect(titel()).toBeNull()
  })

  it('erscheint nicht in der App selbst', () => {
    vi.mocked(istApp).mockReturnValue(true)
    render(<AppHinweisReise />)
    expect(titel()).toBeNull()
  })

  it('erscheint nicht während der Einführungstour', () => {
    vi.mocked(vorfuehrungLaeuft).mockReturnValue(true)
    render(<AppHinweisReise />)
    expect(titel()).toBeNull()
  })

  it('verschwindet mit dem × und bleibt für die Sitzung weg', async () => {
    const { unmount } = render(<AppHinweisReise />)
    await userEvent.click(screen.getByRole('button', { name: 'Hinweis schließen' }))
    expect(titel()).toBeNull()
    expect(sessionStorage.getItem(SCHLUESSEL)).toBe('geschlossen')
    unmount()
    render(<AppHinweisReise />)
    expect(titel()).toBeNull()
  })

  it('legt vor dem Schließen nichts ab', () => {
    render(<AppHinweisReise />)
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.length).toBe(0)
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', async () => {
    const sperre = () => {
      throw new Error('gesperrt')
    }
    const spione = [
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(sperre),
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(sperre),
    ]
    try {
      render(<AppHinweisReise />)
      await userEvent.click(screen.getByRole('button', { name: 'Hinweis schließen' }))
      expect(titel()).toBeNull()
    } finally {
      for (const s of spione) s.mockRestore()
    }
  })
})

describe('app-hinweis-reise.css', () => {
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'app-hinweis-reise.css'), 'utf8')

  // DESIGN.md: Hinweise sind Tonflächen ohne Rahmen, Radius „mittel“.
  it('ist eine Tonfläche ohne Rahmen', () => {
    expect(css).toMatch(/\.app-hinweis-reise\s*\{[^}]*background:\s*var\(--color-surface\)/)
    expect(css).toMatch(/\.app-hinweis-reise\s*\{[^}]*border-radius:\s*var\(--radius-mittel\)/)
    expect(css).not.toMatch(/\.app-hinweis-reise\s*\{[^}]*border:\s*[1-9]/)
  })

  it('zeigt den Link blau und unterstrichen wie in der Glühbirne', () => {
    expect(css).toMatch(/\.app-hinweis-reise \.gluehbirne-link\s*\{[^}]*color:\s*#0b57d0/)
    expect(css).toMatch(/\.app-hinweis-reise \.gluehbirne-link\s*\{[^}]*text-decoration:\s*underline/)
  })
})
