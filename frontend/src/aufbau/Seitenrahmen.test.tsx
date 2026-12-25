import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { Seitenrahmen } from './Seitenrahmen'

/**
 * Ein Rahmen fuer alle Seiten (Spec 2026-12-24). Bis dahin baute jede Seite
 * ihr `<main>` selbst, und die Leiste stand fuenfmal in `App.tsx`.
 */
describe('Seitenrahmen', () => {
  const leiste = <nav className="navileiste" aria-label="Bereiche" />

  it('setzt die Seitenklasse und den Seitennamen', () => {
    const { container } = render(
      <Seitenrahmen seite="dashboard" leiste={leiste}>
        <p>Inhalt</p>
      </Seitenrahmen>,
    )
    const main = container.querySelector('main')!
    expect(main.className).toBe('app app-dashboard')
    expect(main.dataset.seite).toBe('dashboard')
  })

  it('stellt oben, Inhalt und Leiste in dieser Reihenfolge', () => {
    const { container } = render(
      <Seitenrahmen seite="eingabe" oben={<div className="oben" />} leiste={leiste}>
        <p className="inhalt">Inhalt</p>
      </Seitenrahmen>,
    )
    const kinder = [...container.querySelector('main')!.children].map((k) => k.className)
    expect(kinder).toEqual(['oben', 'inhalt', 'navileiste'])
  })

  it('legt bei `lesbar` nur den Inhalt in die lesbare Spalte', () => {
    const { container } = render(
      <Seitenrahmen seite="meldungen" oben={<div className="oben" />} leiste={leiste} lesbar>
        <p className="inhalt">Inhalt</p>
      </Seitenrahmen>,
    )
    const main = container.querySelector('main')!
    expect([...main.children].map((k) => k.className)).toEqual(['oben', 'bildschirm-lesbar', 'navileiste'])
    expect(main.querySelector('.bildschirm-lesbar > .inhalt')).not.toBeNull()
  })
})
