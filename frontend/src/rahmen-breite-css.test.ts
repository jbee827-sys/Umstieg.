import { describe, expect, it } from 'vitest'
import { bloeckeAb, cssVon, deklarationenVon } from './testhilfen/css'
import { BREIT_ABFRAGE } from './aufbau/breite'

/**
 * Ein Rahmen fuer alle Seiten (Spec 2026-12-24).
 *
 * Bis dahin war die Eingabe im breiten Layout 1280 px breit, alle anderen
 * Seiten 430 px - auf dem iPad quer begann der Inhalt einmal bei x = 63,
 * einmal bei x = 488, und alles, was ueber Seiten hinweg stehen bleiben
 * soll, sprang mit. jsdom rechnet kein Layout; festgehalten wird, dass die
 * Breite aus EINER Quelle kommt und keine Seite sie ueberschreibt.
 */
const app = cssVon('App.css')
const index = cssVon('index.css')
const breit = bloeckeAb(app, `@media ${BREIT_ABFRAGE}`).join(' ')

describe('Rahmen: Breiten als Tokens', () => {
  it('fuehrt die drei Breiten an der Wurzel', () => {
    const wurzel = deklarationenVon(index, ':root')
    expect(wurzel).toContain('--rahmen-schmal: 430px')
    expect(wurzel).toContain('--rahmen-breit: 1280px')
    expect(wurzel).toContain('--inhalt-lesbar: 560px')
  })

  it('nimmt die Telefonspalte aus dem Token', () => {
    expect(deklarationenVon(app, '.app')).toContain('max-width: var(--rahmen-schmal)')
  })

  it('gibt im breiten Layout JEDER Seite denselben Rahmen', () => {
    expect(deklarationenVon(breit, '.app')).toContain('max-width: var(--rahmen-breit)')
  })

  it('laesst keine Seite die Rahmenbreite ueberschreiben', () => {
    for (const seite of ['.app-eingabe', '.app-dashboard', '.app-navigation', '.app-meldungen', '.app-angekommen']) {
      const alle = [...deklarationenVon(app, seite), ...deklarationenVon(breit, seite)]
      expect(alle.filter((d) => d.startsWith('max-width')), seite).toEqual([])
    }
  })

  it('richtet die Knopfgruppe der Leiste an der lesbaren Spalte aus', () => {
    expect(deklarationenVon(app, '.navileiste')).toContain('--leiste-gruppe: var(--inhalt-lesbar)')
  })

  it('setzt auch die Stoermeldung auf das Token', () => {
    expect(deklarationenVon(app, '.stoermeldung-inhalt')).toContain('max-width: var(--rahmen-schmal)')
  })
})

describe('Rahmen: die lesbare Spalte', () => {
  it('ist eine Spalte mit dem Abstand von `.app`, hoechstens 560 px, mittig', () => {
    const d = deklarationenVon(app, '.bildschirm-lesbar')
    expect(d).toContain('display: flex')
    expect(d).toContain('flex-direction: column')
    expect(d).toContain('gap: 18px')
    expect(d).toContain('max-width: var(--inhalt-lesbar)')
    expect(d).toContain('margin-inline: auto')
  })
})

describe('Rahmen: was stillsteht, ist auf jeder Seite gleich gross', () => {
  it('braucht fuer das Echtzeit-Banner keine Ausnahme mehr', () => {
    expect(app).toContain('view-transition-name: quelle-weg')
    expect(app).not.toContain('view-transition-name: none')
  })
})

describe('Rahmen: Angekommen', () => {
  // Die gruene Flaeche reichte bis an den Rand der Spalte (-20 px). Im
  // breiten Rahmen waere das ein gruener Kasten von 600 px - jetzt reicht sie
  // bis an den Bildschirmrand, ihr Text steht in der lesbaren Spalte. Am
  // Handy ist `50% - 50vw` genau der bisherige Rand von -20 px.
  it('reicht bis an den Bildschirmrand, der Text in der lesbaren Spalte', () => {
    const d = deklarationenVon(app, '.angekommen-flaeche')
    expect(d).toContain('margin-inline: calc(50% - 50vw)')
    const polster = d.find((z) => z.startsWith('padding:')) ?? ''
    // `100%` ist die lesbare Spalte selbst - so steht der Text auch am Handy
    // quer buendig mit ihr (dort 390 px, nicht 560).
    expect(polster).toContain('max(20px, calc((100vw - 100%) / 2))')
  })
})
