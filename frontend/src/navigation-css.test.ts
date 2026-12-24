import { describe, expect, it } from 'vitest'
import { bloeckeAb, cssVon, deklarationenVon } from './testhilfen/css'
import { ANKER_H } from './schema/masse'

/**
 * Die Wegseite im Rahmen (Spec 2026-12-24). In der Telefonspalte ist die
 * Weg-Flaeche der dehnbare Teil der Seite, darin das Bild dehnbar und die
 * Schritt-Box fest - wie vorher direkt in `.app-navigation`. Im breiten
 * Rahmen stehen Bild und Schritt nebeneinander: Das Bild bekommt die volle
 * Hoehe, statt sich mit der Schritt-Box zu teilen.
 */
const css = cssVon('App.css')
// Nebeneinander erst ab 900 px wie die drei Spalten der Eingabe: Auf einem
// iPad 11" hochkant (834 px) blieben dem Bild neben der Schritt-Box nur
// 362 px - schmaler als am Handy (Messung 24.12.2026).
const breit = bloeckeAb(css, '@media (min-width: 900px) and (min-height: 600px)').join(' ')

describe('App.css: die Weg-Flaeche', () => {
  it('ist in der Telefonspalte eine dehnbare Spalte mit 18 px Abstand', () => {
    const d = deklarationenVon(css, '.weg-flaeche')
    expect(d).toContain('display: flex')
    expect(d).toContain('flex-direction: column')
    expect(d).toContain('flex: 1 1 auto')
    expect(d).toContain('min-height: 0')
    expect(d).toContain('gap: 18px')
  })

  it('stellt im breiten Rahmen Bild und Schritt nebeneinander', () => {
    const d = deklarationenVon(breit, '.weg-flaeche')
    expect(d).toContain('display: grid')
    expect(d).toContain('grid-template-columns: minmax(0, 1fr) minmax(340px, 400px)')
    expect(d).toContain('grid-template-rows: minmax(0, 1fr)')
    expect(d).toContain('column-gap: 32px')
  })

  it('setzt den Schritt oben neben das Bild und laesst ihn in sich rollen', () => {
    // Sichtpruefung 24.12.2026: Unten buendig stand der Schritt rechts unten,
    // das aktive Band links oben - der Blick sprang diagonal ueber die Seite.
    const d = deklarationenVon(breit, '.weg-flaeche > .schrittsheet')
    expect(d).toContain('align-self: start')
    expect(d).toContain('max-height: 100%')
    expect(d).toContain('overflow-y: auto')
  })
})

/**
 * Sichtpruefung 24.12.2026: Im breiten Schema wurde die rote Fusszeile des
 * aktiven Bandes („Aufzug runter bei 272 m") unten abgeschnitten. Das Band
 * ist fest hoch; das Bild darin wollte mit der Breite hoeher werden, und
 * beim Schrumpfen gab die Fusszeile mit nach. Schrumpfen darf nur das Bild.
 */
describe('App.css: der Schritt auf Hoehe des aktiven Bandes', () => {
  // Das Ebenenschema haelt oben ANKER_H frei (vorherige Ebenen); das aktive
  // Band beginnt erst darunter. Die Karte im Haltestellenpfad nicht.
  it('rueckt im Ebenenschema um ANKER_H ein, neben der Karte nicht', () => {
    expect(
      deklarationenVon(breit, '.weg-flaeche > .schema-bereich:not(.haltestellen-bild) + .schrittsheet'),
    ).toContain(`margin-top: ${ANKER_H}px`)
  })
})

describe('App.css: das aktive Band', () => {
  it('laesst Kopf und Fusszeile nicht schrumpfen', () => {
    expect(deklarationenVon(css, '.schema-bandkopf')).toContain('flex: none')
    expect(deklarationenVon(css, '.schema-bandfuss')).toContain('flex: none')
  })
})
