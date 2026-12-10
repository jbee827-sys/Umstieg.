import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from '../src/app.js';
import { TimetablesAusgelastetError } from '../src/clients/timetables-budget.js';
import type {
  FastaAnlage,
  OverpassAntwort,
  RouteErgebnis,
  StationsInfo,
} from '../src/core/typen.js';

function ladeFixture(name: string): OverpassAntwort {
  const pfad = fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url));
  return JSON.parse(readFileSync(pfad, 'utf8')) as OverpassAntwort;
}

const miniOsm = ladeFixture('synthetisch/mini-bahnhof');

const ministadt: StationsInfo = {
  eva: '8000001',
  evas: ['8000001'],
  // StaDa-Bahnhofsnummer - FaSta wird damit adressiert, nicht mit der EVA.
  stationID: '4711',
  name: 'Ministadt',
  lat: 52.0,
  lon: 12.0,
  gleise: [{ gleis: '1' }, { gleis: '2' }],
};

function macheClients({ overpassWirft = false, abschnitt = null as string | null } = {}) {
  return {
    overpass: vi.fn(async (): Promise<OverpassAntwort> => {
      if (overpassWirft) throw new Error('Overpass nicht erreichbar (Test)');
      return miniOsm;
    }),
    stations: {
      holeStationsInfo: vi.fn(async () => ministadt),
      // Mit Parameter: vitest 5 leitet den Typ des Mocks aus dieser
      // Signatur ab, und `mitHalten` unten ersetzt ihn durch eine Suche,
      // die den Text auswertet.
      sucheBahnhoefe: vi.fn(async (_suchtext: string) => [
        { name: 'Ministadt', eva: '8000001', lat: 52.0, lon: 12.0 },
      ]),
      sucheBahnhoefeNahebei: vi.fn(async () => [
        { name: 'Ministadt', eva: '8000001', lat: 52.0, lon: 12.0 },
      ]),
      ermittleGruppe: vi.fn(async (eva: string) => [eva]),
    },
    tafel: vi.fn(async () => [
      {
        zug: 'ICE 1006',
        zeitSoll: '14:26',
        zeitIst: '14:35',
        gleisSoll: '14',
        gleisIst: '12',
        ziel: 'Hamburg-Altona',
      },
    ]),
    wagenposition: vi.fn(async () => (abschnitt ? { abschnitt } : null)),
  };
}

const ROUTE_URL = '/api/route?eva=8000001&gleisAn=1&gleisAb=2&profil=normal&variante=schnellste';

describe('GET /api/route', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('liefert RouteErgebnis mit Schritten, Gehzeit und Karte (Fixture-Clients)', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.stufe).toBe(1);
    expect(ergebnis.schritte.length).toBeGreaterThan(0);
    expect(ergebnis.schritte[0].text).toMatch(/^Vom Zug aus/);
    expect(ergebnis.kurzfassung).toMatch(/Gleis \w+\.$/);
    expect(ergebnis.gehzeitSek).toBeGreaterThan(0);
    expect(ergebnis.karte).toBeDefined();
    expect(Array.isArray(ergebnis.hinweise)).toBe(true);
  });

  it('liefert das Bahnhofsschema mit Ebenen, Bahnsteigen und Vorbehalten', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.schema).toBeDefined();
    // Die Ebenen folgen dem Weg: hinunter in die Unterführung und wieder
    // herauf - Ebene 0 kommt zweimal vor.
    expect(ergebnis.schema!.ebenen.map((e) => e.level)).toEqual([0, -1, 0]);
    expect(ergebnis.schema!.ebenen[0].rolle).toBe('start');
    expect(ergebnis.schema!.ebenen[0].bahnsteige.flatMap((b) => b.gleise)).toContain('1');
    expect(ergebnis.schema!.wechsel.length).toBeGreaterThan(0);
    expect(ergebnis.schema!.vorbehalte.length).toBeGreaterThan(0);
  });

  it('Overpass-Ausfall → Stufe 3 (Synthesemodell) mit Hinweis und ca.-Angaben', async () => {
    const app = buildApp(macheClients({ overpassWirft: true }));
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.stufe).toBe(3);
    expect(ergebnis.hinweise.length).toBeGreaterThan(0);
    expect(ergebnis.schritte.some((s) => s.text.toLowerCase().includes('ca. '))).toBe(true);
  });

  /**
   * Konzeptluecke §4.3 an der Route, nicht nur an der Funktion.
   *
   * Muenchen Hbf, Gleis 5 -> 2 antwortete „Gleis 2 gegenueber, kein
   * Ebenenwechsel“ in 30 Sekunden. Gleis 2 liegt im S-Bahn-Tiefbahnhof.
   * Nachgebaut ueber das Synthesemodell: Zwei Gleise auf denselben
   * Koordinaten gelten dort als ein Bahnsteig - genau die Behauptung, die
   * die DB-Gleisliste widerlegt, weil sie die beiden unter verschiedenen
   * Verkehrsstellen fuehrt.
   */
  function macheGetrennteGleise(ueberschreibung: Partial<StationsInfo> = {}) {
    const clients = macheClients({ overpassWirft: true });
    const getrennt: StationsInfo = {
      ...ministadt,
      evas: ['8000001', '8000002'],
      gleisteileOhneAntwort: 0,
      gleise: [
        { gleis: '1', lat: 52.0, lon: 12.0, evas: ['8000001'] },
        { gleis: '2', lat: 52.0, lon: 12.0, evas: ['8000002'] },
      ],
      ...ueberschreibung,
    };
    clients.stations.holeStationsInfo = vi.fn(async () => getrennt);
    return clients;
  }

  it('DB fuehrt die Gleise getrennt → keine Ausgabe „gegenueber“, obwohl die Lage sie zusammenlegt', async () => {
    const app = buildApp(macheGetrennteGleise());
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });

    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.schritte.some((s) => s.text.includes('gegenüber'))).toBe(false);
  });

  it('lueckenhafte Gleisliste trennt nicht – aus fehlenden Daten wird nichts geschlossen', async () => {
    // Ein ausgefallener Bahnhofsteil heisst nicht „anderer Bahnsteig“. Ohne
    // vollstaendige Liste bleibt es beim Urteil der Geometrie.
    const app = buildApp(macheGetrennteGleise({ gleisteileOhneAntwort: 1 }));
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });

    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.schritte.some((s) => s.text.includes('gegenüber'))).toBe(true);
  });

  /**
   * Hamburg Hbf, 02.10.2026: Der Fahrplan nennt „7A-D", OSM nur „7". Die
   * Route fiel deshalb ganz ins Standardmodell. RIS::Stations nennt das
   * Hauptgleis selbst (`parentPlatform`).
   */
  function macheTeilgleise() {
    const clients = macheClients();
    const mitTeilgleis: StationsInfo = {
      ...ministadt,
      gleise: [
        { gleis: '1', ris: { name: '1', linkedPlatforms: ['1A-D'] } },
        { gleis: '1A-D', ris: { name: '1A-D', parentPlatform: '1' } },
        { gleis: '2', ris: { name: '2' } },
      ],
    };
    clients.stations.holeStationsInfo = vi.fn(async () => mitTeilgleis);
    return clients;
  }

  it('Teilgleis aus dem Fahrplan → Route auf dem Hauptgleis aus OSM, nicht Standardmodell', async () => {
    const app = buildApp(macheTeilgleise());
    const res = await app.inject({
      method: 'GET',
      url: '/api/route?eva=8000001&gleisAn=1A-D&gleisAb=2&profil=normal&variante=schnellste',
    });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.stufe).toBe(1);
    expect(ergebnis.hinweise.some((h) => h.includes('1A-D') && h.includes('Gleis 1'))).toBe(true);
    expect(ergebnis.schema!.ebenen[0].bahnsteige.find((b) => b.rolle === 'start')!.gleise).toContain('1');
  });

  it('Teilgleis bei Overpass-Ausfall → Standardmodell findet es über sein Hauptgleis', async () => {
    const clients = macheTeilgleise();
    clients.overpass = vi.fn(async (): Promise<OverpassAntwort> => {
      throw new Error('Overpass nicht erreichbar (Test)');
    });
    const app = buildApp(clients);
    const res = await app.inject({
      method: 'GET',
      url: '/api/route?eva=8000001&gleisAn=1A-D&gleisAb=2&profil=normal&variante=schnellste',
    });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.stufe).toBe(3);
    expect(ergebnis.hinweise.some((h) => h.includes('1A-D'))).toBe(true);
  });

  it('Bahnsteig ohne Gleisnummer in OSM → über die IFOPT der DB gefunden, nicht Standardmodell', async () => {
    // Hamburg-Altona, 02.10.2026: Die S-Bahnsteige tragen in OSM nur `ref:IFOPT`.
    const clients = macheClients();
    const ohneNummer = structuredClone(miniOsm);
    for (const el of ohneNummer.elements) {
      if (el.tags?.ref === '2;3') el.tags = { railway: 'platform', level: '0', 'ref:IFOPT': 'de:00000:1:2' };
    }
    clients.overpass = vi.fn(async () => ohneNummer);
    clients.stations.holeStationsInfo = vi.fn(async () => ({
      ...ministadt,
      gleise: [
        { gleis: '1', ris: { name: '1' } },
        { gleis: '2', ris: { name: '2', ifopt: 'de:00000:1:2:2' } },
      ],
    }));
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(res.statusCode).toBe(200);
    expect((res.json() as RouteErgebnis).stufe).toBe(1);
  });

  it('zweiter Aufruf trifft den Graph-Cache (Clients nur 1× befragt)', async () => {
    const clients = macheClients();
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: ROUTE_URL });
    await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(clients.overpass).toHaveBeenCalledTimes(1);
    expect(clients.stations.holeStationsInfo).toHaveBeenCalledTimes(1);
  });

  it('fehlende Pflichtparameter → 400', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/route?eva=8000001&gleisAn=1' });
    expect(res.statusCode).toBe(400);
  });

  it('unbekanntes Gleis → 404 mit Fehlercode', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({
      method: 'GET',
      url: '/api/route?eva=8000001&gleisAn=1&gleisAb=99',
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().fehler).toBe('gleis-unbekannt');
  });
});

describe('GET /api/route – Wagenposition', () => {
  it('nutzt die Wagenposition für den Startabschnitt', async () => {
    const clients = macheClients({ abschnitt: 'anfang' });
    const app = buildApp(clients);
    const res = await app.inject({
      method: 'GET',
      url: `${ROUTE_URL}&zugAn=1006&wagen=26`,
    });
    expect(res.statusCode).toBe(200);
    expect(clients.wagenposition).toHaveBeenCalledTimes(1);
    const [zugnummer, datum, wagen] = clients.wagenposition.mock.calls[0] as unknown as [
      string,
      string,
      string,
    ];
    expect(zugnummer).toBe('1006');
    expect(datum).toMatch(/^\d{8}$/);
    expect(wagen).toBe('26');
  });

  it('keine Wagenreihungsdaten → Bahnsteigmitte mit transparentem Hinweis', async () => {
    const app = buildApp(macheClients({ abschnitt: null }));
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&zugAn=1006&wagen=26` });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.hinweise.some((h) => h.includes('Bahnsteigmitte'))).toBe(true);
  });

  it('ohne wagen-Parameter wird die Wagenreihung nicht abgefragt', async () => {
    const clients = macheClients();
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(clients.wagenposition).not.toHaveBeenCalled();
  });
});

/**
 * Zugspitze am Ankunftsbahnsteig (25.10.2026): Der vorherige Halt kommt als
 * Name aus der Tafel, seine Lage aus RIS::Stations.
 */
describe('GET /api/route – Zugspitze aus dem vorherigen Halt', () => {
  /** Gleis 1 der Ministadt liegt West-Ost, Anfang im Westen. */
  function mitHalten() {
    const clients = macheClients();
    clients.stations.sucheBahnhoefe = vi.fn(async (q: string) => {
      if (q === 'Weststadt') return [{ name: 'Weststadt', eva: '8000002', lat: 52.0, lon: 11.9 }];
      if (q === 'Nordheim') return [{ name: 'Nordheim', eva: '8000003', lat: 52.1, lon: 12.001 }];
      // Ein anderer Bahnhof mit aehnlichem Namen - nicht der gesuchte.
      if (q === 'Oststadt') return [{ name: 'Oststadt Süd', eva: '8000004', lat: 52.0, lon: 12.1 }];
      return [];
    });
    return clients;
  }
  const start = (e: RouteErgebnis) =>
    e.schema!.ebenen[0].bahnsteige.find((b) => b.rolle === 'start')!;

  it('stellt die Spitze an das Ende, das vom vorherigen Halt weg zeigt', async () => {
    const app = buildApp(mitHalten());
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Weststadt` });
    expect(res.statusCode).toBe(200);
    expect(start(res.json() as RouteErgebnis).zugspitze).toBe('ende');
  });

  it('fragt jeden Halt nur einmal nach, auch ueber mehrere Routen', async () => {
    const clients = mitHalten();
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Weststadt` });
    await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Weststadt&abschnitt=ende` });
    expect(clients.stations.sucheBahnhoefe).toHaveBeenCalledTimes(1);
  });

  it('schweigt bei einem Halt quer zum Bahnsteig', async () => {
    const app = buildApp(mitHalten());
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Nordheim` });
    expect(start(res.json() as RouteErgebnis).zugspitze).toBeUndefined();
  });

  it('nimmt nur einen Treffer mit genau diesem Namen', async () => {
    const app = buildApp(mitHalten());
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Oststadt` });
    expect(res.statusCode).toBe(200);
    expect(start(res.json() as RouteErgebnis).zugspitze).toBeUndefined();
  });

  it('liefert die Route auch, wenn die Suche nach dem Halt scheitert', async () => {
    const clients = mitHalten();
    clients.stations.sucheBahnhoefe = vi.fn(async () => {
      throw new Error('RIS::Stations weg (Test)');
    });
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Weststadt` });
    expect(res.statusCode).toBe(200);
    expect(start(res.json() as RouteErgebnis).zugspitze).toBeUndefined();
  });

  /** Mehr als 60° neben der Achse - am Durchgangsgleis entscheidet dann der naechste Halt. */
  it('nimmt bei querem vorherigen Halt den naechsten: Spitze zu ihm hin', async () => {
    const app = buildApp(mitHalten());
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Nordheim&nachHalt=Weststadt` });
    expect(start(res.json() as RouteErgebnis).zugspitze).toBe('anfang');
  });

  it('stellt am Kopfgleis laut RIS die Spitze entgegen dem naechsten Halt', async () => {
    const clients = mitHalten();
    clients.stations.holeStationsInfo = vi.fn(async () => ({
      ...ministadt,
      gleise: [{ gleis: '1', ris: { name: '1', headPlatform: true } }, { gleis: '2' }],
    }));
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=Nordheim&nachHalt=Weststadt` });
    expect(start(res.json() as RouteErgebnis).zugspitze).toBe('ende');
  });

  it('findet einen Halt auch ohne Zusatz wie „(tief)"', async () => {
    const clients = mitHalten();
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: `${ROUTE_URL}&vonHalt=${encodeURIComponent('Weststadt (tief)')}` });
    expect(start(res.json() as RouteErgebnis).zugspitze).toBe('ende');
    expect(clients.stations.sucheBahnhoefe).toHaveBeenCalledWith('Weststadt');
  });

  it('ohne vonHalt wird nicht gesucht', async () => {
    const clients = mitHalten();
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(clients.stations.sucheBahnhoefe).not.toHaveBeenCalled();
  });
});

describe('GET /api/board/:eva', () => {
  it('liefert die Tafel über den injizierten Client', async () => {
    const clients = macheClients();
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: '/api/board/8000001?type=dep' });
    expect(res.statusCode).toBe(200);
    const tafel = res.json() as { zug: string; gleisIst?: string }[];
    expect(tafel[0].zug).toBe('ICE 1006');
    expect(tafel[0].gleisIst).toBe('12');
    expect(clients.tafel).toHaveBeenCalledWith('8000001', 'dep');
  });

  it('ungültiger type → 400', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/board/8000001?type=xyz' });
    expect(res.statusCode).toBe(400);
  });

  it('ohne DB-Zugangsdaten → 503', async () => {
    vi.stubEnv('DB_CLIENT_ID', '');
    vi.stubEnv('DB_CLIENT_SECRET', '');
    const app = buildApp(); // echte Clients ohne Schlüssel
    const res = await app.inject({ method: 'GET', url: '/api/board/8000001?type=dep' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ fehler: 'db-zugang-fehlt' });
  });

  it('Timetables-Budget erschoepft → 503 tafel-ausgelastet statt Serverfehler', async () => {
    const clients = macheClients();
    clients.tafel = vi.fn(async () => {
      throw new TimetablesAusgelastetError();
    });
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: '/api/board/8000001?type=dep' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ fehler: 'tafel-ausgelastet' });
  });
});

describe('GET /api/route – FaSta (barrierefrei)', () => {
  const aufzugOsm = ladeFixture('synthetisch/mini-bahnhof-aufzug');
  // Koordinate des Aufzugs nahe Bahnsteig 1 (Knoten 131 im Fixture).
  const AUFZUG: Omit<FastaAnlage, 'status'> = { id: 'aufzug-1', typ: 'AUFZUG', lat: 52.00015, lon: 12.001 };
  const BF_URL = '/api/route?eva=8000001&gleisAn=1&gleisAb=2&profil=normal&variante=barrierefrei';

  function aufzugClients(fasta: () => Promise<FastaAnlage[]>) {
    return {
      overpass: vi.fn(async () => aufzugOsm),
      stations: {
        holeStationsInfo: vi.fn(async () => ministadt),
        sucheBahnhoefe: vi.fn(async () => []),
        sucheBahnhoefeNahebei: vi.fn(async () => []),
        ermittleGruppe: vi.fn(async (eva: string) => [eva]),
      },
      tafel: vi.fn(async () => []),
      wagenposition: vi.fn(async () => null),
      fasta: vi.fn(fasta),
    };
  }

  it('ohne Störung existiert eine barrierefreie Route über den Aufzug', async () => {
    const app = buildApp(aufzugClients(async () => [{ ...AUFZUG, status: 'ACTIVE' }]));
    const res = await app.inject({ method: 'GET', url: BF_URL });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.schritte.some((s) => s.typ === 'aufzug')).toBe(true);
  });

  it('INACTIVE-Aufzug sperrt die barrierefreie Route', async () => {
    const app = buildApp(aufzugClients(async () => [{ ...AUFZUG, status: 'INACTIVE' }]));
    const res = await app.inject({ method: 'GET', url: BF_URL });
    expect(res.statusCode).toBe(404);
    expect(res.json().fehler).toBe('keine-route');
  });

  it('FaSta-Ausfall sperrt nichts, sondern erzeugt einen Hinweis', async () => {
    const app = buildApp(
      aufzugClients(async () => {
        throw new Error('FaSta nicht erreichbar (Test)');
      }),
    );
    const res = await app.inject({ method: 'GET', url: BF_URL });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.hinweise.some((h) => h.includes('Aufzugstatus unbekannt'))).toBe(true);
  });

  it('eine Störung landet nicht im Graph-Cache', async () => {
    // Regression: Ohne Kopie des Graphen bliebe der INACTIVE-Status 24 h im
    // Cache stehen – der Aufzug wäre gesperrt, lange nachdem er wieder läuft.
    let anlagen: FastaAnlage[] = [{ ...AUFZUG, status: 'INACTIVE' }];
    const app = buildApp(aufzugClients(async () => anlagen));

    const gesperrt = await app.inject({ method: 'GET', url: BF_URL });
    expect(gesperrt.statusCode).toBe(404);

    anlagen = []; // Anlage meldet sich nicht mehr → kein Status bekannt
    const frei = await app.inject({ method: 'GET', url: BF_URL });
    expect(frei.statusCode).toBe(200);
  });

  it('andere Varianten fragen FaSta gar nicht ab', async () => {
    const clients = aufzugClients(async () => []);
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: ROUTE_URL });
    expect(clients.fasta).not.toHaveBeenCalled();
  });

  it('fragt FaSta mit der StaDa-Bahnhofsnummer ab, nicht mit der EVA', async () => {
    // Mit der EVA antwortet FaSta mit HTTP 200 und leerer Liste - ein stiller
    // leerer Erfolg, der wie "dieser Bahnhof hat keine Aufzuege" aussieht.
    const clients = aufzugClients(async () => [{ ...AUFZUG, status: 'ACTIVE' }]);
    const app = buildApp(clients);
    await app.inject({ method: 'GET', url: BF_URL });
    expect(clients.fasta).toHaveBeenCalledWith('4711');
    expect(clients.fasta).not.toHaveBeenCalledWith('8000001');
  });
});

/**
 * Stuttgart Hbf, gemeldet 02.11.2026: Beide Gleise stehen im Graphen, aber kein
 * Weg verbindet sie – die Antwort war 404, in der App „Keine passende Route".
 * Fehlt ein Gleis ganz, gibt es das Standardmodell. Wer es kennt, aber keinen
 * Weg findet, darf nicht schlechter dastehen.
 */
describe('GET /api/route – Gleise ohne Weg dazwischen', () => {
  const getrennt: OverpassAntwort = {
    elements: [
      { type: 'node', id: 1, lat: 52.0, lon: 12.0 },
      { type: 'node', id: 2, lat: 52.0, lon: 12.002 },
      { type: 'node', id: 3, lat: 52.002, lon: 12.0 },
      { type: 'node', id: 4, lat: 52.002, lon: 12.002 },
      { type: 'way', id: 10, nodes: [1, 2], tags: { railway: 'platform', ref: '1', level: '0' } },
      { type: 'way', id: 11, nodes: [3, 4], tags: { railway: 'platform', ref: '2', level: '0' } },
    ],
  };
  const url = (variante: string): string =>
    `/api/route?eva=8000001&gleisAn=1&gleisAb=2&profil=normal&variante=${variante}`;
  const clients = () => ({
    ...macheClients(),
    overpass: vi.fn(async () => getrennt),
    fasta: vi.fn(async (): Promise<FastaAnlage[]> => []),
  });

  it.each(['schnellste', 'einfachste'])('%s faellt auf das Standardmodell zurueck', async (variante) => {
    const res = await buildApp(clients()).inject({ method: 'GET', url: url(variante) });
    expect(res.statusCode).toBe(200);
    const ergebnis = res.json() as RouteErgebnis;
    expect(ergebnis.stufe).toBe(3);
    expect(ergebnis.schritte.length).toBeGreaterThan(0);
    expect(ergebnis.hinweise.some((h) => h.includes('Standardmodell'))).toBe(true);
  });

  // Ein geschaetzter Weg ist keine Zusage fuer den Rollstuhl, und „mit Stopp"
  // verspraeche sonst eine Toilette, die niemand gefunden hat.
  // Die Absage galt frueher als „Treppen gesperrt, kein nutzbarer Aufzug“. Hier ist
  // nichts gesperrt: Das Kartenmaterial kennt schlicht keinen Weg.
  it('behauptet bei einer Luecke keine gesperrte Treppe', async () => {
    const res = await buildApp(clients()).inject({ method: 'GET', url: url('barrierefrei') });
    expect(res.json().detail).not.toContain('gesperrt');
    expect(res.json().detail).toContain('Kartenmaterial');
  });

  it.each(['barrierefrei', 'mit-stopp'])('%s bleibt bei der ehrlichen Absage', async (variante) => {
    const res = await buildApp(clients()).inject({ method: 'GET', url: url(variante) });
    expect(res.statusCode).toBe(404);
    expect(res.json().fehler).toBe('keine-route');
  });
});

describe('GET /api/stations', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('liefert Treffer über den injizierten Client', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/stations?q=Mini' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([{ name: 'Ministadt', eva: '8000001', lat: 52.0, lon: 12.0 }]);
  });

  it('ohne DB-Zugangsdaten → 503 mit fehler db-zugang-fehlt', async () => {
    vi.stubEnv('DB_CLIENT_ID', '');
    vi.stubEnv('DB_CLIENT_SECRET', '');
    const app = buildApp(); // echte Clients, aber ohne Schlüssel
    const res = await app.inject({ method: 'GET', url: '/api/stations?q=Berlin' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ fehler: 'db-zugang-fehlt' });
  });

  it('fehlendes q → 400', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/stations' });
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /api/stations mit Koordinaten', () => {
  it('liefert Treffer im Umkreis und reicht den Radius durch', async () => {
    const clients = macheClients();
    const app = buildApp(clients);
    const res = await app.inject({ method: 'GET', url: '/api/stations?lat=52.525&lon=13.369' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(1);
    expect(clients.stations.sucheBahnhoefeNahebei).toHaveBeenCalledWith(52.525, 13.369, 1000);
  });

  it('q und lat gleichzeitig → 400 parameter-ungueltig', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations?q=Berlin&lat=52.5&lon=13.3' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-ungueltig');
  });

  it('lat ohne lon → 400 parameter-ungueltig', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations?lat=52.5' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-ungueltig');
  });

  it('lat ausserhalb des Wertebereichs → 400 parameter-ungueltig', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations?lat=200&lon=13.3' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-ungueltig');
  });

  it('leere Koordinaten (?lat=&lon=) → 400 parameter-ungueltig', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations?lat=&lon=' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-ungueltig');
  });

  it('lon leer, lat gesetzt → 400 parameter-ungueltig', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations?lat=52.5&lon=' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-ungueltig');
  });

  it('weder q noch Koordinaten → 400 parameter-fehlt', async () => {
    const app = buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/stations' });
    expect(res.statusCode).toBe(400);
    expect(res.json().fehler).toBe('parameter-fehlt');
  });
});

describe('EVA-Pruefung an den Endpunkten', () => {
  // Der Filter im stations-Client haelt ungueltige Kennungen aus der
  // Trefferliste heraus. Ueber die URL sind sie trotzdem erreichbar, und
  // dort quittierte /api/board sie mit einem unbehandelten HTTP 500.
  it('/api/board weist eine Nahverkehrs-Kennung mit 400 ab, nicht mit 500', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/board/730749?type=dep' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ fehler: 'parameter-ungueltig' });
  });

  it('/api/board laesst eine gueltige EVA durch', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({ method: 'GET', url: '/api/board/8000001?type=dep' });
    expect(res.statusCode).toBe(200);
  });

  it('/api/route weist eine ungueltige EVA mit 400 ab', async () => {
    const app = buildApp(macheClients());
    const res = await app.inject({
      method: 'GET',
      url: '/api/route?eva=de:11000:900003201&gleisAn=1&gleisAb=2',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ fehler: 'parameter-ungueltig' });
  });
});
