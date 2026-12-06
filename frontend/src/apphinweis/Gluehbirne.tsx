import { useId, useState } from 'react'
import { istApp } from '../plattform/istApp'
import './gluehbirne.css'

/**
 * Hinweis auf die App: eine Glühbirne unter dem „i“ im Kopf der Eingabe
 * (Entwurf vom 06.12.2026, Design-Leinwand „Umstieg – App-Store-Glühbirne“).
 *
 * - Neu: Die Linien leuchten und glimmen.
 * - Antippen öffnet die Sprechblase, erneutes Antippen schließt sie.
 * - Nach dem Schließen ist die Birne 20 % kleiner und leuchtet nicht mehr -
 *   auch beim nächsten Besuch. Dafür liegt im localStorage das Wort
 *   „gesehen“ (Datenschutzerklärung, „Der Hinweis auf die App“). Vorher
 *   liegt dort nichts.
 *
 * Sie steht im Kopf, nicht fest über der Seite: Der Kopf liegt im
 * Rollbereich der Eingabe, und die Birne soll mit dem „i“ rollen (Julian,
 * 06.12.2026). In der App selbst erscheint sie nicht.
 */
const SCHLUESSEL = 'umstieg.appHinweis'

// Gezeichnet nach der Vorlage vom 06.12.2026, nicht übernommen.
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

function schonGesehen(): boolean {
  try {
    return localStorage.getItem(SCHLUESSEL) === 'gesehen'
  } catch {
    return false
  }
}

function merkeGesehen(): void {
  try {
    localStorage.setItem(SCHLUESSEL, 'gesehen')
  } catch {
    // Speicher gesperrt (privates Fenster): Dann leuchtet sie beim nächsten
    // Besuch eben wieder.
  }
}

export function Gluehbirne() {
  const [offen, setOffen] = useState(false)
  const [gesehen, setGesehen] = useState(schonGesehen)
  const blasenId = useId()

  if (istApp()) return null

  function tippen() {
    if (offen && !gesehen) {
      setGesehen(true)
      merkeGesehen()
    }
    setOffen(!offen)
  }

  return (
    <>
      <button
        type="button"
        className="gluehbirne-knopf"
        aria-label="Neu: Umstieg als App"
        aria-expanded={offen}
        aria-controls={blasenId}
        data-zustand={gesehen ? 'gesehen' : 'neu'}
        onClick={tippen}
      >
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
      </button>
      <div className="gluehbirne-blase" id={blasenId} hidden={!offen}>
        {offen && <p>Umstieg gibt es jetzt auch als App im AppStore</p>}
      </div>
    </>
  )
}
