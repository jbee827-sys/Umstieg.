import { describe, expect, it } from 'vitest'
import { bloeckeAb, cssVon, deklarationenVon } from './testhilfen/css'
import { BREIT_ABFRAGE } from './aufbau/breite'

/**
 * Die Wegseite im Rahmen (Spec 2026-12-24). In der Telefonspalte ist die
 * Weg-Flaeche der dehnbare Teil der Seite, darin das Bild dehnbar und die
 * Schritt-Box fest - wie vorher direkt in `.app-navigation`. Im breiten
 * Rahmen stehen Bild und Schritt nebeneinander: Das Bild bekommt die volle
 * Hoehe, statt sich mit der Schritt-Box zu teilen.
 */
const css = cssVon('App.css')
const breit = bloeckeAb(css, `@media ${BREIT_ABFRAGE}`).join(' ')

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

  it('setzt den Schritt unten buendig und laesst ihn in sich rollen', () => {
    const d = deklarationenVon(breit, '.weg-flaeche > .schrittsheet')
    expect(d).toContain('align-self: end')
    expect(d).toContain('max-height: 100%')
    expect(d).toContain('overflow-y: auto')
  })
})
