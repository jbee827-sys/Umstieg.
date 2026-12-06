import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GluehbirneStatisch } from './GluehbirneStatisch'
import { HINWEIS, SCHLUESSEL } from './texte'

/**
 * Die Glühbirne auf den vorgerenderten Bahnhofsseiten (Julian, 06.12.2026):
 * Das Markup steht fertig im HTML (GluehbirneStatisch), gluehbirne-seiten.js
 * macht es antippbar - wie Gluehbirne.tsx in der Eingabe, ohne React, weil
 * die Seiten keine App laden und die CSP nur Skripte aus /assets/ erlaubt.
 */
const code = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'gluehbirne-seiten.js'), 'utf8')

function seite(): void {
  document.body.innerHTML = `<main>${renderToStaticMarkup(createElement(GluehbirneStatisch))}<h1>Umsteigen in Hannover Hbf</h1></main>`
  new Function(code)()
}

const knopf = () => document.querySelector<HTMLButtonElement>('.gluehbirne-knopf')!
const blase = () => document.getElementById(knopf().getAttribute('aria-controls')!)!

afterEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('gluehbirne-seiten.js', () => {
  it('lässt die Birne beim ersten Besuch leuchten, die Blase zu', () => {
    seite()
    expect(knopf().dataset.zustand).toBe('neu')
    expect(blase().hidden).toBe(true)
  })

  it('öffnet beim Tippen die Sprechblase', () => {
    seite()
    knopf().click()
    expect(blase().hidden).toBe(false)
    expect(blase().textContent).toBe(HINWEIS)
    expect(knopf().getAttribute('aria-expanded')).toBe('true')
    expect(knopf().dataset.zustand).toBe('neu')
  })

  it('schließt sie beim zweiten Tippen, danach klein und ohne Leuchten', () => {
    seite()
    knopf().click()
    knopf().click()
    expect(blase().hidden).toBe(true)
    expect(knopf().getAttribute('aria-expanded')).toBe('false')
    expect(knopf().dataset.zustand).toBe('gesehen')
  })

  it('merkt sich erst das Schließen - derselbe Eintrag wie in der Eingabe', () => {
    seite()
    knopf().click()
    expect(localStorage.getItem(SCHLUESSEL)).toBeNull()
    knopf().click()
    expect(localStorage.getItem(SCHLUESSEL)).toBe('gesehen')
  })

  it('beginnt klein, wenn der Hinweis schon gesehen wurde (auch in der Eingabe)', () => {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
    seite()
    expect(knopf().dataset.zustand).toBe('gesehen')
  })

  it('läuft weiter, wenn der Speicher gesperrt ist', () => {
    const lesen = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt')
    })
    const schreiben = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt')
    })
    try {
      seite()
      knopf().click()
      knopf().click()
      expect(knopf().dataset.zustand).toBe('gesehen')
    } finally {
      lesen.mockRestore()
      schreiben.mockRestore()
    }
  })

  it('tut nichts auf einer Seite ohne Glühbirne', () => {
    document.body.innerHTML = '<main><h1>Impressum</h1></main>'
    expect(() => new Function(code)()).not.toThrow()
  })
})

describe('GluehbirneStatisch', () => {
  // CSP der Bahnhofsseiten: kein Inline-Stil.
  it('kommt ohne Inline-Stil aus', () => {
    expect(renderToStaticMarkup(createElement(GluehbirneStatisch))).not.toMatch(/\sstyle=/)
  })
})
