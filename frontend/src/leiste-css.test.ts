import { describe, expect, it } from 'vitest'
import { bloeckeAb, cssVon, deklarationenVon } from './testhilfen/css'
import { BREIT_ABFRAGE } from './aufbau/breite'

/**
 * Die Leiste gehoert dem Bildschirm, nicht der Seite (23.12.2026).
 *
 * Zweimal hing ihre Lage an der Seite, in der sie steckt: am 03.09.2026 sass
 * sie an drei verschiedenen Hoehen, am 23.12.2026 sprang sie auf dem iPad bei
 * jedem Seitenwechsel zwischen 1240 und 390 px Breite (Eingabe gegen die
 * Telefonspalte), und der Seitenuebergang zog den Sprung als Animation nach.
 *
 * jsdom rechnet kein Layout. Was sich festhalten laesst: Es gibt genau eine
 * Regel fuer die Leiste, keine Seite ueberschreibt sie, und ihre Breite
 * kommt vom Sichtfeld statt von der Spalte.
 */
const app = cssVon('App.css')
const index = cssVon('index.css')

/** Alle Selektoren, die die Leiste selbst treffen - nicht `.navileiste-knopf`. */
function selektorenDerLeiste(css: string): string[] {
  const treffer: string[] = []
  for (const t of css.matchAll(/([^{}]+)\{/g)) {
    for (const s of t[1].split(',')) {
      const sel = s.replace(/\s+/g, ' ').trim()
      if (/\.navileiste(?![-\w])/.test(sel)) treffer.push(sel)
    }
  }
  return treffer
}

describe('Navileiste: auf jeder Seite dieselbe', () => {
  it('hat keine seitenabhaengigen Regeln - nur `.navileiste` selbst', () => {
    // Eine Regel wie `.app-eingabe .navileiste` war der Fehler vom 23.12.
    expect(selektorenDerLeiste(app)).toEqual(['.navileiste', '.navileiste'])
    expect(selektorenDerLeiste(index)).toEqual([])
  })

  it('wird in keiner Medienabfrage umgestellt', () => {
    const inAbfragen = bloeckeAb(app, '@media').join(' ')
    expect(selektorenDerLeiste(inAbfragen)).toEqual([])
  })

  it('reicht ueber das ganze Sichtfeld statt ueber die Spalte', () => {
    const leiste = deklarationenVon(app, '.navileiste')
    expect(leiste).toContain('margin-inline: calc(50% - 50vw)')
    expect(leiste).toContain('align-self: stretch')
  })

  it('stellt die Knopfgruppe mittig und hoechstens 560 px breit', () => {
    const leiste = deklarationenVon(app, '.navileiste')
    expect(leiste).toContain('--leiste-gruppe: 560px')
    const polster = leiste.find((d) => d.startsWith('padding:')) ?? ''
    expect(polster).toContain('calc((100vw - var(--leiste-gruppe)) / 2)')
    expect(polster).toContain('env(safe-area-inset-left)')
    expect(polster).toContain('env(safe-area-inset-right)')
    expect(polster).toContain('env(safe-area-inset-bottom)')
  })

  it('wird von keiner Seitenspalte seitlich abgeschnitten', () => {
    for (const seite of ['.app-eingabe', '.app-dashboard', '.app-navigation']) {
      const d = deklarationenVon(app, seite)
      expect(d, seite).not.toContain('overflow: hidden')
      expect(d, seite).toContain('overflow-x: visible')
      expect(d, seite).toContain('overflow-y: clip')
    }
  })

  it('erzeugt kein waagerechtes Rollen, wo 100vw die Rollleiste mitzaehlt', () => {
    expect(deklarationenVon(index, 'html')).toContain('overflow-x: clip')
  })
})

describe('Seitenwechsel: stillstehen kann nur, was auf jeder Seite gleich gross ist', () => {
  it('laesst das Echtzeit-Banner im breiten Layout mit der Seite ueberblenden', () => {
    // Die Spalte der Eingabe ist dort breiter als alle anderen.
    expect(app).toContain(`@media ${BREIT_ABFRAGE} {`)
    const breit = bloeckeAb(app, `@media ${BREIT_ABFRAGE}`).join(' ')
    expect(deklarationenVon(breit, '.quelle-weg')).toContain('view-transition-name: none')
  })

  it('setzt diese Ausnahme NACH dem Namen, sonst gewaenne der Name', () => {
    const name = app.indexOf('view-transition-name: quelle-weg')
    const ausnahme = app.indexOf('view-transition-name: none')
    expect(name).toBeGreaterThan(-1)
    expect(ausnahme).toBeGreaterThan(name)
  })
})
