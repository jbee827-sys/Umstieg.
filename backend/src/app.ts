import cors, { type FastifyCorsOptions } from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, {
  LogController,
  type FastifyError,
  type FastifyInstance,
  type FastifyServerOptions,
  type FastifyRequest,
} from 'fastify';
import { erzeugeCommunityClient, type CommunityClient } from './clients/community.js';
import { adresseVon } from './core/aufrufer.js';
import { erzeugeTokenpruefer, type Tokenpruefer } from './core/clerkToken.js';
import { registriereClerkEreignis, registriereClerkProxy } from './routes/clerk.js';
import { registriereCommunityRouten } from './routes/community.js';
import { holeAnlagen } from './clients/fasta.js';
import { overpassQuery, protokolliereVersuch } from './clients/overpass.js';
import { erzeugeOverpassPausen } from './clients/overpass-pausen.js';
import { mitPtBahnsteigen } from './osm/pt-bahnsteige.js';
import {
  holeAmtlicheNamen,
  holeGruppe,
  holeStationsInfo,
  sucheBahnhoefe,
  sucheBahnhoefeMitGruppen,
  sucheBahnhoefeNahebei,
} from './clients/stations.js';
import { erzeugeTimetablesQuelle } from './clients/timetables.js';
import { holeWagenposition } from './clients/wagenreihung.js';
import { Ueberwachung } from './core/ueberwachung.js';
import { Sicherheitsprotokoll } from './core/sicherheitsprotokoll.js';
import { klasseUnbekannterPfad, SICHERHEITSKOEPFE } from './core/sicherheitskoepfe.js';
import { Alarmwaechter, STANDARD_SCHWELLEN } from './core/sicherheitsalarm.js';
import { erzeugeBestand } from './osm/bestand.js';
import { erzeugeErneuerung } from './osm/erneuerung.js';
import { erzeugeOsmQuelle } from './osm/quelle.js';
import {
  registriereApiRouten,
  type ApiClients,
  type OverpassFn,
  type StationsClient,
  type TafelFn,
} from './routes/api.js';
import {
  mitCache,
  FASTA_TTL_MS,
  STAMM_TTL_MS,
  SUCHE_TTL_MS,
} from './cache/clients.js';
import {
  erzeugeHaltestellenLive,
  registriereLiveRouten,
  type HaltestellenLive,
  type SseGrenzen,
} from './routes/live.js';
import { registriereHaltestellenRouten } from './routes/haltestellen.js';
import { registriereZaehlerRoute } from './routes/zaehler.js';
import { registriereMeldungRoute } from './routes/meldung.js';
import { erzeugeMailversand, type Mailversand } from './clients/mailversand.js';
import { erzeugeHaltestellenClient, type HaltestellenClient } from './clients/haltestellen.js';
import { erzeugeMotisKern } from './clients/motis.js';
import { erzeugeMotisPausen } from './clients/motis-pausen.js';
import { erzeugeAnfragezaehler } from './core/anfragezaehler.js';
import { erzeugeFcmVersand } from './clients/fcm.js';
import { Reisewachen, type Versand } from './core/reisewachen.js';
import { registriereMitteilungsRouten } from './routes/mitteilungen.js';

export interface AppClients extends ApiClients {
  /** Überwachung ist injizierbar, damit Tests die Polls selbst auslösen können. */
  ueberwachung: Ueberwachung;
  /**
   * Haltestellenpfad (Umstieg 2.0). `null` = ausdruecklich nicht eingerichtet;
   * fehlt das Feld, entscheidet die Konfiguration (Plan-Task 13).
   */
  haltestellen: HaltestellenClient | null;
  /** Live-Überwachung der Haltestellen – injizierbar wie `ueberwachung`. */
  haltestellenLive?: HaltestellenLive | null;
  /**
   * Versand für „Etwas melden“. `null` = ausdrücklich keiner (Route antwortet
   * 503); fehlt das Feld, entscheiden die SMTP-Werte der Umgebung.
   */
  mailversand?: Mailversand | null;
  /**
   * Versand ueber Firebase (Konzept Mitteilungen 6.1). `null` = ausdruecklich
   * keiner; fehlt das Feld, entscheidet `FIREBASE_SERVICE_ACCOUNT`.
   */
  fcmVersand?: Versand | null;
  /** Community (2.0) - injizierbar fuer Tests; sonst entscheidet die Umgebung. */
  community?: CommunityClient;
  pruefeToken?: Tokenpruefer;
  communityDienst?: CommunityClient;
  clerkHolen?: typeof fetch;
  /** Reisewachen - injizierbar fuer Tests; ohne Angabe aus Ueberwachung und Versand gebaut. */
  reisewachen?: Reisewachen | null;
}

/**
 * Voreinstellung der Protokollierung.
 *
 * In Tests still, sonst an. Das Backend lief lange mit `logger: false` -
 * jeder dokumentierte Rueckfall geschah damit lautlos. Als Overpass am
 * 01.09.2026 stundenlang ausfiel, liess sich das nur feststellen, indem man
 * die API von Hand abfragte und aus "Stufe 3" auf die Ursache schloss.
 */
function standardLogger(): FastifyServerOptions['logger'] {
  if (process.env.NODE_ENV === 'test') return false;
  return { level: process.env.LOG_LEVEL ?? 'info' };
}

/**
 * Grenzen je Route, je Aufrufer und Minute.
 *
 * Das Backend ist ein unauthentifizierter Proxy vor vier kostenpflichtigen
 * APIs. CORS schuetzt davor NICHT - es ist eine Regel fuer Browser, kein
 * Zugriffsschutz; `curl` ignoriert sie vollstaendig. Ohne diese Grenzen kann
 * jeder, der die Domain kennt, die Quoten leerlaufen lassen.
 *
 * Bewusst niedrig angesetzt: Hochsetzen ist eine Konfigurationsaenderung, eine
 * verbrauchte Quote ist eine Rechnung.
 */
const GRENZEN: Record<string, number> = {
  // Teuerste Route - Overpass, Stationsinfo und FaSta in einem Aufruf.
  '/api/route': 14,
  // Tippsuche. Im Frontend entprellt; ein Mensch loest ~10 je Minute aus.
  '/api/stations': 21,
  '/api/board/:eva': 21,
  // Ortssuche ueber Bahnhoefe und Haltestellen - gleiche Tippsuche wie oben.
  '/api/orte': 21,
  // Namensaufloesung beim Reiseimport: eine Suche je Namensvariante, dazu die
  // Namen der Gruppenmitglieder von bis zu MAX_KANDIDATEN Treffern - beides
  // gecacht (Suche SUCHE_TTL_MS, Namen STAMM_TTL_MS).
  '/api/bahnhof-zum-namen': 14,
  '/api/haltestelle/tafel': 21,
  // Fussweg ueber MOTIS /plan - teurer als Suche und Tafel, wie /api/route.
  '/api/weg': 14,
  // Gegen Wiederverbindungsstuerme. Die eigentliche Grenze fuer den Strom ist
  // die Zahl gleichzeitiger Verbindungen, nicht die der Anfragen.
  '/api/live/:eva': 14,
  '/api/live/haltestelle': 14,
  // Nutzungszaehlung der App: ein Mensch loest wenige je Minute aus.
  '/api/zaehle': 30,
  // „Etwas melden": jede Meldung ist eine Mail in Julians Postfach. Eng, damit
  // es keine Spam-Schleuder wird. Eine gemeinsame Obergrenze fuer alle
  // Aufrufer ist laut Spec 2026-11-10 fuer spaeter vorgemerkt.
  '/api/meldung': 2,
  // Reisewache (Konzept Mitteilungen 6.1): An- und Abmelden teilen sich den
  // Zaehler. Die App meldet bei jedem Oeffnen neu an, gedrosselt auf 10 s.
  '/api/mitteilungen/reise': 20,
  // Schreibweg der Website (Spec 2026-12-28); je Konto zaehlt die Route selbst.
  '/api/community/:funktion': 30,
  // Clerks Skript fragt beim Anmelden mehrmals kurz hintereinander.
  '/__clerk/v1/*': 120,
};

/** Fuer alles, was keine eigene Grenze hat. */
const STANDARD_GRENZE = 70;

export interface AppOptionen {
  /** Ueberschreibt die Voreinstellung - Tests reichen hier einen Sammelstrom herein. */
  logger?: FastifyServerOptions['logger'];
  /**
   * Obergrenzen des SSE-Stroms. Ohne Angabe gelten die Standardwerte aus
   * `routes/live.ts`; Tests setzen kleine Zahlen, damit sie die Grenze
   * erreichen koennen, ohne 140 Verbindungen zu oeffnen.
   */
  sseGrenzen?: SseGrenzen;
  /**
   * Schwellen des Sicherheitsalarms je Stunde (`core/sicherheitsalarm.ts`).
   * Ohne Angabe die Startwerte; Tests setzen kleine Zahlen.
   */
  alarmSchwellen?: Partial<Record<string, number>>;
}

// App-Factory ohne listen(): per app.inject() testbar; Clients injizierbar
// (Tests nutzen Fixture-Clients, Produktion die echten).
export function buildApp(
  clients: Partial<AppClients> = {},
  optionen: AppOptionen = {},
): FastifyInstance {
  const app = Fastify({
    logger: optionen.logger ?? standardLogger(),
    /**
     * Ohne das ist `req.ip` auf Fly die Adresse des Fly-Proxys.
     *
     * Alle Besucher landeten dann in EINEM Zaehler der Ratenbegrenzung: Die
     * Grenze waere wirkungslos und wuerde beim ersten Andrang alle
     * gleichzeitig aussperren. Genau daran scheitern solche Konfigurationen
     * ueblicherweise - sie sehen richtig aus und zaehlen den Falschen.
     *
     * Fuer Grenzen reicht das nicht: Der erste Eintrag von
     * `X-Forwarded-For` stammt vom Aufrufer. Sie zaehlen deshalb nach
     * `adresseVon` (core/aufrufer.ts).
     */
    trustProxy: true,
    /**
     * Protokolliert werden Ausfaelle, nicht Besucher.
     *
     * Fastify schreibt sonst je Anfrage einen Eintrag mit `url` und
     * `remoteAddress`. Beides bricht eine Zusage, die auf der
     * Datenschutzseite steht: „Die Anwendung fuehrt kein
     * Zugriffsprotokoll" und „Ein Zugriffsprotokoll mit Koordinaten wird
     * nicht gefuehrt". Die URL der Bahnhofssuche IST die Koordinate
     * (`/api/stations?lat=..&lon=..`) - die Rundung auf ~110 m macht sie zu
     * einem groberen Personenbezug, nicht zu keinem.
     *
     * Das war beim Einschalten der Protokollierung am 02.09.2026 niemandem
     * aufgefallen: Gewollt waren die Degradationseintraege, mitgekommen ist
     * das Anfrageprotokoll. Die bleiben aus; die Diagnose bleibt. Sie haengt
     * an einem Bahnhof, nicht an einem Menschen.
     *
     * Festgehalten in `test/datenschutz.test.ts`.
     *
     * Ueber `logController` statt der gleichnamigen Top-Level-Option: Die
     * entfaellt in Fastify 6 ersatzlos und trug bis zum 04.09.2026 bei jedem
     * Start und jedem Testlauf eine Deprecation-Warnung ein
     * (`test/datenschutz.test.ts`, "Kein Fastify-6-Deprecation-Hinweis
     * mehr"). Das Verhalten ist identisch: `LogController` liest dieselbe
     * `disableRequestLogging`-Option, nur eine Ebene tiefer.
     */
    logController: new LogController({ disableRequestLogging: true }),
  });

  // CORS nur, wenn ausdruecklich konfiguriert.
  //
  // In der Entwicklung laeuft alles ueber den Vite-Proxy und ist damit
  // same-origin – dort werden keine CORS-Header gebraucht, und keine zu
  // senden ist die sicherere Voreinstellung.
  //
  // In Produktion liegt das Frontend auf Vercel und das Backend auf einer
  // anderen Domain. CORS_ORIGIN nennt die erlaubten Herkuenfte, kommagetrennt
  // (Produktionsdomain plus ggf. Vercel-Vorschau-URLs, `capacitor://localhost`
  // fuer die App).
  const erlaubteHerkuenfte = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  const webHerkuenfte = erlaubteHerkuenfte.filter((h) => h.startsWith('https://'));
  if (erlaubteHerkuenfte.length > 0) {
    // POST fuer /api/zaehle (Nutzungszaehlung der App, routes/zaehler.ts),
    // /api/meldung („Etwas melden", routes/meldung.ts);
    // PUT und DELETE fuer das An- und Abmelden der Reise (routes/mitteilungen.ts).
    app.register(cors, () => (req: FastifyRequest, fertig: (fehler: Error | null, o: FastifyCorsOptions) => void) =>
      fertig(null, req.url.startsWith('/__clerk/')
        ? // Clerks Sitzung lebt in Cookies - nur hier, nur fuer die Websites.
          { origin: webHerkuenfte, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], exposedHeaders: ['authorization'] }
        : { origin: erlaubteHerkuenfte, methods: ['GET', 'POST', 'PUT', 'DELETE'] }));
  }

  /**
   * Meldet, DASS eine Grenze gegriffen hat - nie, wer sie ausgeloest hat.
   * Begruendung und Form stehen in `core/sicherheitsprotokoll.ts`.
   */
  /*
   * EIN Mailversand fuer „Etwas melden" und den Sicherheitsalarm - beide gehen
   * an Julians Postfach (`MELDUNG_AN`). Ohne SMTP-Werte gibt es keinen
   * Versand: „Etwas melden" antwortet dann 503, der Alarm schweigt.
   */
  const mailversand = clients.mailversand !== undefined ? clients.mailversand : erzeugeMailversand(process.env);
  const alarm = mailversand ? new Alarmwaechter(mailversand, optionen.alarmSchwellen ?? STANDARD_SCHWELLEN) : undefined;
  const sicherheit = new Sicherheitsprotokoll(app.log, undefined, undefined, alarm);

  /**
   * Sicherheitsköpfe auf jeder Antwort (Sicherheitskonzept V2.0.0, L2) - auch
   * auf 404, 429 und Fehlern. Der Live-Strom setzt sie selbst, weil er nach
   * `reply.hijack()` an diesem Haken vorbeischreibt (`routes/live.ts`).
   */
  app.addHook('onSend', async (_req, reply, nutzlast) => {
    for (const [name, wert] of Object.entries(SICHERHEITSKOEPFE)) reply.header(name, wert);
    return nutzlast;
  });

  /**
   * Ratenbegrenzung je Aufrufer und Route.
   *
   * Der Schluessel enthaelt die Route, nicht nur die Adresse: Sonst teilten
   * sich Tippsuche und Routenberechnung einen Zaehler, und wer den Bahnhof
   * sucht, sperrte sich die Wegberechnung selbst aus.
   *
   * Die Zaehler stehen ausschliesslich im Arbeitsspeicher. Sie werden nicht
   * geschrieben, nicht protokolliert und ueberleben keinen Neustart - die
   * Adresse wird verarbeitet, nicht gespeichert (Art. 6 Abs. 1 lit. f DSGVO,
   * ErwG 49). Was bei einer Ueberschreitung ins Protokoll geht, steht in
   * `core/sicherheitsprotokoll.ts` und traegt keinen Personenbezug.
   */
  app.register(rateLimit, {
    global: true,
    timeWindow: '1 minute',
    max: (req) => GRENZEN[req.routeOptions?.url ?? ''] ?? STANDARD_GRENZE,
    keyGenerator: (req) => `${adresseVon(req)}|${req.routeOptions?.url ?? 'unbekannt'}`,
    /*
     * Flys Gesundheitspruefung fragt regelmaessig an. Liefe sie in die Grenze,
     * hielte die Plattform die Maschine fuer tot und startete sie neu - die
     * Schutzmassnahme haette den Ausfall dann selbst erzeugt.
     */
    allowList: (req) => req.routeOptions?.url === '/api/health',
    /*
     * Das Plugin WIRFT dieses Objekt, es sendet es nicht. Deshalb traegt es
     * `statusCode` und `code`: So uebersetzt der vorhandene Fehlerbehandler
     * oben es von selbst in die Form, die die App ueberall benutzt
     * (`{ fehler, detail }`). Ohne `statusCode` wurde daraus ein 500er -
     * die Grenze griff, sah nach aussen aber wie ein Serverfehler aus.
     */
    /*
     * `key` traegt die Adresse - er wird bewusst NICHT weitergereicht.
     * Gemeldet wird allein das Routen-Muster.
     */
    onExceeded: (req) => sicherheit.melde('ratelimit', req.routeOptions?.url ?? 'unbekannt'),
    errorResponseBuilder: () => ({
      statusCode: 429,
      code: 'zu-viele-anfragen',
      message: 'Zu viele Anfragen in kurzer Zeit. Bitte einen Moment warten.',
    }),
  });

  /**
   * Serverfehler melden - die Stelle, nicht den Anfragenden.
   *
   * `disableRequestLogging` nimmt Fastify auch die eigene Fehlermeldung ab.
   * Ohne diesen Behandler waere ein 500er voellig still, und das waere der
   * Zustand, gegen den diese Runde ueberhaupt angeht: ein Fehler, den
   * niemand sieht.
   *
   * Protokolliert wird das Routen-MUSTER (`/api/stations`), nicht die
   * aufgerufene URL. Der Unterschied ist genau die Abfragezeichenkette - und
   * die traegt bei der Bahnhofssuche die Koordinate.
   *
   * Fehler unterhalb von 500 sind keine Vorfaelle, sondern Antworten auf
   * fehlerhafte Anfragen (400, 404). Sie gehen unprotokolliert durch, sonst
   * kann jeder Aufrufer das Protokoll von aussen fuellen.
   */
  app.setErrorHandler((fehler: FastifyError, req, reply) => {
    const status = fehler.statusCode ?? 500;
    if (status >= 500) {
      req.log.error(
        {
          route: req.routeOptions?.url ?? 'unbekannt',
          methode: req.method,
          fehler: String(fehler),
          stapel: fehler.stack,
        },
        'Unbehandelter Serverfehler',
      );
    }
    return reply.code(status).send({
      fehler: status >= 500 ? 'serverfehler' : (fehler.code ?? 'anfrage-ungueltig'),
      detail: status >= 500 ? 'Interner Serverfehler.' : fehler.message,
    });
  });

  /**
   * Ein Parameter, der mehrfach kommt, ist ungueltig - fuer ALLE Routen.
   *
   * Fastify macht aus `?q=a&q=b` eine Liste, und jede Route nimmt
   * stillschweigend einen Text an: `q.trim()` warf, und aus einer doppelten
   * Eingabe wurde ein 500er (Anfragepruefung 15.09.2026,
   * `test/anfragen.test.ts`). Keine Route hat einen Grund, eine Liste
   * anzunehmen. An einer Stelle abgewiesen statt in jeder Route einzeln
   * geprueft - die naechste Route vergaesse es sonst wieder.
   *
   * Der Name des Parameters geht bewusst nicht in die Antwort: Er ist
   * Eingabe des Aufrufers, und gebraucht wird er dort nicht.
   */
  app.addHook('preValidation', async (req, reply) => {
    const query = req.query as Record<string, unknown> | undefined;
    if (query && Object.values(query).some((wert) => Array.isArray(wert))) {
      return reply
        .code(400)
        .send({ fehler: 'parameter-ungueltig', detail: 'Ein Parameter ist mehrfach angegeben.' });
    }
  });

  /**
   * Unbekannte Pfade im Format der App. Fastifys Standardtext („Route
   * GET:/api/gibtsnicht not found") war die einzige Fehlerantwort ohne
   * `fehler` - und wiederholte obendrein die aufgerufene URL samt Abfrage.
   */
  app.setNotFoundHandler((req, reply) => {
    /*
     * Wer `/.env` oder `/wp-login.php` aufruft, sucht etwas (Sicherheitskonzept
     * V2.0.0). Gezählt wird nur die KLASSE des Pfads, nie der Pfad selbst und
     * nie die Adresse - wie bei der Ratenbegrenzung.
     */
    sicherheit.melde('unbekannter-pfad', klasseUnbekannterPfad(req.url));
    return reply.code(404).send({ fehler: 'nicht-gefunden' });
  });

  /**
   * Die Tafel gibt es in ZWEI Ausfuehrungen derselben Quelle - und das ist
   * Absicht.
   *
   * `live` gehoert dem Poller: Er holt die Aenderungen immer frisch, denn er
   * IST die Frischequelle. `tafel` bedient die HTTP-Route und nimmt, was der
   * Poller oder ein frueherer Aufruf schon geholt hat. Beide teilen sich
   * Speicher und Budget - 60 Aufrufe je Minute fuer alle Nutzer zusammen
   * (`clients/timetables-budget.ts`).
   *
   * Zwischengespeichert wird nur, was NICHT hereingereicht wurde: Tests mit
   * Fixture-Clients zaehlen Aufrufe, ein Speicher darunter machte diese
   * Zaehlung bedeutungslos.
   */
  const hereingereicht = clients.tafel;
  const timetables = hereingereicht ? null : erzeugeTimetablesQuelle({ log: app.log });
  const tafelFuerRouten: TafelFn = hereingereicht ?? ((eva, typ) => timetables!.tafel(eva, typ));
  const tafelLive = hereingereicht
    ? async (eva: string) => [...(await hereingereicht(eva, 'arr')), ...(await hereingereicht(eva, 'dep'))]
    : (eva: string) => timetables!.live(eva);

  // Eine Überwachung je App-Instanz. Sie beobachtet beide Tafeln, damit sowohl
  // der Ankunfts- als auch der Anschlusszug erfasst ist; gepollt wird trotzdem
  // nur einmal je EVA (Konzeptkorrektur 1).
  //
  // `app.log` reicht die Protokollierung bis in den Poller. Ohne ihn war ein
  // Ausfall von Timetables im Betrieb an nichts zu erkennen: Der SSE-Strom
  // bleibt offen und wird nur stumm.
  const ueberwachung = clients.ueberwachung ?? new Ueberwachung(tafelLive, undefined, app.log);

  /**
   * Die Routen kommen in einem eigenen Zusammenhang - und zwar NACH der
   * Ratenbegrenzung.
   *
   * `onRoute`-Haken feuern sofort, wenn eine Route angemeldet wird.
   * `app.register()` ist dagegen aufgeschoben: Wuerden die Routen wie zuvor
   * direkt daneben angemeldet, existierte der Haken der Ratenbegrenzung zu
   * diesem Zeitpunkt noch nicht - das Plugin waere geladen, die Grenzen aber
   * an keine einzige Route geknuepft. Es sah dann genau so aus wie jetzt, nur
   * ohne Wirkung.
   *
   * Zwei aufgeschobene Registrierungen laufen dagegen in ihrer Reihenfolge.
   * `test/ratelimit.test.ts` haelt das fest.
   */
  app.register(async (instanz) => {
    instanz.get('/api/health', async () => ({ status: 'ok' }));

    // Community (2.0): Jeder Teil nur, wenn alles dafuer eingerichtet ist.
    const env = (name: string) => process.env[name]?.trim() || undefined;
    const [sbUrl, sbSchluessel, sbGeheim, aussteller] = [env('SUPABASE_URL'), env('SUPABASE_PUBLISHABLE_KEY'), env('SUPABASE_SECRET_KEY'), env('CLERK_ISSUER')];
    const community = clients.community ?? (sbUrl && sbSchluessel ? erzeugeCommunityClient(sbUrl, sbSchluessel) : undefined);
    const pruefeToken = clients.pruefeToken ?? (aussteller ? erzeugeTokenpruefer(aussteller) : undefined);
    if (community && pruefeToken) registriereCommunityRouten(instanz, { community, pruefeToken, herkuenfte: webHerkuenfte });
    const dienst = clients.communityDienst ?? (sbUrl && sbGeheim ? erzeugeCommunityClient(sbUrl, sbGeheim) : undefined);
    const ereignisGeheimnis = env('CLERK_WEBHOOK_SECRET');
    if (dienst && ereignisGeheimnis) registriereClerkEreignis(instanz, { geheimnis: ereignisGeheimnis, dienst });
    const [proxyUrl, clerkGeheimnis] = [env('CLERK_PROXY_URL'), env('CLERK_SECRET_KEY')];
    if (proxyUrl && clerkGeheimnis) registriereClerkProxy(instanz, { proxyUrl, geheimnis: clerkGeheimnis, ...(clients.clerkHolen && { holen: clients.clerkHolen }) });

    // EIN Pausenzustand fuer Vordergrund und Erneuerung (Spec 2026-10-14):
    // Wer uns abweist, bekommt auch von der naechsten Nutzeranfrage keine.
    const pausen = erzeugeOverpassPausen();
    const overpass: OverpassFn =
      clients.overpass ??
      ((lat, lon, radiusM, schluessel) =>
        overpassQuery(lat, lon, radiusM, fetch, 2000, protokolliereVersuch(instanz.log), pausen, mitPtBahnsteigen(schluessel)));
    /*
     * OSM-Bestand (Spec 2026-10-12): Startbestand im Image, Gelerntes auf dem
     * Volume. Beide nur ueber Einstellungen - ohne sie (lokal, Tests) bleibt
     * alles wie bisher. Die Tests nutzen 8000001 als Test-EVA; das ist Aachen
     * Hbf und liegt im Startbestand.
     */
    const bestand = erzeugeBestand({
      startPfad: process.env.OSM_STARTBESTAND_PFAD || undefined,
      volumePfad: process.env.OSM_VOLUME_PFAD || undefined,
      log: instanz.log,
    });
    const erneuerung = bestand.hatVolume
      ? erzeugeErneuerung({ bestand, overpass, log: instanz.log })
      : null;

    const stations: StationsClient = clients.stations ?? {
      sucheBahnhoefe: mitCache((q: string) => sucheBahnhoefe(q), (q) => q, SUCHE_TTL_MS, 500),
      /**
       * BEWUSST OHNE Zwischenspeicher.
       *
       * Der Schluessel waere die Koordinate. Sie zehn Minuten lang zu
       * halten widerspraeche der Zusage auf der Datenschutzseite, der
       * Server verarbeite sie im Arbeitsspeicher und verwerfe sie danach -
       * ein Cache-Schluessel IST eine Aufbewahrung, auch wenn er nur im RAM
       * steht.
       *
       * Es geht dabei auch nichts verloren: Gegen den Missbrauchsfall
       * wuerde ein Speicher ohnehin nicht helfen, weil geraten Koordinaten
       * jedes Mal einen neuen Schluessel bilden. Dagegen steht die
       * Ratenbegrenzung.
       */
      sucheBahnhoefeNahebei: (lat, lon, radiusM) => sucheBahnhoefeNahebei(lat, lon, radiusM),
      holeStationsInfo: mitCache(
        (eva: string) => holeStationsInfo(eva),
        (eva) => eva,
        STAMM_TTL_MS,
        500,
      ),
      ermittleGruppe: mitCache((eva: string) => holeGruppe(eva), (eva) => eva, STAMM_TTL_MS, 500),
    };

    /*
     * Haltestellenpfad (Umstieg 2.0). `null` heisst „nicht eingerichtet“: Die
     * Routen antworten dann sauber mit 503, der Bahnhofspfad laeuft wie immer.
     *
     * Ohne uebergebenen Client entscheidet `MOTIS_BASIS_URL` (F4: der Anbieter
     * ist Konfiguration - Transitous heute, eigener MOTIS spaeter). Der Kontakt
     * fuer den User-Agent (F7) kommt nur als Fly-Secret, nie aus dem Repository.
     */
    const motisBasisUrl = process.env.MOTIS_BASIS_URL?.trim();
    let haltestellenClient: HaltestellenClient | null = clients.haltestellen ?? null;
    if (clients.haltestellen === undefined && motisBasisUrl) {
      // Der Zaehler ist der Nachweis fuer K7 und die Absprache mit Transitous.
      const zaehler = erzeugeAnfragezaehler({ log: instanz.log });
      instanz.addHook('onClose', async () => zaehler.beende());
      haltestellenClient = erzeugeHaltestellenClient(
        erzeugeMotisKern({
          basisUrl: motisBasisUrl,
          kontakt: process.env.MOTIS_KONTAKT?.trim() || undefined,
          pausen: erzeugeMotisPausen(),
          zaehler,
        }),
      );
    }

    registriereApiRouten(instanz, {
      overpass,
      osmQuelle: clients.osmQuelle ?? erzeugeOsmQuelle({ bestand, erneuerung, overpass }),
      stations,
      namen: clients.namen ?? {
        sucheMitGruppen: mitCache((q: string) => sucheBahnhoefeMitGruppen(q), (q) => q, SUCHE_TTL_MS, 500),
        amtlicheNamen: mitCache((eva: string) => holeAmtlicheNamen(eva), (eva) => eva, STAMM_TTL_MS, 1000),
      },
      tafel: tafelFuerRouten,
      wagenposition:
        clients.wagenposition ?? ((zug, datum, wagen) => holeWagenposition(zug, datum, wagen)),
      fasta:
        clients.fasta ??
        mitCache((nr: string) => holeAnlagen(nr), (nr) => nr, FASTA_TTL_MS, 200),
    });

    // Nutzungszaehlung der iOS-App, nur mit Einwilligung (Plan App Store,
    // Paket 4). Summen je Stunde ins Protokoll, nichts sonst.
    const appZaehler = erzeugeAnfragezaehler({
      log: instanz.log,
      ereignis: 'app-nutzung',
      nachricht: 'Nutzung der App in dieser Stunde',
    });
    instanz.addHook('onClose', async () => appZaehler.beende());
    registriereZaehlerRoute(instanz, appZaehler);

    // „Etwas melden" (Spec 2026-11-10): Meldung als Mail an Julians Postfach.
    registriereMeldungRoute(instanz, mailversand);

    // Haltestellenpfad (Umstieg 2.0) – dieselbe Bahnhofssuche wie oben, damit
    // `/api/orte` ihren Zwischenspeicher teilt.
    registriereHaltestellenRouten(instanz, { stations, haltestellen: haltestellenClient });

    // Eigene Überwachung je Haltestelle, ein Abruf je Minute für alle
    // Zuschauer (Spec 5.4).
    const haltestellenLive =
      clients.haltestellenLive ??
      (haltestellenClient ? erzeugeHaltestellenLive(haltestellenClient, { log: instanz.log }) : null);

    registriereLiveRouten(
      instanz,
      ueberwachung,
      erlaubteHerkuenfte,
      optionen.sseGrenzen,
      sicherheit,
      haltestellenLive,
    );

    // Mitteilungen ueber Firebase (Konzept Mitteilungen 6.1). Ohne Dienstkonto
    // startet der Server wie bisher; die Anmeldung antwortet dann 503 und die
    // App bleibt bei ihren lokalen Mitteilungen.
    // Jede Ablehnung mit Status und FCM-Code ins Protokoll (02.12.2026: alle
    // Sendungen scheiterten, der Grund war nicht zu sehen) - nie das Token.
    const fcmVersand =
      clients.fcmVersand !== undefined
        ? clients.fcmVersand
        : erzeugeFcmVersand(process.env, fetch, Date.now, (grund) =>
            instanz.log.warn({ degradation: 'fcm-abgelehnt', ...grund }, 'FCM hat den Versand abgelehnt'),
          );
    let reisewachen = clients.reisewachen ?? null;
    if (clients.reisewachen === undefined && fcmVersand) {
      const eigene = new Reisewachen({ bahnhof: ueberwachung, haltestellen: haltestellenLive }, fcmVersand, {
        log: instanz.log,
      });
      instanz.addHook('onClose', async () => eigene.beende());
      reisewachen = eigene;
    }
    registriereMitteilungsRouten(instanz, reisewachen);
  });

  return app;
}
