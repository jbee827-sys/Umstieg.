import { GluehbirneSymbol } from './GluehbirneSymbol'
import { HinweisText } from './HinweisText'
import { KNOPF_NAME } from './texte'

/**
 * Die Glühbirne für die vorgerenderten Bahnhofsseiten (Julian, 06.12.2026):
 * nur Markup für renderToStaticMarkup, ohne Zustand. Antippbar macht sie
 * gluehbirne-seiten.js; ohne JavaScript bleibt die Blase zu. Die Lage setzt
 * bahnhofsseiten.css über --gluehbirne-oben und --gluehbirne-rechts.
 */
export function GluehbirneStatisch() {
  return (
    <>
      <button
        type="button"
        className="gluehbirne-knopf"
        aria-label={KNOPF_NAME}
        aria-expanded="false"
        aria-controls="gluehbirne-blase"
        data-zustand="neu"
      >
        <GluehbirneSymbol />
      </button>
      <div className="gluehbirne-blase" id="gluehbirne-blase" hidden>
        <HinweisText />
      </div>
    </>
  )
}
