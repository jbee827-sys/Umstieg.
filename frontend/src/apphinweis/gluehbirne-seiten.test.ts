import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GluehbirneStatisch } from './GluehbirneStatisch'
import { GESCHLOSSEN, HINWEIS, SCHLUESSEL } from './texte'
import { istIosGeraet, istSafariAufIos } from './zielgeraet'
import { UA } from '../testhilfen/geraete'

/**
 * Die Glühbirne auf den vorgerenderten Bahnhofsseiten: Das Markup steht
 * fertig und versteckt im HTML (GluehbirneStatisch), gluehbirne-seiten.js
 * zeigt es auf iOS-Geräten und macht es bedienbar - dasselbe Verhalten wie
 * Gluehbirne.tsx in der Eingabe (Spec 2026-12-14), ohne React, weil die
 * Seiten keine App laden und die CSP nur Skripte aus /assets/ erlaubt.
 */
const code = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'gluehbirne-seiten.js'), 'utf8')

function seite(ua: string = UA.iphoneChrome, maxTouchPoints = 5): void {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  // jsdom kennt maxTouchPoints nicht.
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true })
  document.body.innerHTML = `<main>${renderToStaticMarkup(createElement(GluehbirneStatisch))}<h1>Umsteigen in Hannover Hbf</h1></main>`
  new Function(code)()
}

const knopf = () => document.querySelector<HTMLButtonElement>('.gluehbirne-knopf')!
const blase = () => document.getElementById(knopf().getAttribute('aria-controls')!)!
const zu = () => document.querySelector<HTMLButtonElement>('.gluehbirne-zu')!

afterEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'maxTouchPoints')
})

describe('gluehbirne-seiten.js', () => {
  it('bleibt auf Android und am Rechner versteckt', () => {
    seite(UA.androidChrome)
    expect(knopf().hidden).toBe(true)
    seite(UA.windowsChrome, 0)
    expect(knopf().hidden).toBe(true)
  })

  it('zeigt sich auf dem iPhone und klappt außerhalb von Safari die Blase auf', () => {
    seite(UA.iphoneChrome)
    expect(knopf().hidden).toBe(false)
    expect(blase().hidden).toBe(false)
    expect(knopf().getAttribute('aria-expanded')).toBe('true')
    expect(blase().querySelector('.gluehbirne-satz')?.textContent).toBe(HINWEIS)
  })

  // Julian, 14.12.2026: In Safari steht Apples Banner - keine Glühbirne dazu.
  it('bleibt in Safari versteckt, auf iPhone und iPad', () => {
    seite(UA.iphoneSafari)
    expect(knopf().hidden).toBe(true)
    expect(blase().hidden).toBe(true)
    seite(UA.ipadAlsMac, 5)
    expect(knopf().hidden).toBe(true)
  })

  it('lässt mit dem × Birne und Blase verschwinden und merkt es sich für die Sitzung', () => {
    seite()
    zu().click()
    expect(knopf().hidden).toBe(true)
    expect(blase().hidden).toBe(true)
    expect(sessionStorage.getItem(SCHLUESSEL)).toBe(GESCHLOSSEN)
  })

  it('schließt genauso beim Tippen auf die offene Birne und mit Esc', () => {
    seite()
    knopf().click()
    expect(knopf().hidden).toBe(true)
    sessionStorage.clear()
    seite()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(knopf().hidden).toBe(true)
  })

  it('bleibt in derselben Sitzung weg - auch wenn sie in der Eingabe geschlossen wurde', () => {
    sessionStorage.setItem(SCHLUESSEL, GESCHLOSSEN)
    seite()
    expect(knopf().hidden).toBe(true)
  })

  it('löscht den alten Eintrag „gesehen“ aus dem localStorage', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    seite(UA.androidChrome)
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', () => {
    const sperre = () => {
      throw new Error('gesperrt')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(sperre)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(sperre)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(sperre)
    seite()
    zu().click()
    expect(knopf().hidden).toBe(true)
  })

  it('tut nichts auf einer Seite ohne Glühbirne', () => {
    document.body.innerHTML = '<main><h1>Impressum</h1></main>'
    expect(() => new Function(code)()).not.toThrow()
  })

  // Das Skript kann nichts importieren - es wiederholt Schlüssel, Wert und
  // die Geräteregeln aus texte.ts und zielgeraet.ts. Hier gegen dieselben Geräte.
  it.each(Object.entries(UA))('behandelt %s wie die Eingabe', (_name, ua) => {
    for (const touch of [0, 5]) {
      sessionStorage.clear()
      seite(ua, touch)
      const g = { userAgent: ua, maxTouchPoints: touch }
      const sichtbar = istIosGeraet(g) && !istSafariAufIos(g)
      expect(knopf().hidden).toBe(!sichtbar)
      expect(blase().hidden).toBe(!sichtbar)
    }
  })

  it('nennt denselben Schlüssel und Wert wie texte.ts', () => {
    expect(code).toContain(`'${SCHLUESSEL}'`)
    expect(code).toContain(`'${GESCHLOSSEN}'`)
  })
})

describe('GluehbirneStatisch', () => {
  // CSP der Bahnhofsseiten: kein Inline-Stil.
  it('kommt ohne Inline-Stil aus', () => {
    expect(renderToStaticMarkup(createElement(GluehbirneStatisch))).not.toMatch(/\sstyle=/)
  })

  // Ohne JavaScript (und bis das Skript läuft) sieht niemand eine Birne, die
  // er nicht bedienen könnte - und Android sieht sie gar nicht erst blinken.
  it('steht versteckt im HTML', () => {
    document.body.innerHTML = renderToStaticMarkup(createElement(GluehbirneStatisch))
    expect(knopf().hidden).toBe(true)
    expect(blase().hidden).toBe(true)
  })
})
