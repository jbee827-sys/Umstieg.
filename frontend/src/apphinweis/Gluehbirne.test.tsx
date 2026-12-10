import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Gluehbirne } from './Gluehbirne'
import { istApp } from '../plattform/istApp'

/**
 * Hinweis auf die App (Entwurf vom 06.12.2026, Design-Leinwand
 * „Umstieg – App-Store-Glühbirne“): eine Glühbirne unter dem „i“ im Kopf der
 * Eingabe. Leuchtet, bis man die Sprechblase einmal geöffnet und wieder
 * geschlossen hat - danach 20 % kleiner und ohne Leuchten, auch beim
 * nächsten Besuch.
 *
 * Seit dem zweiten Tag (Julian, 06.12.2026) nur noch in der Eingabe und im
 * Kopf selbst: Vorher lag sie fest über jeder Seite und blieb stehen,
 * während der Rollbereich mit dem „i“ weiterrollte.
 */
vi.mock('../plattform/istApp', () => ({ istApp: vi.fn(() => false) }))

const SCHLUESSEL = 'umstieg.appHinweis'
const knopf = () => screen.getByRole('button', { name: 'Neu: Umstieg als App' })
const HINWEIS = 'Umstieg gibt es jetzt auch als App im AppStore'
// Der Satz ist durch den Link auf „Umstieg“ zweigeteilt (10.12.2026) -
// getByText fände ihn nicht mehr als Ganzes.
const satz = () => document.querySelector('.gluehbirne-blase p')

afterEach(() => {
  localStorage.clear()
  vi.mocked(istApp).mockReturnValue(false)
})

describe('Gluehbirne', () => {
  it('leuchtet beim ersten Besuch, die Blase ist zu', () => {
    render(<Gluehbirne />)
    expect(knopf().dataset.zustand).toBe('neu')
    expect(knopf().getAttribute('aria-expanded')).toBe('false')
    expect(satz()).toBeNull()
  })

  it('öffnet beim Tippen die Sprechblase mit dem Hinweis', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf())
    expect(satz()?.textContent).toBe(HINWEIS)
    expect(knopf().getAttribute('aria-expanded')).toBe('true')
    expect(knopf().dataset.zustand).toBe('neu')
  })

  it('führt mit dem Wort „Umstieg“ zum Eintrag im App Store', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf())
    const link = screen.getByRole('link', { name: 'Umstieg' })
    expect(link.getAttribute('href')).toBe('https://apps.apple.com/de/app/umstieg/id6829508658')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link.closest('.gluehbirne-blase p')).toBe(satz())
  })

  it('schließt sie beim zweiten Tippen und leuchtet danach nicht mehr', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf())
    await userEvent.click(knopf())
    expect(satz()).toBeNull()
    expect(knopf().getAttribute('aria-expanded')).toBe('false')
    expect(knopf().dataset.zustand).toBe('gesehen')
  })

  it('merkt sich erst das Schließen - vorher liegt nichts im Speicher', async () => {
    render(<Gluehbirne />)
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
    await userEvent.click(knopf())
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
    await userEvent.click(knopf())
    expect(localStorage.getItem(SCHLUESSEL)).toBe('gesehen')
  })

  it('beginnt beim nächsten Besuch klein und ohne Leuchten', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    render(<Gluehbirne />)
    expect(knopf().dataset.zustand).toBe('gesehen')
  })

  it('öffnet die Blase auch danach noch, bleibt dabei klein', async () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    render(<Gluehbirne />)
    await userEvent.click(knopf())
    expect(satz()?.textContent).toBe(HINWEIS)
    expect(knopf().dataset.zustand).toBe('gesehen')
  })

  it('verknüpft Knopf und Blase für Screenreader', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf())
    const blase = satz()?.closest('.gluehbirne-blase')
    expect(blase?.id).toBeTruthy()
    expect(knopf().getAttribute('aria-controls')).toBe(blase?.id)
  })

  it('erscheint nicht in der App selbst', () => {
    vi.mocked(istApp).mockReturnValue(true)
    render(<Gluehbirne />)
    expect(screen.queryByRole('button', { name: 'Neu: Umstieg als App' })).toBeNull()
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', async () => {
    const lesen = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt')
    })
    const schreiben = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt')
    })
    try {
      render(<Gluehbirne />)
      expect(knopf().dataset.zustand).toBe('neu')
      await userEvent.click(knopf())
      await userEvent.click(knopf())
      expect(knopf().dataset.zustand).toBe('gesehen')
    } finally {
      lesen.mockRestore()
      schreiben.mockRestore()
    }
  })
})

describe('gluehbirne.css', () => {
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'gluehbirne.css'), 'utf8')

  it('zeichnet die Linien in Schriftfarbe - schwarz im Hellen, weiß im Dunkeln', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*color:\s*var\(--color-text\)/)
  })

  // Sie hängt im Kopf (position: relative) unter dem „i“ und rollt mit ihm.
  it('sitzt im Kopf, nicht fest über der Seite', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*position:\s*absolute/)
    expect(css).not.toMatch(/position:\s*fixed/)
  })

  it('hält das Glimmen bei reduzierter Bewegung an', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(block).toMatch(/animation:\s*none/)
  })

  // Eingabe und Bahnhofsseiten nutzen dieselbe Birne an anderer Stelle: Die
  // Lage kommt aus zwei Werten, die Blase richtet sich danach.
  it('liest die Lage aus --gluehbirne-oben und --gluehbirne-rechts', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*top:\s*var\(--gluehbirne-oben,\s*53px\)/)
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*right:\s*var\(--gluehbirne-rechts,\s*-7px\)/)
    expect(css).toMatch(/\.gluehbirne-blase\s*\{[^}]*top:\s*calc\(var\(--gluehbirne-oben,\s*53px\) \+ 54px\)/)
  })

  it('unterstreicht den Link in der Blase, in Schriftfarbe', () => {
    expect(css).toMatch(/\.gluehbirne-blase a\s*\{[^}]*color:\s*inherit/)
    expect(css).toMatch(/\.gluehbirne-blase a\s*\{[^}]*text-decoration:\s*underline/)
  })

  it('wird im gesehenen Zustand 20 % kleiner', () => {
    expect(css).toMatch(/\.gluehbirne-knopf svg\s*\{[^}]*width:\s*40px/)
    expect(css).toMatch(/\[data-zustand='gesehen'\] svg\s*\{[^}]*width:\s*32px/)
  })
})
