import { APP_STORE_URL, HINWEIS_REST, LINK_WORT } from './texte'

/**
 * Der Satz in der Sprechblase - in der Eingabe und auf den Bahnhofsseiten
 * gleich. Das Wort „Umstieg“ führt unterstrichen zum Eintrag im App Store
 * (Julian, 10.12.2026). Neuer Tab, damit die Seite mit der laufenden Eingabe
 * stehen bleibt; auf dem iPhone öffnet der Link ohnehin die App-Store-App.
 */
export function HinweisText() {
  return (
    <p>
      <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
        {LINK_WORT}
      </a>
      {HINWEIS_REST}
    </p>
  )
}
