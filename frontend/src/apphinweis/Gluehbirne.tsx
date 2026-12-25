import { useCallback, useEffect, useId, useState } from 'react'
import { istApp } from '../plattform/istApp'
import { GluehbirneSymbol } from './GluehbirneSymbol'
import { HinweisText } from './HinweisText'
import { GESCHLOSSEN, KNOPF_NAME, SCHLUESSEL } from './texte'
import { diesesGeraet, istIosGeraet, istSafariAufIos } from './zielgeraet'
import './gluehbirne.css'

/**
 * Hinweis auf die App: eine Glühbirne unter dem „i“ im Kopf der Eingabe
 * (Entwurf vom 06.12.2026, Design-Leinwand „Umstieg – App-Store-Glühbirne“).
 *
 * Seit 14.12.2026 (Spec 2026-12-14, Weg C, Julian):
 * - Nur auf iPhone und iPad außerhalb von Safari (zielgeraet.ts), nicht in
 *   der App selbst. In Safari zeigt iOS Apples eigenes Banner (index.html,
 *   `apple-itunes-app`) - dort gar keine Glühbirne (Julian, 14.12.2026).
 * - Die Blase klappt beim Laden einmal von selbst auf.
 * - Schließen (×, Esc oder erneutes Tippen auf die Birne) lässt Birne und
 *   Blase für den Rest der Sitzung verschwinden: `sessionStorage`
 *   „geschlossen“ (Datenschutzerklärung, „Der Hinweis auf die App“). Vorher
 *   liegt dort nichts; den alten `localStorage`-Eintrag „gesehen“ löscht sie.
 *
 * Sie steht im Kopf, nicht fest über der Seite: Der Kopf liegt im
 * Rollbereich der Eingabe, und die Birne soll mit dem „i“ rollen (Julian,
 * 06.12.2026). Auf den Bahnhofsseiten steht dieselbe Birne als Markup
 * (GluehbirneStatisch, gluehbirne-seiten.js).
 */
function schonGeschlossen(): boolean {
  try {
    return sessionStorage.getItem(SCHLUESSEL) === GESCHLOSSEN
  } catch {
    return false
  }
}

function merkeGeschlossen(): void {
  try {
    sessionStorage.setItem(SCHLUESSEL, GESCHLOSSEN)
  } catch {
    // Speicher gesperrt: Dann kommt sie beim nächsten Laden eben wieder.
  }
}

function loescheAltenEintrag(): void {
  try {
    localStorage.removeItem(SCHLUESSEL)
  } catch {
    // gesperrt - dann liegt dort auch nichts
  }
}

export function Gluehbirne() {
  const [geraet] = useState(diesesGeraet)
  const [geschlossen, setGeschlossen] = useState(schonGeschlossen)
  const [offen, setOffen] = useState(true)
  const blasenId = useId()
  const sichtbar = !istApp() && istIosGeraet(geraet) && !istSafariAufIos(geraet) && !geschlossen

  useEffect(loescheAltenEintrag, [])

  const schliessen = useCallback(() => {
    merkeGeschlossen()
    setGeschlossen(true)
  }, [])

  useEffect(() => {
    if (!sichtbar || !offen) return
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape') schliessen()
    }
    document.addEventListener('keydown', taste)
    return () => document.removeEventListener('keydown', taste)
  }, [sichtbar, offen, schliessen])

  if (!sichtbar) return null

  return (
    <>
      <button
        type="button"
        className="gluehbirne-knopf"
        aria-label={KNOPF_NAME}
        aria-expanded={offen}
        aria-controls={blasenId}
        data-zustand="neu"
        onClick={() => (offen ? schliessen() : setOffen(true))}
      >
        <GluehbirneSymbol />
      </button>
      <div className="gluehbirne-blase" id={blasenId} hidden={!offen}>
        {offen && <HinweisText onSchliessen={schliessen} />}
      </div>
    </>
  )
}
