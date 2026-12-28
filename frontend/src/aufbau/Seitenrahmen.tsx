import type { ReactNode } from 'react'

/** Die Seiten, die im Rahmen stehen - die Schluessel der Leiste plus `angekommen`. */
export type Seite = 'eingabe' | 'dashboard' | 'navigation' | 'meldungen' | 'angekommen'

interface SeitenrahmenProps {
  seite: Seite
  /** Was ueber JEDER Seite liegt: Echtzeit-Banner und Stoermeldung. */
  oben?: ReactNode
  /** Die Navileiste - in `App` einmal gebaut, hier immer zuletzt. */
  leiste: ReactNode
  /** ☰ der App (components/Kopfmenue.tsx) - auf der Website keins. */
  menue?: ReactNode
  /** Kurze Seiten: Inhalt in einer lesbaren Spalte (`--inhalt-lesbar`). */
  lesbar?: boolean
  children: ReactNode
}

/**
 * Der Rahmen jeder Seite (Spec 2026-12-24 einheitlicher Rahmen).
 *
 * Bis zum 24.12.2026 baute jede Seite ihr `<main>` selbst, und die Spalten
 * waren verschieden breit: die Eingabe im breiten Layout 1280 px, alle
 * anderen 430 px. Was ueber Seiten hinweg stehen bleiben soll - die Leiste,
 * das Banner, in 2.0 der Kopf mit Menue - sprang damit bei jedem Wechsel.
 * Jetzt ist der Rahmen auf jeder Seite derselbe (`.app`, Breite aus den
 * Tokens in `index.css`); nur der Inhalt darin ordnet sich je Seite an.
 */
export function Seitenrahmen({ seite, oben, leiste, menue, lesbar = false, children }: SeitenrahmenProps) {
  return (
    <main className={`app app-${seite}${menue ? ' app-mit-menue' : ''}`} data-seite={seite}>
      {menue}
      {oben}
      {lesbar ? <div className="bildschirm-lesbar">{children}</div> : children}
      {leiste}
    </main>
  )
}
