import { HINWEIS, LINK_TEXT, SCHLIESSEN_NAME, appStoreLink } from './texte'

/**
 * Inhalt der Sprechblase - in der Eingabe und auf den Bahnhofsseiten gleich.
 *
 * Seit 14.12.2026 (Julian): der Satz ohne Link, darunter ein sichtbarer
 * blauer, unterstrichener Link zum App Store, oben rechts ein × zum
 * Schließen. Bis dahin steckte der Link unsichtbar im Wort „Umstieg“.
 *
 * Neuer Tab, damit die Seite mit der laufenden Eingabe stehen bleibt; auf dem
 * iPhone öffnet der Link ohnehin die App-Store-App. `onSchliessen` fehlt auf
 * den Bahnhofsseiten - dort hängt gluehbirne-seiten.js das × an.
 */
export function HinweisText({ onSchliessen }: { onSchliessen?: () => void }) {
  return (
    <>
      <button type="button" className="gluehbirne-zu" aria-label={SCHLIESSEN_NAME} onClick={onSchliessen}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      </button>
      <p className="gluehbirne-satz">{HINWEIS}</p>
      <p className="gluehbirne-linkzeile">
        <a className="gluehbirne-link" href={appStoreLink('gluehbirne')} target="_blank" rel="noopener noreferrer">
          {LINK_TEXT}
        </a>
      </p>
    </>
  )
}
