/**
 * Das Symbol der Glühbirne, gezeichnet nach der Vorlage vom 06.12.2026 (nicht
 * übernommen): Birne mit Reflex, zwei Gewindelinien, abgerundeter Fuß und
 * sieben Strahlen. Linien in Schriftfarbe (`currentColor`), das Leuchten
 * kommt aus gluehbirne.css.
 */
const STRAHLEN = [
  'M16 1.4v2.4',
  'M9.3 6.3L7.6 4.6',
  'M22.7 6.3l1.7-1.7',
  'M6.4 13H4',
  'M25.6 13H28',
  'M9.3 19.7l-1.7 1.7',
  'M22.7 19.7l1.7 1.7',
]
const BIRNE = [
  'M12.6 21.2C12.6 19.6 11.9 18.2 11 17A6.4 6.4 0 1 1 21 17C20.1 18.2 19.4 19.6 19.4 21.2Z',
  'M18.3 9.5a4.3 4.3 0 0 1 2 3.1',
  'M12.8 23.4h6.4',
  'M13.3 25.5h5.4',
  'M14.2 27.5c.8 1.2 2.8 1.2 3.6 0',
]

export function GluehbirneSymbol() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <g className="gluehbirne-strahlen">
        {STRAHLEN.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {BIRNE.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
