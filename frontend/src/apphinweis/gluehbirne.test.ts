import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

/**
 * Hinweis auf die App (Entwurf vom 06.12.2026, Design-Leinwand
 * „Umstieg – App-Store-Glühbirne“): eine Glühbirne oben rechts, über jeder
 * Seite. Leuchtet, bis man die Sprechblase einmal geöffnet und wieder
 * geschlossen hat - danach 20 % kleiner und ohne Leuchten, auch beim
 * nächsten Besuch.
 *
 * gluehbirne.js ist reines JavaScript ohne React: Dieselbe Datei läuft in
 * der App (main.tsx) und auf den vorgerenderten Bahnhofsseiten, die nur
 * Skripte aus /assets/ laden dürfen (CSP).
 */
const code = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'gluehbirne.js'), 'utf8')
const SCHLUESSEL = 'umstieg.appHinweis'

function lade(): void {
  new Function(code)()
}

const knopf = () => document.querySelector<HTMLButtonElement>('.gluehbirne-knopf')
const blase = () => document.querySelector<HTMLElement>('.gluehbirne-blase')

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.classList.remove('ist-app')
  localStorage.clear()
})

describe('gluehbirne.js', () => {
  it('legt beim ersten Besuch eine leuchtende Glühbirne an, die Blase zu', () => {
    lade()
    expect(knopf()?.dataset.zustand).toBe('neu')
    expect(knopf()?.getAttribute('aria-expanded')).toBe('false')
    expect(knopf()?.getAttribute('aria-label')).toBe('Neu: Umstieg als App')
    expect(blase()?.hidden).toBe(true)
  })

  it('öffnet beim Tippen die Sprechblase mit dem Hinweis', () => {
    lade()
    knopf()!.click()
    expect(blase()?.hidden).toBe(false)
    expect(blase()?.textContent).toBe('Umstieg gibt es jetzt auch als App im AppStore')
    expect(knopf()?.getAttribute('aria-expanded')).toBe('true')
    expect(knopf()?.dataset.zustand).toBe('neu')
  })

  it('schließt sie beim zweiten Tippen und leuchtet danach nicht mehr', () => {
    lade()
    knopf()!.click()
    knopf()!.click()
    expect(blase()?.hidden).toBe(true)
    expect(knopf()?.getAttribute('aria-expanded')).toBe('false')
    expect(knopf()?.dataset.zustand).toBe('gesehen')
  })

  it('merkt sich erst das Schließen - vorher liegt nichts im Speicher', () => {
    lade()
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
    knopf()!.click()
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
    knopf()!.click()
    expect(localStorage.getItem(SCHLUESSEL)).toBe('gesehen')
  })

  it('beginnt beim nächsten Besuch klein und ohne Leuchten', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    lade()
    expect(knopf()?.dataset.zustand).toBe('gesehen')
    expect(blase()?.hidden).toBe(true)
  })

  it('öffnet die Blase auch danach noch, bleibt dabei klein', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    lade()
    knopf()!.click()
    expect(blase()?.hidden).toBe(false)
    expect(knopf()?.dataset.zustand).toBe('gesehen')
  })

  it('erscheint nicht in der App selbst', () => {
    document.documentElement.classList.add('ist-app')
    lade()
    expect(knopf()).toBeNull()
  })

  it('legt sich nicht doppelt an', () => {
    lade()
    lade()
    expect(document.querySelectorAll('.gluehbirne-knopf')).toHaveLength(1)
  })

  it('verknüpft Knopf und Blase für Screenreader', () => {
    lade()
    expect(knopf()?.getAttribute('aria-controls')).toBe(blase()?.id)
  })

  // Die CSP der Bahnhofsseiten erlaubt keinen Inline-Stil.
  it('setzt keinen Inline-Stil', () => {
    lade()
    expect(document.body.querySelectorAll('[style]')).toHaveLength(0)
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', () => {
    const original = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new Error('gesperrt')
    }
    try {
      lade()
      expect(knopf()?.dataset.zustand).toBe('neu')
    } finally {
      Storage.prototype.getItem = original
    }
  })
})

describe('main.tsx', () => {
  const main = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'main.tsx'), 'utf8')

  // Das Skript fragt `ist-app` an <html> ab; markiereApp setzt die Klasse.
  // Ein statischer Import liefe vor ihr - und die Birne stuende in der App.
  it('lädt die Glühbirne erst nach markiereApp', () => {
    const markiert = main.indexOf('markiereApp()')
    const geladen = main.indexOf("import('./apphinweis/gluehbirne.js')")
    expect(markiert).toBeGreaterThan(-1)
    expect(geladen).toBeGreaterThan(markiert)
  })

  it('bindet das Aussehen ein', () => {
    expect(main).toContain("import './apphinweis/gluehbirne.css'")
  })
})

describe('gluehbirne.css', () => {
  const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'gluehbirne.css'), 'utf8')

  it('zeichnet die Linien in Schriftfarbe - schwarz im Hellen, weiß im Dunkeln', () => {
    expect(css).toMatch(/\.gluehbirne-knopf\s*\{[^}]*color:\s*var\(--color-text\)/)
  })

  it('hält das Glimmen bei reduzierter Bewegung an', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(block).toMatch(/animation:\s*none/)
  })

  // Ab 900 px steht der Kopf mit dem „i“ in der Formularspalte (App.css,
  // minmax(340px, 400px)) - Sichtpruefung 06.12.2026: die Birne stand am
  // rechten Rand der Abfahrtstafel.
  it('folgt dem „i“ in die Formularspalte der breiten Eingabe', () => {
    const breit = css.slice(css.indexOf('@media (min-width: 900px) and (min-height: 600px)'))
    expect(breit).toMatch(/:root:has\(\.app-eingabe\)\s*\{[^}]*--gluehbirne-rand:\s*calc\(100% - 427px\)/)
  })

  // Julian, 06.12.2026: nicht am Bildschirm verankert, sondern mit der
  // Seite rollen.
  it('rollt mit der Seite, statt am Bildschirm festzustehen', () => {
    expect(css).toMatch(/\.gluehbirne\s*\{[^}]*position:\s*absolute/)
    expect(css).not.toMatch(/position:\s*fixed/)
  })

  it('wird im gesehenen Zustand 20 % kleiner', () => {
    expect(css).toMatch(/\.gluehbirne-knopf svg\s*\{[^}]*width:\s*40px/)
    expect(css).toMatch(/\[data-zustand='gesehen'\] svg\s*\{[^}]*width:\s*32px/)
  })
})
