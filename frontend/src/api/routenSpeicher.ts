import type { RouteErgebnis, RouteParameter } from './typen'

/**
 * Geholte Routen, damit ein Wechsel zurueck auf eine schon geladene Variante
 * oder einen schon geladenen Standort keine neue Anfrage kostet.
 *
 * Anlass (04.12.2026): Jeder Tipp auf „Schnellste“, „Barrierefrei“ oder „Mit
 * Stopp“ holte die Route neu, auch wenn sie Sekunden vorher schon da war. Nach
 * Start und wenigen Wechseln war die Grenze des Backends erreicht (14 Routen
 * je Minute und Adresse) - danach lehnte es jeden weiteren Wechsel mit 429 ab.
 *
 * Nur fuenf Minuten: Eine barrierefreie Route haengt am Zustand der Aufzuege
 * (FaSta), und der aendert sich.
 */
const HALTBAR_MS = 5 * 60_000

export interface RoutenSpeicher {
  /** Holt die Route und merkt sie sich. Fehler werden nicht gemerkt. */
  hole: (p: RouteParameter) => Promise<RouteErgebnis>
  /** Die gemerkte Route zu genau diesen Parametern - `undefined`, wenn keine oder zu alt. */
  gemerkt: (p: RouteParameter) => RouteErgebnis | undefined
  /** Fuer eine neue Reise. */
  leere: () => void
}

function schluessel(p: RouteParameter): string {
  return JSON.stringify([
    p.eva,
    p.gleisAn,
    p.gleisAb,
    p.profil,
    p.variante,
    p.abschnitt ?? '',
    p.zugAn ?? '',
    p.vonHalt ?? '',
    p.nachHalt ?? '',
    p.wagen ?? '',
  ])
}

export function erzeugeRoutenSpeicher(
  holeRoute: (p: RouteParameter) => Promise<RouteErgebnis>,
  jetzt: () => number = Date.now,
): RoutenSpeicher {
  const routen = new Map<string, { route: RouteErgebnis; am: number }>()
  return {
    async hole(p) {
      const route = await holeRoute(p)
      routen.set(schluessel(p), { route, am: jetzt() })
      return route
    },
    gemerkt(p) {
      const eintrag = routen.get(schluessel(p))
      if (!eintrag) return undefined
      if (jetzt() - eintrag.am >= HALTBAR_MS) {
        routen.delete(schluessel(p))
        return undefined
      }
      return eintrag.route
    },
    leere() {
      routen.clear()
    },
  }
}
