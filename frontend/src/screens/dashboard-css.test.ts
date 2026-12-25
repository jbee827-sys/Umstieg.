import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { bloeckeAb, cssVon, deklarationenVon } from '../testhilfen/css'
import { BREIT_ABFRAGE } from '../aufbau/breite'

/**
 * Die Übersicht hat seit dem 07.10.2026 den Aufbau der Wegseite: Die Spalte
 * ist genau so hoch wie das Sichtfeld, nur der Inhalt rollt, und darunter
 * stehen fest „Navigation starten" und die Leiste (`BRIEF.md`, Dashboard c).
 *
 * Ein Komponententest sieht das nicht – jsdom rechnet kein Layout. Ohne diese
 * Regeln läge der Knopf wieder unter dem Falz, und alle Tests blieben grün.
 */
const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../App.css'), 'utf8')

/** Die Deklarationen eines Blocks, ohne Kommentare und Einrueckung. */
function deklarationen(block: string): string[] {
  return block
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(';')
    .map((z) => z.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/** Alle Blöcke, deren Selektor GENAU `selektor` ist. */
function bloeckeFuer(selektor: string): string[][] {
  const ohneKommentare = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const bloecke: string[][] = []
  for (const treffer of ohneKommentare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (treffer[1].trim() === selektor) bloecke.push(deklarationen(treffer[2]))
  }
  return bloecke
}

function blockFuer(selektor: string): string[] {
  const bloecke = bloeckeFuer(selektor)
  expect(bloecke.length, `Block „${selektor}" fehlt in App.css`).toBeGreaterThan(0)
  return bloecke.flat()
}

describe('App.css: die Übersicht rollt nur innen', () => {
  it('haelt die Spalte auf Sichtfeldhoehe', () => {
    const spalte = blockFuer('.app-dashboard')
    expect(spalte).toContain('height: 100dvh')
    // Senkrecht gekappt, seitlich offen fuer die Leiste (leiste-css.test.ts).
    expect(spalte).toContain('overflow-y: clip')
  })

  it('laesst allein den Rollbereich rollen und schrumpfen', () => {
    const bereich = blockFuer('.dashboard-rollbereich')
    expect(bereich).toContain('flex: 1')
    expect(bereich).toContain('min-height: 0')
    expect(bereich).toContain('overflow-y: auto')
  })
})

/**
 * `BRIEF.md`, Dashboard a): Standortwahl und Routenwahl sahen gleich aus –
 * drei Knöpfe, die gewählte Fläche schwarz gefüllt. Auf dem Bahnsteigstreifen
 * zeigt der Standortpunkt die Wahl; die Fläche bleibt der Bahnsteig.
 */
describe('App.css: der Bahnsteigstreifen', () => {
  it('fuellt die gewaehlte Stelle nicht wie eine Routenzeile', () => {
    const gewaehlt = bloeckeFuer('.standortwahl-knopf.gewaehlt').flat()
    expect(gewaehlt.filter((d) => d.startsWith('background'))).toEqual([])
  })
})

/**
 * Sichtpruefung 07.10.2026: Die gewaehlte Stelle auf dem Streifen sass 8 px
 * tiefer als die anderen, und die gewaehlte Routenzeile ebenso - seit August.
 * Eine Regel fuer die blanke Klasse `.gewaehlt` (gemeint war das Abzeichen
 * „✓ Bahnhof" in der Eingabe) gab JEDEM gewaehlten Element `margin-top: 8px`.
 * `gewaehlt` ist eine Zustandsklasse und traegt allein keine Gestalt.
 */
describe('App.css: die Zustandsklasse gewaehlt', () => {
  it('hat keine eigene Regel, die in Routen- und Standortwahl durchschlaegt', () => {
    expect(bloeckeFuer('.gewaehlt')).toEqual([])
  })
})

/**
 * Im breiten Rahmen (Spec 2026-12-24) teilt die Uebersicht den Platz: links
 * die Lage, rechts die Wahl. In der Telefonspalte sind die beiden Huellen
 * Spalten mit dem Abstand, den vorher der Rollbereich setzte - dort aendert
 * sich nichts.
 */
describe('App.css: die Uebersicht im breiten Rahmen', () => {
  const breit = bloeckeAb(cssVon('App.css'), `@media ${BREIT_ABFRAGE}`).join(' ')

  it('macht die Huellen in der Telefonspalte zu Spalten mit 18 px Abstand', () => {
    const spalte = blockFuer('.dashboard-spalte')
    expect(spalte).toContain('display: flex')
    expect(spalte).toContain('flex-direction: column')
    expect(spalte).toContain('gap: 18px')
  })

  it('stellt Lage und Wahl nebeneinander', () => {
    const roll = deklarationenVon(breit, '.dashboard-rollbereich')
    expect(roll).toContain('display: grid')
    expect(roll).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)')
    expect(roll).toContain('column-gap: 40px')
    expect(roll).toContain('align-items: start')
  })

  it('laesst „Navigation starten“ ueber der rechten Spalte schweben', () => {
    const knopf = deklarationenVon(breit, '.dashboard-flaeche > .knopf-schwebend')
    expect(knopf).toContain('left: calc(50% + 20px)')
    // Messung 24.12.2026: Mit der `width: 100%` von `.knopf-primaer` war der
    // Knopf 1240 px breit und ragte rechts 577 px aus der Seite.
    expect(knopf).toContain('width: auto')
  })

  it('behaelt das Polster, damit der Knopf nichts verdeckt', () => {
    expect(blockFuer('.dashboard-rollbereich')).toContain('padding: 0 20px 76px')
    const roll = deklarationenVon(breit, '.dashboard-rollbereich')
    expect(roll.filter((d) => d.startsWith('padding'))).toEqual([])
  })
})
