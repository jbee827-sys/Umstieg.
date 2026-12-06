import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { holeRoute, RouteFehler } from './api/client'
import { erzeugeRoutenSpeicher } from './api/routenSpeicher'
import { ersteVariante, ladeVarianten, ladeWeitereVarianten } from './api/varianten'
import { gehzeitSchluessel, ladeStandorte, STANDORT_VOREINSTELLUNG } from './api/standorte'
import { verbindeHaltestelleLive, verbindeLive } from './api/sse'
import { holeHaltestellenTafel, holeWeg, steigpunktAus } from './api/haltestellen'
import type {
  Bahnsteigabschnitt,
  LiveEreignis,
  Ort,
  RouteErgebnis,
  RoutenVariante,
  Weg,
} from './api/typen'
import { haltestellenHinweise, haltWort, linienName, ortsangabe } from './ort/anzeige'
import { Datenschutz } from './components/Datenschutz'
import { Fusszeile } from './components/Fusszeile'
import { Impressum } from './components/Impressum'
import { Daten } from './components/Daten'
import { Angekommen } from './screens/Angekommen'
import { Navileiste } from './components/Navileiste'
import { Dashboard, type StandortStand, type VariantenStand } from './screens/Dashboard'
import { Navigation } from './screens/Navigation'
import { Meldungen } from './screens/Meldungen'
import { Eingabe, type EingabeWerte, type HaltestellenWahl } from './components/Eingabe'
import { Gluehbirne } from './apphinweis/Gluehbirne'
import { Stoermeldung } from './components/Stoermeldung'
import { StandortStreifen } from './components/StandortStreifen'
import { QuelleWeg } from './components/QuelleWeg'
import { ANKUNFT_START, pruefeAnkunft, zielKoordinate } from './standort/ankunft'
import { ABGEFAHREN_KULANZ_MS } from './standort/schwellen'
import { schrittPosition } from './navigation/fortschritt'
import {
  alleGelesen,
  ergaenze,
  hervorgehoben,
  markiereUebernommen,
  setzeVorschlag,
  ungelesen,
  type Meldung,
} from './meldungen/modell'
import { leere as leereEntwurf, lies as liesEntwurf, schreibe as schreibeEntwurf } from './sitzung/eingabespeicher'
import type { Bildschirm } from './navigation/bildschirme'
import { PFAD, bildschirmAusPfad, brauchtReise, startBildschirm } from './navigation/adressen'
import { rechtsseiteAusPfad, schliesseRechtsseite, useRechtsseite } from './navigation/rechtsseiten'
import { useMesspunkte } from './analytik/messpunkte'
import { setzeEinwilligung, sollFragen, useEinwilligung, zaehleInApp } from './analytik/einwilligung'
import { leereReise, liesReise, schreibeReise } from './sitzung/reisespeicher'
import { mitUebergang, uebergangsart, type Ausloeser } from './navigation/uebergang'
import { erkenneBahnhof } from './standort/bahnhofErkennung'
import { useStandort } from './standort/useStandort'
import { vorfuehrungLaeuft } from './einfuehrung/zustand'
import { formularVorgabe, setzeFormularVorgabe } from './einfuehrung/formularstand'
import { istApp } from './plattform/istApp'
import { beobachteUebergabe } from './plattform/uebergabe'
import {
  bereiteMitteilungenVor,
  planeErinnerung,
  teileEreignisMit,
  teileGefaehrdungMit,
  vergissErinnerung,
  wirdRot,
} from './plattform/mitteilungen'
import { useZugabgleich } from './reise/useZugabgleich'
import {
  erinnerungVomServer,
  hoereAufAntippen,
  hoereAufPushStand,
  holeZugestellte,
  meldeAbUndVergiss,
  meldeAnWennNoetig,
  type ZugestellteMeldung,
} from './plattform/push'
import { reiseFuerWache } from './plattform/reiseanmeldung'
import { abfahrtUm, ampelFarbe, umstiegVon } from './navigation/ampel'
import type { Ampelfarbe } from './api/typen'
import {
  halteBildschirmWach,
  meldeAnkunftSpuerbar,
  meldeEreignisSpuerbar,
  tippeSchrittwechsel,
} from './plattform/geraet'


const FEHLER_TEXTE: Record<string, string> = {
  'db-zugang-fehlt':
    'Der Server hat keinen DB-Datenzugang. Bitte später erneut versuchen oder EVA-Nummer prüfen.',
  'gleis-unbekannt': 'Eines der Gleise wurde an diesem Bahnhof nicht gefunden.',
  // Der Unterschied zur Zeile darueber ist der ganze Punkt: Dort wissen wir,
  // dass es das Gleis nicht gibt. Hier wissen wir nur, dass wir nicht fragen
  // konnten. „Nicht gefunden" laesst den Nutzer den Fehler bei sich suchen und
  // seine Eingabe korrigieren – bei einem Teilausfall von RIS::Stations waere
  // das der falsche Rat. Richtig ist: gleich noch einmal versuchen.
  'gleisliste-unvollstaendig':
    'Die Gleisliste dieses Bahnhofs ist gerade unvollständig – das Gleis lässt sich nicht prüfen. Bitte in einem Moment erneut versuchen.',
  'keine-route': 'Keine passende Route gefunden.',
  netz: 'Keine Verbindung zum Server.',
  // Haltestellenpfad (Umstieg 2.0). Der zweite Satz ist die Zusage aus F6:
  // Ein Ausfall von MOTIS beruehrt den Bahnhofspfad nicht.
  'haltestellen-nicht-verfuegbar': 'Haltestellendaten gerade nicht verfügbar. Bahnhöfe gehen weiter.',
  'haltestellen-nicht-eingerichtet': 'Haltestellendaten gerade nicht verfügbar. Bahnhöfe gehen weiter.',
  'zu-weit': 'Die beiden Steige liegen für einen Umstieg zu weit auseinander.',
}

/** Was `/api/weg` rechnen kann - „Mit Stopp" braucht den Bahnhofsgraphen. */
type WegVariante = 'schnellste' | 'barrierefrei'

function wegVariante(v: RoutenVariante): WegVariante {
  return v === 'barrierefrei' ? 'barrierefrei' : 'schnellste'
}

/**
 * Der Fussweg eines Haltestellenumstiegs - das Gegenstueck zu `holeRoute`.
 * Die Hinweise zu Steig und Echtzeit stehen VOR denen des Backends: Sie
 * sagen, worauf der ganze Weg beruht.
 */
async function rechneWeg(werte: EingabeWerte, wahl: HaltestellenWahl, variante: WegVariante): Promise<Weg> {
  const weg = await holeWeg({
    von: steigpunktAus(wahl.ankunft.fahrt),
    nach: steigpunktAus(wahl.anschluss.fahrt),
    profil: werte.profil,
    variante,
    ziel: `${ortsangabe(werte, 'ab')} (${wahl.anschluss.fahrt.linie})`,
  })
  return { ...weg, hinweise: [...haltestellenHinweise(wahl), ...weg.hinweise] }
}

/**
 * Was die Datenstufe am Weg einschraenkt. Stufe 1 sagt nichts: Bis zum
 * 21.10.2026 stand dort „Präzise Karte“ als Pille - sie sah aus wie ein Knopf,
 * der eine Karte oeffnet, und im Bahnhof gibt es keine (Julian).
 */
const STUFEN_VORBEHALT: Record<number, string> = {
  2: 'Teildaten',
  3: 'ca.-Angaben',
}

/**
 * Die Bildschirme, auf denen eine Reise laeuft: Hier tickt die Uhr und hier
 * haengt der Live-Strom. `meldungen` gehoert dazu, seit es ein Dauereintrag
 * ist - eine Seite, die Live-Aenderungen zeigt, muss angeschlossen sein,
 * solange sie offen ist.
 */
const AUF_REISE: Bildschirm[] = ['dashboard', 'navigation', 'meldungen']

/** 'HH:MM' → heutiger Zeitpunkt; kurz nach Mitternacht zählt eine frühe Abfahrt als morgen. */
/**
 * Wiedererkennen einer Meldung, die als Mitteilung UND ueber den Live-Strom
 * kam (Konzept Mitteilungen 6.2): `zug|typ|neu`.
 */
function schluesselVon(e: LiveEreignis): string {
  return `${e.zug}|${e.typ}|${e.neu ?? ''}`
}

function heuteUm(hhmm: string): Date {
  return abfahrtUm(hhmm, Date.now())
}

function App() {
  // Startzustand EINMAL aus Adresse und gesicherter Reise (Spec 2026-10-11
  // Seitenuebergaenge, §3/§4): Ein Neuladen auf /weg zeigt wieder den Weg -
  // auch im Bahnhof ohne Netz, wo neu rechnen nicht ginge.
  const [start] = useState(() => {
    const reise = liesReise()
    return { reise, bildschirm: startBildschirm(window.location.pathname, reise !== null, istApp()) }
  })
  const [bildschirm, setzeBildschirmRoh] = useState<Bildschirm>(start.bildschirm)
  // EIN Zeitpunkt fuer alle Zweige - Ampel-Countdown und Schrittanzeige lesen
  // dieselbe Zahl. Gehalten wird er als Zustand, nicht waehrend des Renderns
  // von der Uhr gelesen: `Date.now()` im Render liefert bei jedem Durchlauf
  // etwas anderes, auch bei Durchlaeufen, die React verwirft.
  const [jetzt, setJetzt] = useState(() => Date.now())
  // Beim Seitenwechsel frisch stellen. Ohne das ginge die Ampel mit einer bis
  // zu zehn Sekunden alten Zahl auf - beim Countdown auf einen Anschluss die
  // eine Stelle, an der das auffiele.
  // Alle Aenderungen dieser Reise, neueste zuerst. Bis zum 03.09.2026 stand
  // hier EIN Vorschlag - jedes neue Ereignis ueberschrieb das vorige, und
  // danach war nicht mehr feststellbar, dass es das vorige gegeben hatte.
  // Deshalb gab es auch nichts zu zaehlen.
  const [meldungen, setMeldungen] = useState<Meldung[]>(start.reise?.meldungen ?? [])
  // Fuer den Live-Behandler, ohne ihn bei jeder Meldung neu zu abonnieren.
  const meldungenRef = useRef<Meldung[]>(meldungen)
  useEffect(() => {
    meldungenRef.current = meldungen
  }, [meldungen])
  // Der Bildschirm, von dem aus gewechselt wird - fuer die Richtung des
  // Uebergangs. Als Ref, damit `setBildschirm` stabil bleibt: Viele Rueckrufe
  // haengen an ihm.
  const bildschirmRef = useRef<Bildschirm>(start.bildschirm)
  const setBildschirm = useCallback(
    (naechster: Bildschirm, ausloeser: Ausloeser = 'ablauf', browserAnimiert = false) => {
      const von = bildschirmRef.current
      bildschirmRef.current = naechster
      const wechsle = () => {
        setJetzt(Date.now())
        // Das Lesen ist ein Ereignis, kein Zustandsabgleich: Wer die Seite
        // oeffnet, hat gelesen. Ein Punkt, der dauerhaft steht, verliert seine
        // Warnwirkung - nach der zweiten Meldung schaut niemand mehr hin. Dass
        // es Meldungen GAB, bleibt an der Hervorhebung sichtbar.
        if (naechster === 'meldungen') setMeldungen(alleGelesen)
        setzeBildschirmRoh(naechster)
      }
      if (von === naechster) {
        wechsle()
        return
      }
      // Vorwaerts im Ablauf von rechts, rueckwaerts gespiegelt, ueber die
      // Leiste quer (Spec 2026-10-11 Seitenuebergaenge, §5).
      mitUebergang(uebergangsart(von, naechster, ausloeser), wechsle, { browserAnimiert })
    },
    [],
  )

  // Die Adresse folgt dem Bildschirm: beim ersten Mal ersetzt (aus / wird
  // /eingabe, aus /weg ohne Reise auch), danach ein neuer Eintrag je Wechsel.
  // Kam der Wechsel von der Zurueck-Taste, stimmt die Adresse schon - dann
  // geschieht nichts. Eine Rechtsseite (/impressum) behaelt ihre Adresse.
  const ersteAdresse = useRef(true)
  useEffect(() => {
    const soll = PFAD[bildschirm]
    if (window.location.pathname !== soll && !rechtsseiteAusPfad(window.location.pathname)) {
      if (ersteAdresse.current) {
        window.history.replaceState({ bildschirm }, '', soll + window.location.hash)
      } else {
        window.history.pushState({ bildschirm }, '', soll)
      }
    }
    ersteAdresse.current = false
  }, [bildschirm])
  // Route bleibt nach Berechnung vollständig im Speicher – die Anzeige
  // funktioniert auch, wenn die Verbindung im Bahnhof abreißt (Konzept).
  const [route, setRoute] = useState<RouteErgebnis | null>(start.reise?.route ?? null)
  /**
   * Gehzeiten in Sekunden, geschluesselt nach Variante UND Standort.
   *
   * EIN Speicher fuer beide Knopfreihen, weil beide Achsen zusammen den Weg
   * bestimmen: Am Kopfbahnhof aendert der Standort die Gehzeit ALLER
   * Varianten. Zwei getrennte Listen haetten nach jedem Wechsel die jeweils
   * andere Reihe stillschweigend veralten lassen - Minuten vom alten Standort
   * an den neuen Knoepfen. Hier kann das nicht passieren: Ein Eintrag gilt
   * fuer genau ein Paar, und was einmal geholt ist, bleibt richtig.
   */
  const [gehzeiten, setGehzeiten] = useState<Record<string, number>>(
    start.reise?.gehzeiten ?? {},
  )
  // Spiegelt `gehzeiten` fuer die Nachladeschleifen: Sie laufen NACH dem
  // Zustandswechsel und saehen im Abschluss sonst den Stand von vorher.
  const gehzeitenRef = useRef<Record<string, number>>(start.reise?.gehzeiten ?? {})
  const merkeGehzeit = useCallback(
    (v: RoutenVariante, a: Bahnsteigabschnitt, sek: number) =>
      setGehzeiten((alt) => {
        const neu = { ...alt, [gehzeitSchluessel(v, a)]: sek }
        gehzeitenRef.current = neu
        return neu
      }),
    [],
  )
  const [gewaehlteVariante, setGewaehlteVariante] = useState<RoutenVariante>(
    start.reise?.variante ?? 'schnellste',
  )
  const [gewaehlterStandort, setGewaehlterStandort] = useState<Bahnsteigabschnitt>(
    start.reise?.standort ?? STANDORT_VOREINSTELLUNG,
  )
  const varianten: VariantenStand = useMemo(
    () => ({
      gewaehlt: gewaehlteVariante,
      schnellste: gehzeiten[gehzeitSchluessel('schnellste', gewaehlterStandort)],
      barrierefrei: gehzeiten[gehzeitSchluessel('barrierefrei', gewaehlterStandort)],
      'mit-stopp': gehzeiten[gehzeitSchluessel('mit-stopp', gewaehlterStandort)],
    }),
    [gehzeiten, gewaehlteVariante, gewaehlterStandort],
  )
  const standorte: StandortStand = useMemo(
    () => ({
      gewaehlt: gewaehlterStandort,
      anfang: gehzeiten[gehzeitSchluessel(gewaehlteVariante, 'anfang')],
      mitte: gehzeiten[gehzeitSchluessel(gewaehlteVariante, 'mitte')],
      ende: gehzeiten[gehzeitSchluessel(gewaehlteVariante, 'ende')],
    }),
    [gehzeiten, gewaehlteVariante, gewaehlterStandort],
  )
  // Die aktuelle Route fuer den SSE-Behandler, ohne ihn bei jeder Aenderung
  // neu zu abonnieren.
  const routeRef = useRef<RouteErgebnis | null>(start.reise?.route ?? null)
  useEffect(() => {
    routeRef.current = route
  }, [route])

  // Zurueck/Vor: Der Bildschirm kommt aus der Adresse. Ein reiner
  // Hash-Wechsel (Rechtsseiten) bringt denselben Bildschirm - dann aendert
  // sich nichts. Fehlt die Reise zu einer Adresse, wird der Eintrag ersetzt.
  useEffect(() => {
    const beiZurueck = (e: PopStateEvent) => {
      // Die Zurueck-Wischgeste auf dem iPhone zeigt ihre eigene Animation -
      // zwei uebereinander waeren schlimmer als keine.
      const browserAnimiert =
        (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true
      // Vorwaerts auf eine Rechtsseite: Sie liegt ueber dem Bildschirm, der
      // bleibt, wie er ist (navigation/rechtsseiten.ts).
      if (rechtsseiteAusPfad(window.location.pathname)) return
      const ziel = bildschirmAusPfad(window.location.pathname) ?? 'eingabe'
      if (brauchtReise(ziel) && !routeRef.current) {
        window.history.replaceState(
          { bildschirm: 'eingabe' },
          '',
          PFAD.eingabe + window.location.hash,
        )
        setBildschirm('eingabe', 'verlauf', browserAnimiert)
        return
      }
      setBildschirm(ziel, 'verlauf', browserAnimiert)
    }
    window.addEventListener('popstate', beiZurueck)
    return () => window.removeEventListener('popstate', beiZurueck)
  }, [setBildschirm])
  const [werte, setWerte] = useState<EingabeWerte | null>(start.reise?.werte ?? null)
  const [laden, setLaden] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  /** Variante, die gerade geholt wird - `undefined`, solange nichts laeuft. */
  const [variantenLaden, setVariantenLaden] = useState<RoutenVariante | undefined>(undefined)
  const [variantenFehler, setVariantenFehler] = useState<string | null>(null)
  /** Standort, der gerade geholt wird - `undefined`, solange nichts laeuft. */
  const [standortLaden, setStandortLaden] = useState<Bahnsteigabschnitt | undefined>(undefined)
  const [liveEreignis, setLiveEreignis] = useState<LiveEreignis | null>(null)
  /** Zeitstempel des Tafelausfalls, solange er anhaelt (null = Quelle antwortet). */
  const [quelleWegSeit, setQuelleWegSeit] = useState<string | null>(null)
  const [stand, setStand] = useState<string | null>(null)
  const { status: standortStatus, standort, starteVerfolgung, stoppeVerfolgung, erlaube: erlaubeStandort } =
    useStandort()
  const [erkannt, setErkannt] = useState<Ort[]>([])
  const [standortZuUngenau, setStandortZuUngenau] = useState(false)
  const erkennungLaeuft = useRef(false)
  const erkennungFertig = useRef(false)

  // Genau einmal je Sitzung erkennen – danach bestimmt der Nutzer.
  //
  // Ein zu grober Fix darf den einen Versuch NICHT verbrauchen: Auf dem Handy
  // kommt zuerst die Netzortung (oft ueber 1 km) und erst Sekunden spaeter der
  // GPS-Fix. Deshalb wird erkennungFertig nur gesetzt, wenn wirklich gesucht
  // wurde. Alle Zustandsaenderungen liegen im then(), damit kein synchrones
  // setState im Effect steht.
  useEffect(() => {
    if (!standort || erkennungFertig.current || erkennungLaeuft.current) return
    erkennungLaeuft.current = true
    void erkenneBahnhof(standort)
      .then((ergebnis) => {
        erkennungLaeuft.current = false
        if (ergebnis.ok) {
          erkennungFertig.current = true
          setStandortZuUngenau(false)
          setErkannt(ergebnis.treffer.slice(0, 6))
        } else if (ergebnis.fehler === 'zu-ungenau') {
          setStandortZuUngenau(true)
        } else {
          // Netz- oder DB-Fehler: nicht endlos wiederholen.
          erkennungFertig.current = true
        }
      })
      // Ohne diesen Zweig bliebe `erkennungLaeuft` bei einem Wurf dauerhaft
      // auf true, und die Bedingung oben laesst dann keinen zweiten Versuch
      // mehr zu: Die Erkennung waere fuer die ganze Sitzung tot, ohne dass
      // irgendetwas davon zu sehen waere. `erkenneBahnhof` wirft heute nicht -
      // aber das Flag darf nicht davon abhaengen, dass das so bleibt.
      .catch(() => {
        erkennungLaeuft.current = false
        erkennungFertig.current = true
      })
  }, [standort])

  // Alle 10 s die Uhr nachziehen - fuer den Countdown der Ampel und die
  // Restzeit auf der Angekommen-Seite. Die Schrittanzeige haengt seit dem
  // 02.09.2026 NICHT mehr daran: Weitergeschaltet wird per Knopf.
  useEffect(() => {
    if (!AUF_REISE.includes(bildschirm)) return
    const timer = window.setInterval(() => setJetzt(Date.now()), 10000)
    return () => window.clearInterval(timer)
  }, [bildschirm])

  // Verfolgung laeuft ausschliesslich in der Routenansicht - und nicht in der
  // Einfuehrungstour: Deren Reise ist ein Beispiel. Wer gerade wirklich in
  // Berlin Hbf steht, bekaeme sonst „Angekommen“ am Beispielgleis angeboten.
  useEffect(() => {
    if (bildschirm !== 'dashboard' && bildschirm !== 'navigation') return
    if (vorfuehrungLaeuft()) return
    starteVerfolgung()
    return stoppeVerfolgung
  }, [bildschirm, starteVerfolgung, stoppeVerfolgung])

  // Mitteilungen in der App (Plan App Store, Paket 6). Gefragt wird, sobald
  // eine Reise laeuft - nicht beim Start und nicht in der Einfuehrungstour.
  useEffect(() => {
    if (!AUF_REISE.includes(bildschirm) || vorfuehrungLaeuft()) return
    bereiteMitteilungenVor()
  }, [bildschirm])

  // Erinnerung fuenf Minuten vor der Ankunft - geplant, damit sie auch kommt,
  // wenn iOS die App laengst angehalten hat. Neu bei jeder Aenderung von
  // Ankunftszeit oder Anschlussgleis, weg mit der Reise.
  // Kommt die Erinnerung vom Server (`plattform/push.ts`), faellt die lokale
  // weg; scheitert eine spaetere Anmeldung, wird sie neu geplant.
  const reiseLaeuft = route !== null
  const erinnerungAnkunft = werte?.ankunftZeit
  const erinnerungBahnhof = werte?.bahnhofName
  const erinnerungGleis = werte?.gleisAb
  const erinnerungZug = werte?.zugAbAnzeige ?? werte?.zugAbName
  const [erinnerungLokal, setErinnerungLokal] = useState(true)
  useEffect(() => hoereAufPushStand(() => setErinnerungLokal(!erinnerungVomServer())), [])
  useEffect(() => {
    if (!reiseLaeuft || !erinnerungAnkunft || !erinnerungBahnhof || !erinnerungGleis) return
    if (vorfuehrungLaeuft() || !erinnerungLokal) return
    planeErinnerung({
      ankunft: heuteUm(erinnerungAnkunft),
      bahnhofName: erinnerungBahnhof,
      gleisAb: erinnerungGleis,
      zugAbName: erinnerungZug,
    })
  }, [reiseLaeuft, erinnerungAnkunft, erinnerungBahnhof, erinnerungGleis, erinnerungZug, erinnerungLokal])

  // Server-Mitteilungen (Konzept Mitteilungen 6.2): Die laufende Reise wird
  // beim Server angemeldet, bei jeder Aenderung von Zuegen, Gleisen, Zeiten
  // oder Gehzeit neu (gedrosselt, gleiche Reise = kein Aufruf). Nur in der
  // App und nie in der Einfuehrungstour - das prueft `push.ts` selbst.
  useEffect(() => {
    if (!AUF_REISE.includes(bildschirm) || !route || !werte) return
    meldeAnWennNoetig(reiseFuerWache(werte, route, new Date()))
  }, [bildschirm, route, werte])

  // Springt die Ampel auf Rot, waehrend die App im Hintergrund ist, sagt es
  // eine Mitteilung. Dieselbe Rechnung wie auf der Uebersicht.
  const anschlussFarbe: Ampelfarbe | null = (() => {
    if (!AUF_REISE.includes(bildschirm) || !route || !werte?.abfahrtZeit) return null
    if (heuteUm(werte.abfahrtZeit).getTime() - jetzt < -ABGEFAHREN_KULANZ_MS) return null
    const umstieg = umstiegVon(werte, jetzt)!
    // Ein von Anfang an unerreichbarer Anschluss ist beim Start schon rot:
    // `wirdRot` meldet nur den Wechsel von gruen/gelb, nicht den Start.
    return umstieg.unerreichbar ? 'rot' : ampelFarbe(umstieg.restSek, route.gehzeitSek)
  })()
  const letzteFarbe = useRef<Ampelfarbe | null>(null)
  useEffect(() => {
    const vorher = letzteFarbe.current
    letzteFarbe.current = anschlussFarbe
    if (wirdRot(vorher, anschlussFarbe) && werte && !vorfuehrungLaeuft()) teileGefaehrdungMit(werte.gleisAb)
  }, [anschlussFarbe, werte])

  // Nutzungszaehlung der App mit Einwilligung (Plan App Store, Paket 4): die
  // Bildschirme, wie auf der Website die Seitenaufrufe. Im Browser nichts.
  const einwilligung = useEinwilligung()
  useEffect(() => {
    zaehleInApp(`bildschirm-${PFAD[bildschirm].slice(1)}`)
  }, [bildschirm])

  // „An Umstieg senden“ (Plan App Store, Paket 7): Kommt eine geteilte
  // Verbindung an, geht es auf die Eingabe - dort oeffnet sich der Dialog
  // „Reise importieren“ mit dem Text. Eine laufende Reise bleibt gesichert.
  useEffect(
    () =>
      beobachteUebergabe(() => {
        if (bildschirmRef.current !== 'eingabe') setBildschirm('eingabe')
      }),
    [setBildschirm],
  )

  // In der App bleibt der Bildschirm an, solange der Weg zu sehen ist.
  useEffect(() => {
    if (bildschirm !== 'navigation') return
    halteBildschirmWach(true)
    return () => halteBildschirmWach(false)
  }, [bildschirm])

  // Wie weit der Nutzer sich durchgetippt hat. Summe der Weiter- und
  // Zurueck-Tipps; die Uhr redet hier nicht mehr mit (siehe fortschritt.ts).
  const [versatz, setVersatz] = useState(start.reise?.versatz ?? 0)
  // Die vier Messpunkte aus BRIEF.md 3, je Reise genau einmal (analytik/messpunkte.ts).
  const { neueReise } = useMesspunkte(
    bildschirm,
    route ? schrittPosition(versatz, route.schritte.length) : 0,
    start,
  )

  // Gesichert wird nur auf den Reise-Bildschirmen - nach „Angekommen"
  // schriebe sonst schon das Leeren der Meldungen die eben geloeschte Reise
  // zurueck. Wer danach ueber die Leiste zur Uebersicht geht, setzt die Reise
  // fort; dann wird wieder gesichert.
  useEffect(() => {
    if (!AUF_REISE.includes(bildschirm) || !route || !werte) return
    schreibeReise({
      werte,
      route,
      variante: gewaehlteVariante,
      standort: gewaehlterStandort,
      gehzeiten,
      meldungen,
      versatz,
    })
  }, [bildschirm, route, werte, gewaehlteVariante, gewaehlterStandort, gehzeiten, meldungen, versatz])

  const ankunft = useRef(ANKUNFT_START)
  const [ankunftVorschlag, setAnkunftVorschlag] = useState(false)

  useEffect(() => {
    if (bildschirm !== 'dashboard' && bildschirm !== 'navigation' || !standort || !route) return
    const ziel = zielKoordinate(route)
    // Stufe 3 und fehlender Zielmarker liefern null – dann bleibt nur der
    // manuelle Knopf, eine Pruefung gegen konstruierte Koordinaten waere sinnlos.
    if (!ziel) return
    const ergebnis = pruefeAnkunft(ankunft.current, standort, ziel, Date.now())
    ankunft.current = ergebnis.zustand
    setAnkunftVorschlag(ergebnis.vorschlagen)
  }, [bildschirm, standort, route])

  // Rechtsseiten mit eigener Adresse (/impressum, /datenschutz) - bis zum
  // 21.10.2026 ueber den Hash, den die Reichweitenmessung nicht sah.
  const rechtsseite = useRechtsseite()
  /** Die Tour wird gerade nachgeladen - der „i“-Knopf wartet so lange. */
  const [tourLaedt, setTourLaedt] = useState(false)
  // Die Vorgabe gilt fuer den ersten Aufbau der Eingabe nach der Tour, nicht
  // fuer jeden spaeteren: Danach liest sie wieder den abgeschickten Entwurf.
  useEffect(() => setzeFormularVorgabe(null), [])

  /**
   * Geholte Routen je Variante und Standort (04.12.2026): Ein Wechsel zurueck
   * auf eine schon geladene Route kostet keine Anfrage mehr. Vorher lief, wer
   * zwischen den Varianten wechselte, nach wenigen Tipps in die Grenze des
   * Backends (14 Routen je Minute, HTTP 429).
   */
  const [routenSpeicher] = useState(() => erzeugeRoutenSpeicher(holeRoute))

  const berechne = useCallback(async (eingabe: EingabeWerte) => {
    setLaden(true)
    setFehler(null)
    // Eine neue Reise: Die gemerkten Routen gehoeren zur vorigen.
    routenSpeicher.leere()
    // Eine neue Rechnung raeumt den Variantenfehler mit weg - er gehoert zur
    // vorigen Reise und stuende sonst noch am neuen Dashboard.
    setVariantenFehler(null)
    // Eine neue Reise faengt mit einem leeren Gehzeit-Speicher an: Die alten
    // Minuten gehoeren zu einem anderen Bahnhof.
    setGehzeiten({})
    gehzeitenRef.current = {}
    // Haltestellenpfad: zwei Fusswege statt drei Routen und drei Standorte -
    // MOTIS kennt den Steig, nicht die Stelle am Bahnsteig.
    const wahl = eingabe.haltestellen
    if (wahl) {
      const gewaehlt = wegVariante(eingabe.variante)
      const amSteig = STANDORT_VOREINSTELLUNG
      try {
        const haupt = await rechneWeg(eingabe, wahl, gewaehlt)
        setLaden(false)
        setWerte({ ...eingabe, variante: gewaehlt, abschnitt: amSteig })
        setRoute(haupt)
        setGewaehlteVariante(gewaehlt)
        setGewaehlterStandort(amSteig)
        merkeGehzeit(gewaehlt, amSteig, haupt.gehzeitSek)
        setVersatz(0)
        setBildschirm('dashboard')
      } catch (e) {
        setLaden(false)
        const code = e instanceof RouteFehler ? e.code : 'netz'
        const detail = e instanceof RouteFehler ? e.message : undefined
        setFehler(FEHLER_TEXTE[code] ?? detail ?? 'Unbekannter Fehler.')
        return
      }
      // Die andere Variante nur fuer die Minuten am Knopf. Scheitert sie,
      // steht der Knopf ohne Minuten - wie im Bahnhofspfad.
      const andere: WegVariante = gewaehlt === 'schnellste' ? 'barrierefrei' : 'schnellste'
      await rechneWeg(eingabe, wahl, andere)
        .then((w) => merkeGehzeit(andere, amSteig, w.gehzeitSek))
        .catch(() => undefined)
      return
    }
    const ohneStandort = {
      eva: eingabe.eva,
      gleisAn: eingabe.gleisAn,
      gleisAb: eingabe.gleisAb,
      profil: eingabe.profil,
      zugAn: eingabe.zugAn,
      vonHalt: eingabe.vonHalt,
      nachHalt: eingabe.nachHalt,
      wagen: eingabe.wagenAn || undefined,
    }
    // NICHT `standort` - so heisst in dieser Datei die GPS-Position.
    const standortAmGleis = eingabe.abschnitt
    const basis = { ...ohneStandort, abschnitt: standortAmGleis }
    const gewaehlt = ersteVariante(eingabe.variante)
    try {
      await ladeVarianten(
        basis,
        gewaehlt,
        routenSpeicher.hole,
        (haupt) => {
          setLaden(false)
          setWerte(eingabe)
          setRoute(haupt)
          setGewaehlteVariante(gewaehlt)
          setGewaehlterStandort(standortAmGleis)
          merkeGehzeit(gewaehlt, standortAmGleis, haupt.gehzeitSek)
          setVersatz(0)
          setBildschirm('dashboard')
        },
        (variante, sek) => merkeGehzeit(variante, standortAmGleis, sek),
      )
      // Erst die Varianten, dann die beiden anderen Standorte - in dieser
      // Reihenfolge, weil die Variantenknoepfe direkt unter der Ampel stehen
      // und zuerst gelesen werden.
      await ladeStandorte(ohneStandort, gewaehlt, standortAmGleis, routenSpeicher.hole, (a, sek) =>
        merkeGehzeit(gewaehlt, a, sek),
      )
    } catch (e) {
      setLaden(false)
      const code = e instanceof RouteFehler ? e.code : 'netz'
      const detail = e instanceof RouteFehler ? e.message : undefined
      setFehler(FEHLER_TEXTE[code] ?? detail ?? 'Unbekannter Fehler.')
    }
    // `setBildschirm` ist selbst ein useCallback ohne Abhaengigkeiten und
    // damit stabil - anders als der nackte Setter davor kann der Linter das
    // nicht sehen und will ihn genannt haben.
  }, [setBildschirm, merkeGehzeit, routenSpeicher])

  /**
   * Variante wechseln.
   *
   * Bis zum 07.09.2026 lief das ueber `berechne` - und damit ueber
   * `ladeVarianten`, das ALLE drei Varianten holt. Ein Tipp kostete drei
   * Anfragen statt einer, und `setVarianten` ersetzte dabei den ganzen Stand:
   * Die Minuten der uebrigen Knoepfe verschwanden und trudelten einzeln
   * wieder ein.
   *
   * Schwerer wog, was dabei unsichtbar blieb. `berechne` meldet Fortschritt
   * ueber `laden` und `fehler` - beide werden ausschliesslich an `Eingabe`
   * gezeichnet. Auf dem Dashboard passierte nach dem Tippen also nichts:
   * kein Ladehinweis waehrend der Anfrage, keine Meldung, wenn sie mit 404
   * zurueckkam ("Keine barrierefreie Route gefunden", "Kein WC und kein
   * Kiosk auf dem Weg gefunden"). In der Mobilabnahme fuehlte sich die Zeile
   * deshalb tot an.
   *
   * Jetzt holt der Wechsel genau die eine Variante und fuehrt seinen
   * Fortschritt selbst - sichtbar am Knopf, der getippt wurde.
   */
  const waehleVariante = useCallback(
    (v: RoutenVariante) => {
      if (!werte || v === gewaehlteVariante || variantenLaden !== undefined) return
      const standortAmGleis = werte.abschnitt
      const wahl = werte.haltestellen
      if (wahl && v === 'mit-stopp') return
      setVariantenLaden(v)
      setVariantenFehler(null)
      if (wahl) {
        void rechneWeg(werte, wahl, wegVariante(v))
          .then((neu) => {
            setRoute(neu)
            setWerte({ ...werte, variante: v })
            setGewaehlteVariante(v)
            merkeGehzeit(v, standortAmGleis, neu.gehzeitSek)
            setVersatz(0)
          })
          .catch((e: unknown) => {
            const code = e instanceof RouteFehler ? e.code : 'netz'
            const detail = e instanceof RouteFehler ? e.message : undefined
            setVariantenFehler(detail || FEHLER_TEXTE[code] || 'Dieser Weg liess sich nicht berechnen.')
          })
          .finally(() => setVariantenLaden(undefined))
        return
      }
      const ohneStandort = {
        eva: werte.eva,
        gleisAn: werte.gleisAn,
        gleisAb: werte.gleisAb,
        profil: werte.profil,
        zugAn: werte.zugAn,
        vonHalt: werte.vonHalt,
        nachHalt: werte.nachHalt,
        wagen: werte.wagenAn || undefined,
      }
      const parameter = { ...ohneStandort, abschnitt: standortAmGleis, variante: v }
      const uebernimm = (neu: RouteErgebnis) => {
        setRoute(neu)
        setWerte({ ...werte, variante: v })
        setGewaehlteVariante(v)
        merkeGehzeit(v, standortAmGleis, neu.gehzeitSek)
        setVersatz(0)
        // Die Standortknoepfe zeigen Minuten der NEUEN Variante - die
        // fehlenden nachholen, was schon im Speicher liegt, nicht zweimal.
        // Im Hintergrund (04.12.2026): Bis dahin hielt das die Knoepfe
        // gesperrt, obwohl die Route laengst auf dem Schirm stand.
        void ladeStandorte(
          ohneStandort,
          v,
          standortAmGleis,
          routenSpeicher.hole,
          (a, sek) => merkeGehzeit(v, a, sek),
          (a) => gehzeitenRef.current[gehzeitSchluessel(v, a)] !== undefined,
        )
      }
      // Schon geladen (beim Start fuer die Minuten oder bei einem frueheren
      // Wechsel): ohne Anfrage und ohne Ladeanzeige.
      const gemerkt = routenSpeicher.gemerkt(parameter)
      if (gemerkt) {
        setVariantenLaden(undefined)
        uebernimm(gemerkt)
        return
      }
      void routenSpeicher
        .hole(parameter)
        .then(uebernimm)
        .catch((e: unknown) => {
          // Der Fehlertext des Backends ist hier der bessere: Er nennt den
          // Grund ("kein nutzbarer Aufzug", "kein WC und kein Kiosk"),
          // waehrend FEHLER_TEXTE nur die Gattung kennt.
          const detail = e instanceof RouteFehler ? e.message : undefined
          const code = e instanceof RouteFehler ? e.code : 'netz'
          setVariantenFehler(detail || FEHLER_TEXTE[code] || 'Diese Route liess sich nicht berechnen.')
        })
        .finally(() => setVariantenLaden(undefined))
    },
    [werte, gewaehlteVariante, variantenLaden, merkeGehzeit, routenSpeicher],
  )

  /**
   * Standort am Ankunftsgleis wechseln.
   *
   * Der Zwilling von `waehleVariante`, und aus demselben Grund eigenstaendig:
   * Ein Wechsel holt GENAU EINE Route und fuehrt seinen Fortschritt am
   * getippten Knopf. Nur der Weg selbst ist hier ein anderer - er kann sich
   * vollstaendig aendern, nicht nur in der Laenge. An Leipzig Hbf, Gleis 6
   * nach 16, fuehrt „Anfang" durch die Unterfuehrung und „Ende" ueber den
   * Bahnhofskopf: andere Ebenen, andere Treppen, andere Schritte.
   */
  const waehleStandort = useCallback(
    (a: Bahnsteigabschnitt) => {
      if (!werte || a === gewaehlterStandort || standortLaden !== undefined) return
      // An Haltestellen gibt es keinen Standort am Bahnsteig (keine Knoepfe).
      if (werte.haltestellen) return
      const variante = gewaehlteVariante
      const ohneStandort = {
        eva: werte.eva,
        gleisAn: werte.gleisAn,
        gleisAb: werte.gleisAb,
        profil: werte.profil,
        zugAn: werte.zugAn,
        vonHalt: werte.vonHalt,
        nachHalt: werte.nachHalt,
        wagen: werte.wagenAn || undefined,
      }
      const uebernimm = (neu: RouteErgebnis) => {
        setRoute(neu)
        setWerte({ ...werte, abschnitt: a })
        setGewaehlterStandort(a)
        merkeGehzeit(variante, a, neu.gehzeitSek)
        // Der Fortschritt in der Schrittliste gehoert zum alten Weg.
        setVersatz(0)
        // Die Variantenknoepfe zeigen jetzt Minuten fuer den NEUEN Standort -
        // im Hintergrund, die Knoepfe sind schon wieder frei (04.12.2026).
        void ladeWeitereVarianten(
          { ...ohneStandort, abschnitt: a },
          variante,
          routenSpeicher.hole,
          (v, sek) => merkeGehzeit(v, a, sek),
          (v) => gehzeitenRef.current[gehzeitSchluessel(v, a)] !== undefined,
        )
      }
      setVariantenFehler(null)
      const parameter = { ...ohneStandort, abschnitt: a, variante }
      const gemerkt = routenSpeicher.gemerkt(parameter)
      if (gemerkt) {
        uebernimm(gemerkt)
        return
      }
      setStandortLaden(a)
      void routenSpeicher
        .hole(parameter)
        .then(uebernimm)
        .catch((e: unknown) => {
          const detail = e instanceof RouteFehler ? e.message : undefined
          const code = e instanceof RouteFehler ? e.code : 'netz'
          setVariantenFehler(detail || FEHLER_TEXTE[code] || 'Diese Route liess sich nicht berechnen.')
        })
        .finally(() => setStandortLaden(undefined))
    },
    [werte, gewaehlterStandort, gewaehlteVariante, standortLaden, merkeGehzeit, routenSpeicher],
  )

  // Live-Überwachung, solange eine Route offen ist.
  //
  // Ein Gleiswechsel wird NICHT mehr still übernommen. Bisher rechnete die App
  // neu und schrieb das neue Gleis in die Eingabewerte – der Nutzer erfuhr es
  // hinterher aus einem Banner. Jetzt entsteht ein Vorschlag, den er auf dem
  // Störungsbildschirm annimmt oder verwirft.
  //
  // Abhaengig von „auf Reise“, nicht vom Bildschirm selbst: Bis zum 19.10.2026
  // baute jeder Reiterwechsel den Strom ab und neu auf. Kamen die neuen
  // Verbindungen schneller an als die Abmeldungen, wies der Server den Strom
  // ab (Browserpruefung). Welche Seite gerade offen ist, lesen die Behandler
  // ueber `bildschirmRef`.
  const aufReise = AUF_REISE.includes(bildschirm)

  // Server-Mitteilungen nachtragen (Konzept Mitteilungen 6.2, Entscheidung
  // A): Ein Ereignis aus einer Mitteilung geht durch DIESELBE Behandlung wie
  // eines aus dem Live-Strom - der Live-Effekt legt sie in `ereignisRef`. Was
  // ankommt, bevor der Effekt steht (Kaltstart per Antippen), wartet.
  const ereignisRef = useRef<((roh: LiveEreignis) => void) | null>(null)
  const nachzutragen = useRef<LiveEreignis[]>([])
  const trageNach = useCallback((e: LiveEreignis) => {
    const schluessel = schluesselVon(e)
    const schonDa =
      meldungenRef.current.some((m) => schluesselVon(m.ereignis) === schluessel) ||
      nachzutragen.current.some((w) => schluesselVon(w) === schluessel)
    if (schonDa) return
    if (ereignisRef.current) ereignisRef.current(e)
    else nachzutragen.current.push(e)
  }, [])
  /** Fuer den Live-Effekt: Behandlung bekanntgeben, Wartendes abarbeiten, beim Abbau zuruecknehmen. */
  const mitNachtrag = useCallback((verarbeite: (roh: LiveEreignis) => void, beende: () => void) => {
    ereignisRef.current = verarbeite
    for (const e of nachzutragen.current.splice(0)) verarbeite(e)
    return () => {
      beende()
      if (ereignisRef.current === verarbeite) ereignisRef.current = null
    }
  }, [])

  // Zuerst die noch zugestellten Mitteilungen - beim Oeffnen und bei jedem
  // Zurueckkommen in den Vordergrund.
  useEffect(() => {
    if (!aufReise || vorfuehrungLaeuft()) return
    const hole = () =>
      void holeZugestellte().then((liste) => {
        for (const m of liste) if (m.ereignis) trageNach(m.ereignis)
      })
    hole()
    const beiSichtbar = () => {
      if (document.visibilityState === 'visible') hole()
    }
    document.addEventListener('visibilitychange', beiSichtbar)
    return () => document.removeEventListener('visibilitychange', beiSichtbar)
  }, [aufReise, trageNach])

  // Angetippt: eintragen und dorthin, wo die Mitteilung hinfuehrt. Bei der
  // Aktion „Weg zu Gleis …" nach einem Gleiswechsel wartet der Wechsel auf
  // den Vorschlag (die Route wird erst gerechnet) - `wegNachVorschlag`.
  const wegNachVorschlag = useRef<string | null>(null)
  const antippenRef = useRef<(m: ZugestellteMeldung) => void>(() => undefined)
  useEffect(() => {
    antippenRef.current = (m: ZugestellteMeldung) => {
      if (vorfuehrungLaeuft() || !routeRef.current) return
      if (m.ereignis) trageNach(m.ereignis)
      if (m.verbindung && m.aktion === 'weg') {
        setBildschirm('eingabe')
        return
      }
      if (m.ereignis?.typ === 'gleiswechsel') {
        if (m.aktion === 'weg') wegNachVorschlag.current = schluesselVon(m.ereignis)
        setBildschirm('meldungen')
        return
      }
      setBildschirm(m.aktion === 'weg' ? 'navigation' : 'dashboard')
    }
  })
  useEffect(() => hoereAufAntippen((m) => antippenRef.current(m)), [])

  // Zuege aus einem Reisetext, die beim Import noch nicht in der Tafel
  // standen, unterwegs weiter suchen - sonst erkennt der Live-Strom sie nie.
  useZugabgleich(werte, aufReise && !vorfuehrungLaeuft(), setWerte)
  useEffect(() => {
    // Auch auf der Meldungsseite - ihr leerer Zustand sagt zu, dass noch
    // hingehoert wird, und der Zeitstempel daneben belegt es. Waere der Strom
    // dort geschlossen, waere beides unwahr, sobald jemand die Seite offen
    // laesst.
    if (!aufReise || !werte) return
    const wahl = werte.haltestellen
    if (!wahl && !werte.eva) return

    /** Herzschlag und Quellenstand - fuer beide Pfade gleich. `true` = erledigt. */
    const zustand = (ereignis: LiveEreignis): boolean => {
      if (ereignis.typ === 'heartbeat') {
        setStand(ereignis.zeitstempel)
        return true
      }
      // Der Quellenausfall ist ein Zustand, keine Meldung: kein Ruetteln,
      // kein Eintrag im Verlauf, keine Stoermeldung ueber der Seite. Er
      // steht, bis die Quelle wieder antwortet (Degradationstabelle Z. 2).
      if (ereignis.typ === 'quelle-weg') {
        setQuelleWegSeit(ereignis.zeitstempel)
        return true
      }
      if (ereignis.typ === 'quelle-da') {
        setQuelleWegSeit(null)
        return true
      }
      return false
    }
    const vermerke = (ereignis: LiveEreignis) =>
      setMeldungen((liste) => {
        const ergaenzt = ergaenze(liste, ereignis)
        return bildschirmRef.current === 'meldungen' ? alleGelesen(ergaenzt) : ergaenzt
      })

    // Haltestellenpfad (Umstieg 2.0): EIN Strom fuer beide Haltestellen. Die
    // Ereignisse tragen die Fahrt-ID; welche der beiden Fahrten gemeint ist,
    // entscheidet, was sich aendert.
    if (wahl) {
      const verarbeiteEreignis = (roh: LiveEreignis) => {
          if (zustand(roh)) return
          const seite =
            roh.zug === wahl.anschluss.fahrt.fahrtId
              ? 'anschluss'
              : roh.zug === wahl.ankunft.fahrt.fahrtId
                ? 'ankunft'
                : null
          if (!seite) return
          // Nach einer Neuverbindung meldet der Server einen Ausfall erneut
          // (er hat keine Grundlinie mehr). Einmal reicht.
          if (
            roh.typ === 'ausfall' &&
            meldungenRef.current.some((m) => m.ereignis.typ === 'ausfall' && m.ereignis.zug === roh.zug)
          ) {
            return
          }
          // „Bus 245“ statt „245“ - die Meldung steht ohne Tafel daneben.
          // `seite` und `haltWort` braucht der Meldungstext: Er kennt die
          // Fahrten nicht und sagte sonst „Abfahrt“ und „Steig“ zu allem.
          const betroffen = wahl[seite].fahrt
          const ereignis: LiveEreignis = {
            ...roh,
            anzeige: linienName(betroffen),
            seite: seite === 'ankunft' ? 'an' : 'ab',
            haltWort: haltWort(betroffen),
          }
          setLiveEreignis(ereignis)
          meldeEreignisSpuerbar()
          teileEreignisMit(ereignis)

          if (ereignis.typ === 'verspaetung' && ereignis.neu) {
            // Wie im Bahnhofspfad auf dem letzten Vorschlag aufsetzen. Eine
            // verspaetete Ankunft aendert die Ankunftszeit, nicht die Abfahrt.
            const feld = seite === 'anschluss' ? 'abfahrtZeit' : 'ankunftZeit'
            setMeldungen((liste) => {
              const basis = liste[0]?.vorschlag
              const ergaenzt = ergaenze(liste, ereignis, {
                route: basis?.route ?? routeRef.current!,
                werte: { ...(basis?.werte ?? werte), [feld]: ereignis.neu! },
                anlass: ereignis,
              })
              return bildschirmRef.current === 'meldungen' ? alleGelesen(ergaenzt) : ergaenzt
            })
            return
          }
          // Ein Ausfall hat keinen Ersatzweg - nur die Meldung.
          if (ereignis.typ === 'ausfall') {
            vermerke(ereignis)
            return
          }
          if (ereignis.typ !== 'gleiswechsel') return
          // Steigwechsel: Das Ereignis nennt nur den Namen des neuen Steigs,
          // der Weg braucht seine Koordinate - also die Tafel neu holen und
          // die Fahrt darin wiederfinden. Die Meldung steht sofort.
          vermerke(ereignis)
          const { ort, fahrt } = wahl[seite]
          void holeHaltestellenTafel(ort, seite === 'ankunft' ? 'arr' : 'dep')
            .then(async (tafel) => {
              const neueFahrt = tafel.ok ? tafel.eintraege.find((e) => e.fahrtId === fahrt.fahrtId) : undefined
              // Die Tafel liegt bis zu 30 s im Zwischenspeicher und kann den
              // alten Steig noch tragen. Ein Weg dorthin waere ein Vorschlag
              // zum falschen Steig - dann lieber keiner.
              if (!neueFahrt || (neueFahrt.steigIst ?? neueFahrt.steigSoll) !== ereignis.neu) return
              const neueWahl: HaltestellenWahl = { ...wahl, [seite]: { ort, fahrt: neueFahrt } }
              const steig = neueFahrt.steigIst ?? neueFahrt.steigSoll ?? ''
              const neueWerte: EingabeWerte = {
                ...werte,
                haltestellen: neueWahl,
                ...(seite === 'ankunft' ? { gleisAn: steig } : { gleisAb: steig }),
              }
              const neueRoute = await rechneWeg(neueWerte, neueWahl, wegVariante(werte.variante))
              setMeldungen((liste) =>
                setzeVorschlag(liste, liste.find((m) => m.ereignis === ereignis)?.nr ?? -1, {
                  route: neueRoute,
                  werte: neueWerte,
                  anlass: ereignis,
                }),
              )
            })
            .catch(() => undefined)
      }
      return mitNachtrag(
        verarbeiteEreignis,
        verbindeHaltestelleLive({
          an: wahl.ankunft.ort,
          ab: wahl.anschluss.ort,
          fahrtAn: wahl.ankunft.fahrt.fahrtId,
          fahrtAb: wahl.anschluss.fahrt.fahrtId,
          onWiederverbunden: () => void berechne(werte),
          onEreignis: verarbeiteEreignis,
        }),
      )
    }

    const verarbeiteEreignis = (roh: LiveEreignis) => {
        if (zustand(roh)) return
        // Der Strom meldet beide Zuege. Ohne die Seite wurde eine verspaetete
        // ANKUNFT bis zum 18.10.2026 zur neuen Abfahrtszeit des Anschlusses -
        // und die Ampel rechnete mit einer Abfahrt, die es nicht gab.
        const betrifftAnkunftszug = roh.zug !== undefined && roh.zug === werte.zugAnName && roh.zug !== werte.zugAbName
        const ereignis: LiveEreignis = { ...roh, seite: betrifftAnkunftszug ? 'an' : 'ab' }
        setLiveEreignis(ereignis)
        meldeEreignisSpuerbar()
        teileEreignisMit(ereignis)

        // Eine neue Abfahrtszeit aendert die Restzeit, nicht den Weg - die
        // Route bleibt, nur die Zeit wird neu. Ein Gleiswechsel dagegen
        // braucht eine neue Berechnung.
        if (ereignis.typ === 'verspaetung' && ereignis.neu) {
          // Auf dem letzten Vorschlag aufsetzen, nicht daneben: Liegt ein
          // noch nicht uebernommener Gleiswechsel vor, traegt die neueste
          // Meldung beides - neues Gleis UND neue Zeit. Sonst waere nach
          // einer Verspaetung der Gleiswechsel nicht mehr uebernehmbar, denn
          // uebernehmen laesst sich nur die neueste.
          setMeldungen((liste) => {
            const basis = liste[0]?.vorschlag
            const ergaenzt = ergaenze(liste, ereignis, {
              route: basis?.route ?? routeRef.current!,
              werte: { ...(basis?.werte ?? werte), [betrifftAnkunftszug ? 'ankunftZeit' : 'abfahrtZeit']: ereignis.neu! },
              anlass: ereignis,
            })
            // Wer die Seite offen hat, liest mit.
            return bildschirmRef.current === 'meldungen' ? alleGelesen(ergaenzt) : ergaenzt
          })
          return
        }
        if (ereignis.typ !== 'gleiswechsel' || !ereignis.neu) return
        const betrifftAnkunft = ereignis.zug === werte.zugAnName
        const neueWerte: EingabeWerte = {
          ...werte,
          gleisAn: betrifftAnkunft ? ereignis.neu : werte.gleisAn,
          gleisAb: betrifftAnkunft ? werte.gleisAb : ereignis.neu,
        }
        // Die Meldung entsteht SOFORT, die Route wird nachgetragen. Entstuende
        // sie erst mit der Route, zaehlte ein fehlgeschlagener Abruf gar
        // nicht - und der Reisende erfuehre vom Wechsel allein aus dem
        // Banner, das er wegwischen kann.
        vermerke(ereignis)
        // Berechnen ja, anwenden nein. Schlägt es fehl, bleibt die Meldung
        // ohne Route stehen und sagt das auch.
        void holeRoute({
          eva: neueWerte.eva,
          gleisAn: neueWerte.gleisAn,
          gleisAb: neueWerte.gleisAb,
          profil: neueWerte.profil,
          variante: neueWerte.variante,
          // Der gewaehlte Standort gehoert mitgerechnet. Ohne ihn faellt der
          // Vorschlag still auf die Bahnsteigmitte zurueck - und zeigt, am
          // Kopfbahnhof, einen anderen Weg als den, der gerade auf dem Schirm
          // steht, ohne dass irgendetwas das sagt.
          abschnitt: neueWerte.abschnitt,
          zugAn: neueWerte.zugAn,
          vonHalt: neueWerte.vonHalt,
          nachHalt: neueWerte.nachHalt,
          wagen: neueWerte.wagenAn || undefined,
        })
          .then((neueRoute) =>
            setMeldungen((liste) =>
              // Die Meldung wird ueber ihr Ereignis wiedergefunden - in der
              // Zwischenzeit koennen weitere dazugekommen sein.
              setzeVorschlag(liste, liste.find((m) => m.ereignis === ereignis)?.nr ?? -1, {
                route: neueRoute,
                werte: neueWerte,
                anlass: ereignis,
              }),
            ),
          )
          .catch(() => undefined)
    }
    return mitNachtrag(
      verarbeiteEreignis,
      verbindeLive({
        eva: werte.eva,
        zugAn: werte.zugAnName,
        zugAb: werte.zugAbName,
        onWiederverbunden: () => void berechne(werte),
        onEreignis: verarbeiteEreignis,
      }),
    )
  }, [aufReise, werte, berechne, mitNachtrag])

  // „Weg zu Gleis …" aus einer Mitteilung: sobald der Vorschlag gerechnet
  // ist, uebernehmen und den Weg oeffnen. Scheitert die Rechnung, bleibt
  // die Meldungsseite offen - dort steht, dass es keinen Weg gibt.
  const uebernimmRef = useRef(uebernimmVorschlag)
  useEffect(() => {
    uebernimmRef.current = uebernimmVorschlag
  })
  useEffect(() => {
    const gesucht = wegNachVorschlag.current
    if (!gesucht) return
    const meldung = meldungen.find((m) => schluesselVon(m.ereignis) === gesucht)
    if (!meldung?.vorschlag) return
    wegNachVorschlag.current = null
    uebernimmRef.current(meldung, 'navigation')
  }, [meldungen])

  const zurueckVonRechtsseite = () => schliesseRechtsseite(PFAD[bildschirm])
  if (rechtsseite === 'impressum') return <Impressum onZurueck={zurueckVonRechtsseite} />
  if (rechtsseite === 'datenschutz') return <Datenschutz onZurueck={zurueckVonRechtsseite} />
  if (rechtsseite === 'daten') return <Daten onZurueck={zurueckVonRechtsseite} />

  // Eine Aenderung an Gleis oder Abfahrtszeit ist zu wichtig, um sie erst
  // beim naechsten Seitenwechsel zu zeigen - die Meldung liegt deshalb ueber
  // JEDER Seite.
  // Der Ausfall der Echtzeitquelle gehoert aus demselben Grund ueber jede
  // Seite (Degradationstabelle Zeile 2) - deshalb steht er hier neben der
  // Stoermeldung und nicht an den fuenf Einbaustellen einzeln.
  const meldung = (
    <>
      {quelleWegSeit ? <QuelleWeg seit={quelleWegSeit} /> : null}
      {liveEreignis && liveEreignis.typ !== 'heartbeat' ? (
        <Stoermeldung
          ereignis={liveEreignis}
          onAnsehen={() => {
            setLiveEreignis(null)
            setBildschirm('meldungen')
          }}
          onSchliessen={() => setLiveEreignis(null)}
        />
      ) : null}
    </>
  )

  function uebernimmVorschlag(angenommen: Meldung, danach: Bildschirm) {
    if (!angenommen.vorschlag) return
    const uebernommen = angenommen.vorschlag
    setWerte(uebernommen.werte)
    setRoute(uebernommen.route)
    // Der Gehzeit-Speicher gehoerte zum ALTEN Gleis. Ihn stehen zu
    // lassen hiesse, an Standort- und Variantenknoepfen Minuten zu
    // zeigen, die fuer eine Route gerechnet wurden, die es nicht mehr
    // gibt. Neu anfangen, mit der einen Zahl, die belegt ist.
    gehzeitenRef.current = {}
    setGehzeiten({})
    merkeGehzeit(uebernommen.werte.variante, uebernommen.werte.abschnitt, uebernommen.route.gehzeitSek)
    setGewaehlteVariante(uebernommen.werte.variante)
    setGewaehlterStandort(uebernommen.werte.abschnitt)
    setVersatz(0)
    setMeldungen((liste) => markiereUebernommen(liste, angenommen.nr))
    setBildschirm(danach)
  }

  function bestaetigeAnkunft() {
    // Angekommen heisst: Dieser Umstieg ist erledigt. Die Eingabe dafuer
    // weiter vorzuhalten hiesse, die naechste Reise mit der letzten zu
    // beginnen.
    leereEntwurf()
    // Dieselbe Zusage wie beim Entwurf (Datenschutzerklaerung): Mit
    // „Angekommen" ist auch die gesicherte Reise weg.
    leereReise()
    // Zaehler und Hervorhebung gehoerten zu diesem Umstieg. Sie in die
    // naechste Reise mitzunehmen hiesse, eine erledigte Aenderung als offen
    // auszugeben.
    setMeldungen([])
    ankunft.current = { ...ankunft.current, bestaetigt: true }
    setAnkunftVorschlag(false)
    stoppeVerfolgung()
    vergissErinnerung()
    void meldeAbUndVergiss()
    meldeAnkunftSpuerbar()
    setBildschirm('angekommen')
  }

  if (bildschirm === 'angekommen' && werte) {
    return (
      <main className="app">
        {meldung}
        <Angekommen
          gleis={werte.gleisAb}
          {...(werte.haltestellen ? { ortText: ortsangabe(werte, 'ab') } : {})}
          abfahrt={werte.abfahrtZeit}
          // Der Wagenkasten gehoert zum ANSCHLUSSzug: Der Bildschirm sagt,
          // wo du einsteigst, nicht wo du ausgestiegen bist. Bis zum
          // 04.09.2026 stand hier der Ankunftswagen - `zeigtWagen` prueft
          // seit jeher `istFernverkehr(zugAbName)`, also den Abfahrtszug.
          wagen={werte.wagenAb || undefined}
          zugAbName={werte.zugAbName}
          restSek={umstiegVon(werte, jetzt, false)?.restSek}
          onNeu={() => {
            ankunft.current = ANKUNFT_START
            setBildschirm('eingabe')
          }}
        />
        <Navileiste
          aktuell={bildschirm}
          hatRoute={route !== null}
          ungelesen={ungelesen(meldungen)}
          hervorgehoben={hervorgehoben(meldungen)}
          onWechsel={(b) => setBildschirm(b, 'leiste')}
        />
      </main>
    )
  }

  if (bildschirm === 'meldungen' && route && werte) {
    // Die Restzeit bezieht sich auf die NEUE Abfahrt - die ist der Grund,
    // warum die Ampel nach dem Wechsel anders stehen kann.
    // Beide Zeiten des Vorschlags: eine Ankunftsverspätung steckt nur dort.
    const vorschau = meldungen[0]?.vorschlag
      ? umstiegVon(meldungen[0].vorschlag.werte, jetzt)
      : undefined
    const restSek = vorschau?.restSek
    return (
      <main className="app">
        {meldung}
        <Meldungen
          meldungen={meldungen}
          alteRoute={route}
          alteWerte={werte}
          stand={stand}
          restSek={restSek}
          unerreichbar={vorschau?.unerreichbar}
          onUebernehmen={(angenommen) => uebernimmVorschlag(angenommen, 'dashboard')}
        />
        <Navileiste
          aktuell={bildschirm}
          hatRoute={route !== null}
          ungelesen={ungelesen(meldungen)}
          hervorgehoben={hervorgehoben(meldungen)}
          onWechsel={(b) => setBildschirm(b, 'leiste')}
        />
      </main>
    )
  }

  if (bildschirm === 'dashboard' && route && werte) {
    const umstieg = umstiegVon(werte, jetzt)
    const restSek = umstieg?.restSek
    const abgefahren =
      !!werte.abfahrtZeit && heuteUm(werte.abfahrtZeit).getTime() - jetzt < -ABGEFAHREN_KULANZ_MS
    return (
      <main className="app app-dashboard">
        {meldung}
        <Dashboard
          werte={werte}
          pfad={werte.haltestellen ? 'haltestelle' : 'bahnhof'}
          route={route}
          restSek={restSek}
          abgefahren={abgefahren}
          unerreichbar={umstieg?.unerreichbar}
          varianten={varianten}
          standorte={standorte}
          standortLaedt={standortLaden}
          onStandort={waehleStandort}
          hinweis={ungelesen(meldungen) > 0}
          laedt={variantenLaden}
          variantenFehler={variantenFehler}
          onVariante={waehleVariante}
          onNavigation={() => setBildschirm('navigation')}
          onMeldungen={() => setBildschirm('meldungen')}
        />
        <Navileiste
          aktuell={bildschirm}
          hatRoute={route !== null}
          ungelesen={ungelesen(meldungen)}
          hervorgehoben={hervorgehoben(meldungen)}
          onWechsel={(b) => setBildschirm(b, 'leiste')}
        />
      </main>
    )
  }

  if (bildschirm === 'navigation' && route && werte) {
    const position = schrittPosition(versatz, route.schritte.length)
    return (
      // `app-navigation`: Diese Seite rollt nicht. Kopf oben, Bild im festen
      // Bereich, Schritt-Box und Leiste unten am Rand - siehe App.css.
      <main className="app app-navigation">
        {meldung}
        {/* Der Vorbehalt der Datenstufe steht unter dem Titel, nicht daneben:
            Dort bricht „Gleis 12 → Gleis 104" auf 360 px sonst in zwei Zeilen
            um, und die nimmt das feste Bild. */}
        <div className="routen-kopf">
          <div>
            <h2>
              {ortsangabe(werte, 'an')} → {ortsangabe(werte, 'ab')}
            </h2>
            {STUFEN_VORBEHALT[route.stufe] && (
              <span className="stufen-vorbehalt">{STUFEN_VORBEHALT[route.stufe]}</span>
            )}
          </div>
        </div>
        {stand && (
          <p className="live-stand">
            Live-Daten · Stand:{' '}
            {new Date(stand).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr
          </p>
        )}
        <Navigation
          route={route}
          gleisAn={werte.gleisAn}
          gleisAb={werte.gleisAb}
          bahnhofName={werte.bahnhofName || 'Umstieg'}
          position={position}
          standort={standort}
          onZurueck={() => {
            tippeSchrittwechsel()
            setVersatz((v) => v - 1)
          }}
          onWeiter={() => {
            tippeSchrittwechsel()
            setVersatz((v) => v + 1)
          }}
          onAngekommen={bestaetigeAnkunft}
          pfad={werte.haltestellen ? 'haltestelle' : 'bahnhof'}
          // Die Streckenhinweise standen bis zum 19.09.2026 lose unter der
          // Schritt-Box. Im festen Bildschirm ist dort kein Platz mehr; sie
          // bleiben im Aufklapper erreichbar, statt zu verschwinden.
          {...(route.hinweise.length > 0
            ? {
                zusatz: (
                  <ul className="hinweisliste">
                    {route.hinweise.map((hinweis) => (
                      <li key={hinweis}>{hinweis}</li>
                    ))}
                  </ul>
                ),
              }
            : {})}
        />
        {ankunftVorschlag && (
          <StandortStreifen
            gleis={werte.gleisAb}
            {...(werte.haltestellen ? { ortText: ortsangabe(werte, 'ab') } : {})}
            onBestaetigen={bestaetigeAnkunft}
          />
        )}
        <Navileiste
          aktuell={bildschirm}
          hatRoute={route !== null}
          ungelesen={ungelesen(meldungen)}
          hervorgehoben={hervorgehoben(meldungen)}
          onWechsel={(b) => setBildschirm(b, 'leiste')}
        />
      </main>
    )
  }

  // Die Eingabe baut ihren Aufbau selbst (Rollbereich, fester Knopf, im
  // breiten Layout die Tafeln). Kopf und Fusszeile stehen IN ihrem
  // Rollbereich, kommen aber von hier - nur App kennt den Standort.
  return (
    <main className="app app-eingabe">
      {meldung}
      <Eingabe
        laden={laden}
        fehler={fehler}
        erkannt={erkannt}
        // Nach der Einfuehrungstour steht hier das Formular von vorher, auch
        // wenn es nie abgeschickt wurde (einfuehrung/formularstand.ts).
        entwurf={formularVorgabe() ?? liesEntwurf()}
        kopf={
          <>
            <header className="kopf">
              {/* Das Lockup traegt die Wortmarke selbst, darum steht hier kein
                  Text mehr. Die h1 bleibt als Huelle: Ohne sie haette die Seite
                  keine Ueberschrift mehr; width/height halten den Platz frei,
                  bevor das Bild geladen ist. Den Namen traegt die h1 selbst:
                  Seit dem 21.10.2026 stehen zwei Fassungen darin (hell und
                  Nachtrot), immer eine verborgen - ein alt je Bild hiesse je
                  nach Darstellung mal „Umstieg.“, mal nichts. */}
              <h1 className="lockup" aria-label="Umstieg.">
                <img className="lockup-hell" src="/lockup-zwei-gleise.png" alt="" width={1003} height={181} />
                <img className="lockup-dunkel" src="/lockup-zwei-gleise-dunkel.png" alt="" width={1003} height={181} />
              </h1>
              {/* Die Einfuehrungstour (einfuehrung/tour.ts) wird erst hier
                  nachgeladen - mit driver.js und den Beispieldaten. Kein
                  automatischer Start, nichts gespeichert (Plan Einfuehrungstour). */}
              <button
                type="button"
                className="tour-knopf"
                aria-label="Einführung starten"
                title="Einführung starten"
                disabled={tourLaedt}
                onClick={() => {
                  setTourLaedt(true)
                  void import('./einfuehrung/tour')
                    .then((tour) => tour.starteTour())
                    .catch(() => undefined)
                    .finally(() => setTourLaedt(false))
                }}
              >
                i
              </button>
              {/* Hinweis auf die App: unter dem „i“, rollt mit dem Kopf
                  (apphinweis/Gluehbirne.tsx). In der App selbst nicht. */}
              <Gluehbirne />
            </header>
            {/* Nur in der App: erst der Satz, dann die Systemabfrage
                (Plan App Store, Paket 5; standort/useStandort.ts). */}
            {/* Nur in der App, einmal: gleichwertige Knoepfe, nichts
                vorgewaehlt (Plan App Store, Paket 4). Widerruf unter
                „Einstellungen“. */}
            {sollFragen(einwilligung) && (
              <div className="hinweis-box" role="group" aria-label="Nutzungszählung">
                <p style={{ margin: '0 0 8px' }}>
                  Darf Umstieg anonym zählen, welche Schritte genutzt werden? Gezählt wird nur, wie
                  oft ein Bildschirm oder Schritt erreicht wird – kein Bahnhof, kein Standort, keine
                  Kennung. Ändern kannst du das jederzeit unter „Einstellungen“.
                </p>
                <div className="wahl-gruppe">
                  <button type="button" className="knopf-sekundaer" onClick={() => setzeEinwilligung('ja')}>
                    Ja, zählen
                  </button>
                  <button type="button" className="knopf-sekundaer" onClick={() => setzeEinwilligung('nein')}>
                    Nein
                  </button>
                </div>
              </div>
            )}
            {standortStatus === 'erklaeren' && (
              <div className="hinweis-box">
                <p style={{ margin: '0 0 8px' }}>
                  Mit deinem Standort erkennt Umstieg den Bahnhof und merkt unterwegs, wann du am Gleis
                  bist. Die Position wird gerundet und nicht gespeichert.
                </p>
                {/* Vor der Systemabfrage nur ein neutraler Knopf (App Review 5.1.1(iv)). */}
                <button type="button" className="knopf-sekundaer" onClick={erlaubeStandort}>
                  Weiter
                </button>
              </div>
            )}
            {standortStatus === 'verweigert' && (
              <div className="hinweis-box">
                {istApp()
                  ? 'Ohne Standortfreigabe suchst du den Bahnhof von Hand. Du kannst sie in den Einstellungen deines Geräts unter „Umstieg.“ wieder erlauben.'
                  : 'Ohne Standortfreigabe suchst du den Bahnhof von Hand. Du kannst sie in den Browsereinstellungen für diese Seite wieder erlauben.'}
              </div>
            )}
            {standortStatus === 'nicht-verfuegbar' && (
              <div className="hinweis-box">
                Die Standortbestimmung braucht eine sichere Verbindung (HTTPS).
              </div>
            )}
            {standortZuUngenau && standort && (
              <div className="hinweis-box">
                Dein Standort ist nur auf ± {Math.round(standort.genauigkeitM)} m genau – zu grob, um
                daraus einen Bahnhof zu bestimmen. Ohne GPS, etwa an einem Rechner, ist das normal.
                Such den Bahnhof bitte von Hand.
              </div>
            )}
            <hr className="trennlinie" />
          </>
        }
        fuss={<Fusszeile />}
        onBerechnen={(neueWerte, entwurf) => {
          // Erst sichern, dann rechnen: Scheitert der Abruf, steht die
          // Eingabe trotzdem noch da. Sie ist die Arbeit des Nutzers, nicht
          // das Ergebnis der Rechnung.
          schreibeEntwurf(entwurf)
          neueReise()
          void berechne(neueWerte)
        }}
      />
      <Navileiste
        aktuell={bildschirm}
        hatRoute={route !== null}
        ungelesen={ungelesen(meldungen)}
        hervorgehoben={hervorgehoben(meldungen)}
        onWechsel={(b) => setBildschirm(b, 'leiste')}
      />
    </main>
  )
}

export default App
