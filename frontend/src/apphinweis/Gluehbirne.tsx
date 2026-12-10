import { useId, useState } from 'react'
import { istApp } from '../plattform/istApp'
import { GluehbirneSymbol } from './GluehbirneSymbol'
import { HinweisText } from './HinweisText'
import { KNOPF_NAME, SCHLUESSEL } from './texte'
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
 * 06.12.2026). In der App selbst erscheint sie nicht. Auf den Bahnhofsseiten
 * steht dieselbe Birne als Markup (GluehbirneStatisch, gluehbirne-seiten.js).
 */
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
        aria-label={KNOPF_NAME}
        aria-expanded={offen}
        aria-controls={blasenId}
        data-zustand={gesehen ? 'gesehen' : 'neu'}
        onClick={tippen}
      >
        <GluehbirneSymbol />
      </button>
      <div className="gluehbirne-blase" id={blasenId} hidden={!offen}>
        {offen && <HinweisText />}
      </div>
    </>
  )
}
