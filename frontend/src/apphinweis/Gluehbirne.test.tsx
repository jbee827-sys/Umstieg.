import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Gluehbirne } from './Gluehbirne'
import { istApp } from '../plattform/istApp'
import { diesesGeraet } from './zielgeraet'
import { UA } from '../testhilfen/geraete'
import { HINWEIS, appStoreLink } from './texte'

/**
 * Hinweis auf die App in der Eingabe: eine Glühbirne unter dem „i“
 * (Entwurf vom 06.12.2026). Seit 14.12.2026 (Spec 2026-12-14, Weg C, Julian):
 *
 * - nur auf iPhone und iPad, nicht in der App selbst;
 * - außerhalb von Safari klappt die Blase zu Beginn der Sitzung einmal von
 *   selbst auf (in Safari steht Apples Banner);
 * - der Link steht sichtbar unter dem Satz;
 * - Schließen lässt Birne und Blase für die Sitzung verschwinden
 *   (`sessionStorage`).
 */
vi.mock('../plattform/istApp', () => ({ istApp: vi.fn(() => false) }))
vi.mock('./zielgeraet', async (original) => ({
  ...(await original<typeof import('./zielgeraet')>()),
  diesesGeraet: vi.fn(),
}))

const SCHLUESSEL = 'umstieg.appHinweis'
const knopf = () => screen.queryByRole('button', { name: 'Neu: Umstieg als App' })
const satz = () => document.querySelector('.gluehbirne-blase .gluehbirne-satz')
const zu = () => screen.getByRole('button', { name: 'Hinweis schließen' })

function auf(ua: string): void {
  vi.mocked(diesesGeraet).mockReturnValue({ userAgent: ua, maxTouchPoints: 5 })
}

beforeEach(() => auf(UA.iphoneChrome))

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.mocked(istApp).mockReturnValue(false)
})

describe('Gluehbirne - wer sie sieht', () => {
  it.each([
    ['Android', UA.androidChrome],
    ['Windows', UA.windowsChrome],
  ])('erscheint nicht auf %s', (_name, ua) => {
    vi.mocked(diesesGeraet).mockReturnValue({ userAgent: ua, maxTouchPoints: 0 })
    render(<Gluehbirne />)
    expect(knopf()).toBeNull()
  })

  it('erscheint nicht in der App selbst', () => {
    vi.mocked(istApp).mockReturnValue(true)
    render(<Gluehbirne />)
    expect(knopf()).toBeNull()
  })

  it('erscheint auf dem iPad, das sich als Mac meldet', () => {
    auf(UA.ipadAlsMac)
    render(<Gluehbirne />)
    expect(knopf()).not.toBeNull()
  })
})

describe('Gluehbirne - außerhalb von Safari', () => {
  it('klappt die Blase beim Laden von selbst auf', () => {
    render(<Gluehbirne />)
    expect(knopf()!.getAttribute('aria-expanded')).toBe('true')
    expect(satz()?.textContent).toBe(HINWEIS)
  })

  it('zeigt den Link sichtbar unter dem Satz, nicht im Satz', () => {
    render(<Gluehbirne />)
    const link = screen.getByRole('link', { name: 'Im App Store ansehen' })
    expect(link.getAttribute('href')).toBe(appStoreLink('gluehbirne'))
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link.classList.contains('gluehbirne-link')).toBe(true)
    expect(satz()!.contains(link)).toBe(false)
  })

  it('lässt mit dem × Birne und Blase verschwinden und merkt es sich für die Sitzung', async () => {
    render(<Gluehbirne />)
    await userEvent.click(zu())
    expect(knopf()).toBeNull()
    expect(satz()).toBeNull()
    expect(sessionStorage.getItem(SCHLUESSEL)).toBe('geschlossen')
  })

  it('schließt genauso beim Tippen auf die Birne', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf()!)
    expect(knopf()).toBeNull()
    expect(sessionStorage.getItem(SCHLUESSEL)).toBe('geschlossen')
  })

  it('schließt mit der Esc-Taste', async () => {
    render(<Gluehbirne />)
    await userEvent.keyboard('{Escape}')
    expect(knopf()).toBeNull()
  })

  it('bleibt in derselben Sitzung weg', () => {
    sessionStorage.setItem(SCHLUESSEL, 'geschlossen')
    render(<Gluehbirne />)
    expect(knopf()).toBeNull()
  })

  it('legt vor dem Schließen nichts ab und nie etwas im localStorage', async () => {
    render(<Gluehbirne />)
    expect(sessionStorage.getItem(SCHLUESSEL)).toBeNull()
    await userEvent.click(zu())
    expect(localStorage.length).toBe(0)
  })

  it('verknüpft Knopf und Blase für Screenreader', () => {
    render(<Gluehbirne />)
    const blase = satz()!.closest('.gluehbirne-blase')!
    expect(blase.id).toBeTruthy()
    expect(knopf()!.getAttribute('aria-controls')).toBe(blase.id)
  })
})

describe('Gluehbirne - in Safari', () => {
  beforeEach(() => auf(UA.iphoneSafari))

  it('steht still da, die Blase bleibt zu (dort zeigt iOS Apples Banner)', () => {
    render(<Gluehbirne />)
    expect(knopf()!.getAttribute('aria-expanded')).toBe('false')
    expect(satz()).toBeNull()
  })

  it('öffnet beim Tippen und verschwindet beim zweiten Tippen ganz', async () => {
    render(<Gluehbirne />)
    await userEvent.click(knopf()!)
    expect(satz()?.textContent).toBe(HINWEIS)
    await userEvent.click(knopf()!)
    expect(knopf()).toBeNull()
    expect(sessionStorage.getItem(SCHLUESSEL)).toBe('geschlossen')
  })
})

describe('Gluehbirne - Speicher', () => {
  it('löscht den alten Eintrag „gesehen“ aus dem localStorage', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    render(<Gluehbirne />)
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
  })

  it('löscht ihn auch dort, wo die Birne gar nicht erscheint', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    vi.mocked(diesesGeraet).mockReturnValue({ userAgent: UA.androidChrome, maxTouchPoints: 5 })
    render(<Gluehbirne />)
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', async () => {
    const sperre = () => {
      throw new Error('gesperrt')
    }
    const spione = [
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(sperre),
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(sperre),
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(sperre),
    ]
    try {
      render(<Gluehbirne />)
      await userEvent.click(zu())
      expect(knopf()).toBeNull()
    } finally {
      for (const s of spione) s.mockRestore()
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

  it('liest die Lage aus --gluehbirne-oben und --gluehbirne-rechts', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*top:\s*var\(--gluehbirne-oben,\s*53px\)/)
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*right:\s*var\(--gluehbirne-rechts,\s*-7px\)/)
    expect(css).toMatch(/\.gluehbirne-blase\s*\{[^}]*top:\s*calc\(var\(--gluehbirne-oben,\s*53px\) \+ 54px\)/)
  })

  // Die Bahnhofsseiten blenden die Birne per `hidden` aus, bis das Skript
  // ein iOS-Gerät erkennt - `display: grid` darf das nicht überstimmen.
  it('respektiert hidden an der Birne', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\[hidden\]\s*\{[^}]*display:\s*none/)
  })

  it('zeigt den Link blau und unterstrichen (Julian, 14.12.2026)', () => {
    expect(css).toMatch(/\.gluehbirne-link\s*\{[^}]*color:\s*#0b57d0/)
    expect(css).toMatch(/\.gluehbirne-link\s*\{[^}]*text-decoration:\s*underline/)
  })

  it('gibt dem × mindestens 44 px Tippfläche', () => {
    expect(css).toMatch(/\.gluehbirne-zu\s*\{[^}]*width:\s*44px/)
    expect(css).toMatch(/\.gluehbirne-zu\s*\{[^}]*height:\s*44px/)
  })
})
