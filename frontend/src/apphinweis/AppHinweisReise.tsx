import { useState } from 'react'
import { vorfuehrungLaeuft } from '../einfuehrung/zustand'
import { istApp } from '../plattform/istApp'
import {
  GESCHLOSSEN,
  REISE_LINK_TEXT,
  REISE_TEXT,
  REISE_TITEL,
  SCHLIESSEN_NAME,
  SCHLUESSEL_REISE,
  appStoreLink,
} from './texte'
import { diesesGeraet, istIosGeraet } from './zielgeraet'
import './gluehbirne.css'
import './app-hinweis-reise.css'

/**
 * Hinweis auf die App in der Übersicht, nach einer berechneten Reise
 * (Spec 2026-12-14, Weg C): im Moment des Nutzens, mit dem Vorteil, den nur
 * die App hat - Mitteilungen bei Verspätung, Gleiswechsel und Ausfall
 * (backend/src/core/mitteilungstexte.ts).
 *
 * Nur auf iPhone und iPad, nicht in der App, nicht während der
 * Einführungstour. Schließen gilt für die Sitzung (`sessionStorage`
 * `umstieg.appHinweisReise` = „geschlossen“, Datenschutzerklärung). Auch in
 * Safari: Apples Banner oben nennt keinen Grund, dieser Hinweis schon.
 */
function schonGeschlossen(): boolean {
  try {
    return sessionStorage.getItem(SCHLUESSEL_REISE) === GESCHLOSSEN
  } catch {
    return false
  }
}

export function AppHinweisReise() {
  const [geschlossen, setGeschlossen] = useState(schonGeschlossen)
  const [ios] = useState(() => istIosGeraet(diesesGeraet()))

  if (geschlossen || !ios || istApp() || vorfuehrungLaeuft()) return null

  function schliessen() {
    try {
      sessionStorage.setItem(SCHLUESSEL_REISE, GESCHLOSSEN)
    } catch {
      // gesperrt: beim nächsten Laden kommt er wieder
    }
    setGeschlossen(true)
  }

  return (
    <aside className="app-hinweis-reise" aria-label="Hinweis auf die App">
      <button type="button" className="gluehbirne-zu" aria-label={SCHLIESSEN_NAME} onClick={schliessen}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      </button>
      <p className="app-hinweis-reise-titel">{REISE_TITEL}</p>
      <p className="app-hinweis-reise-text">{REISE_TEXT}</p>
      <p className="app-hinweis-reise-linkzeile">
        <a className="gluehbirne-link" href={appStoreLink('uebersicht')} target="_blank" rel="noopener noreferrer">
          {REISE_LINK_TEXT}
        </a>
      </p>
    </aside>
  )
}
