<p align="center">
  <img src="./docs/bilder/banner.png" alt="Umstieg." width="100%">
</p>

# Umstieg.

**Von Gleis zu Gleis umsteigen.** Umstieg. zeigt Bahnreisenden in Deutschland
den Weg durch den Umsteigebahnhof – vom Ankunftsgleis zum Abfahrtsgleis,
Schritt für Schritt und Ebene für Ebene – und bewertet laufend mit den
Live-Daten der Bahn, ob der Anschluss noch zu schaffen ist.

[![Lizenz: AGPL-3.0-only](https://img.shields.io/badge/Lizenz-AGPL--3.0--only-blue.svg)](./LICENSE)

- **Web:** <https://www.umstieg.online>
- **iOS:** im App Store unter „Umstieg.“ (kostenlos, ohne Konto, ohne Werbung)

## Inhalt

- [Worum es geht](#worum-es-geht)
- [Funktionen](#funktionen)
- [Datenquellen](#datenquellen)
- [Wie der Weg entsteht](#wie-der-weg-entsteht)
- [Aufbau](#aufbau)
- [Entwicklung](#entwicklung)
- [Datenschutz](#datenschutz)
- [Mitwirken](#mitwirken)
- [Lizenz](#lizenz)
- [Dank](#dank)

## Worum es geht

Du kommst auf Gleis 14 an, dein Anschluss fährt in acht Minuten von Gleis 6 –
und du weißt nicht, wo es langgeht. Fahrplanauskünfte nennen Gleise und eine
pauschale Umsteigezeit, aber nicht den Weg dazwischen: welche Treppe, welcher
Aufzug, welche Unterführung, und ob das in der verbleibenden Zeit reicht.

Umstieg. schließt diese Lücke. Die App baut aus offenen Kartendaten ein
Wegenetz des Bahnhofs, berechnet darauf den Weg vom Ankunfts- zum
Abfahrtsgleis und gleicht die Gehzeit mit den Echtzeitdaten der Züge ab.

## Funktionen

- **Weg durch den Bahnhof** – Schritt für Schritt über Treppe, Rolltreppe,
  Aufzug oder Unterführung; ein Ebenenschema zeigt jede Ebene, die du
  durchquerst, eine Karte liegt dahinter.
- **Schaffe ich den Anschluss?** – eine Ampel vergleicht die Restzeit bis zur
  Abfahrt mit deiner Gehzeit: Grün entspannt, Gelb knapp, Rot kaum zu
  schaffen.
- **Live-Daten** – Ankunfts- und Abfahrtstafel zum Antippen; Gleiswechsel,
  Verspätungen und Ausfälle werden erkannt und der Weg neu berechnet.
- **Routenvarianten** – schnellste, einfachste, barrierefreie Route (mit dem
  aktuellen Betriebszustand der Aufzüge) und Route mit Stopp an WC oder Kiosk.
- **Gehtempo** – zügig, normal oder langsam.
- **Standort** – erkennt auf Wunsch den Bahnhof und die Ankunft am Gleis.
- **Bus, Tram und U-Bahn** – auch der Weg vom Zug zur Haltestelle vor dem
  Bahnhof und zwischen zwei Haltestellen.
- **Reise übernehmen** – eine Verbindung aus einer Fahrplan-App als Text teilen
  und direkt übernehmen.
- **Bahnhofsseiten** – vorberechnete Übersichtsseiten mit Gehzeiten für rund
  380 Bahnhöfe unter `/bahnhof/<name>`.
- **Nur in der iOS-App** – Mitteilungen bei Gleiswechsel, neuer Zeit oder
  Ausfall (auch bei gesperrtem Gerät), Erinnerung fünf Minuten vor der Ankunft,
  Haptik beim Gehen, Teilen-Erweiterung für Fahrplan-Apps.

Umstieg. deckt Bahnhöfe in Deutschland ab.

## Datenquellen

Alle Daten werden zur Laufzeit über das eigene Backend abgerufen; die App
spricht nie direkt mit den Quellen. Sie stehen unter eigenen Lizenzen und sind
nicht Teil dieses Repositorys (Ausnahme: ein vorberechneter Startbestand aus
OpenStreetMap, siehe unten). Vollständige Angaben in [`NOTICE`](./NOTICE).

| Quelle | Wofür | Lizenz |
|---|---|---|
| [OpenStreetMap](https://www.openstreetmap.org) über die [Overpass API](https://overpass-api.de) | Geometrie der Bahnhöfe: Bahnsteige, Gleisnummern, Treppen, Rolltreppen, Aufzüge, Ebenen, WC und Kiosk | [ODbL](https://www.openstreetmap.org/copyright) – © OpenStreetMap-Mitwirkende |
| [DB API Marketplace](https://developers.deutschebahn.com) – *Timetables* | Ankunfts- und Abfahrtstafeln, Gleiswechsel, Verspätungen, Ausfälle | Nutzungsbedingungen des Marketplace, überwiegend CC BY 4.0 |
| DB API Marketplace – *RIS::Stations*, *StaDa* | Bahnhofssuche, Gleislisten, Verkehrsstellen eines Bahnhofs | wie oben |
| DB API Marketplace – *FaSta* | Betriebszustand und Lage von Aufzügen und Rolltreppen | wie oben |
| [Transitous](https://transitous.org) / MOTIS | Haltestellen, Abfahrten und Fußwege für Bus, Tram und U-Bahn | Daten der [jeweiligen Quellen](https://transitous.org/sources/), in Deutschland v. a. DELFI e. V. (CC BY 4.0, Echtzeit CC BY-SA 4.0) |
| [OpenFreeMap](https://openfreemap.org) | Kartenbild (Vektorkacheln) | OpenMapTiles-Schema, Daten aus OpenStreetMap (ODbL) |

Für die iOS-Mitteilungen nutzt das Backend Firebase Cloud Messaging (nur
Messaging – kein Analytics, kein Crashlytics).

## Wie der Weg entsteht

1. **Wegenetz bauen.** Aus den OSM-Daten rund um den Bahnhof entsteht ein Graph
   aus Bahnsteigen, Wegen und Ebenenwechseln. Damit nicht jeder erste Aufruf
   Overpass belastet, liegen die Graphen im Arbeitsspeicher, auf einem Volume
   und als Startbestand im Image (`backend/osm-bestand/`); veraltete Daten
   werden im Hintergrund erneuert.
2. **Qualität einstufen.** Jeder Bahnhof bekommt eine Stufe:
   - *Stufe 1* – Ebenenwechsel mit echten Ebenendaten und ein zusammenhängendes
     Wegenetz zwischen mindestens 80 % der Bahnsteige: genaue Route.
   - *Stufe 2* – Bahnsteige und Wege vorhanden, aber lückenhaft.
   - *Stufe 3* – zu wenig Daten: ein Synthesemodell schätzt den Weg und sagt das
     auch („ca.“-Angaben, Hinweis an den Nutzer).
3. **Abgleich mit der Bahn.** Die DB-Gleisliste trennt Gleise verschiedener
   Verkehrsstellen; FaSta liefert Lage und Zustand der Aufzüge.
4. **Route berechnen.** Dijkstra in mehreren Varianten mit Abbiege-Malus,
   Gehzeit je Profil, deutsche Wegbeschreibung nach Bezugspunkten.
5. **Live überwachen.** Ein Poller je Bahnhof – unabhängig von der Zahl der
   Zuschauer – meldet Änderungen per Server-Sent Events.

Fällt eine Quelle aus, degradiert die App, statt auszufallen: ohne Overpass
das Synthesemodell, ohne DB-Zugang eine Eingabe ohne Live-Daten.

## Aufbau

```
backend/    Node.js, Fastify 5, TypeScript – zustandslos, ohne Datenbank
  src/clients/   Anbindung an Overpass, DB-APIs, Transitous, FCM, Mailversand
  src/core/      Graph, Klassifikation, Routing, Gehzeit, Wegtexte, Überwachung
  src/osm/       OSM-Bestand und Erneuerung
  src/routes/    REST-API und SSE
  osm-bestand/   vorberechneter OSM-Startbestand
  scripts/       Werkzeuge: Bestand füllen, Bahnhofsseiten, Prüfläufe
frontend/   React 19, Vite, TypeScript, MapLibre – mobil zuerst
  ios/           iOS-App (Capacitor)
docs/       technische Dokumentation, u. a. deployment.md und app-ios.md
design/     Designsystem (DESIGN.md) und Entwürfe
```

**Betrieb:** Das Frontend wird statisch auf Vercel ausgeliefert, das Backend
läuft als dauerhafter Container auf Fly.io. Die Trennung ist Absicht:
Live-Poller, offene SSE-Verbindungen und der Graph-Cache brauchen einen
Prozess mit Gedächtnis, den Serverless nicht garantiert. Einzelheiten in
[`docs/deployment.md`](./docs/deployment.md). Die iOS-App wird in GitHub
Actions gebaut ([`docs/app-ios.md`](./docs/app-ios.md)).

**API (Auswahl):**

| Endpunkt | Inhalt |
|---|---|
| `GET /api/stations?q=…` oder `?lat=&lon=` | Bahnhofssuche nach Name oder Umkreis |
| `GET /api/board/:eva?type=arr\|dep` | Ankunfts- bzw. Abfahrtstafel |
| `GET /api/route?eva=&gleisAn=&gleisAb=&profil=&variante=` | Weg mit Schritten, Gehzeit und GeoJSON je Ebene |
| `GET /api/live/:eva` | SSE-Strom mit Gleiswechseln und Verspätungen |
| `GET /api/health` | Lebenszeichen |

## Entwicklung

Voraussetzungen: Node.js 22 oder neuer, npm. Für die iOS-App zusätzlich macOS
mit Xcode.

```bash
git clone https://github.com/jbee827-sys/Umstieg..git umstieg
cd umstieg
```

> Der Name des Repositorys endet mit einem Punkt (`Umstieg.`), daher die zwei
> Punkte in der Clone-Adresse.

**Ohne Zugangsdaten** – das Backend rechnet gegen ein aufgezeichnetes
Beispiel (Berlin Hbf, z. B. Gleis 6 → 14) und ruft nichts Externes auf:

```bash
cd backend && npm install
FIXTURE_EVA=berlin npm run dev        # Backend auf :3001

cd frontend && npm install
npm run dev                           # Frontend auf :5173, Proxy auf :3001
```

**Mit Zugangsdaten** – `.env.example` nach `.env` kopieren und ausfüllen. Für
Bahnhofssuche und Live-Daten braucht es eine Anwendung im
[DB API Marketplace](https://developers.deutschebahn.com) mit *RIS::Stations*,
*Timetables* und *FaSta* auf demselben Schlüsselpaar. `.env` ist gitignored.

```bash
cd backend
npx tsx watch --env-file=../.env src/server.ts
```

`npm run dev` allein lädt keine `.env`; ohne Schlüssel läuft das Backend im
degradierten Modus.

**Tests und Lint** (je in `backend/` und `frontend/`, nacheinander, nicht
gleichzeitig):

```bash
npm test
npm run lint      # oxlint + tsc --noEmit
```

**Gerätematrix** (in `frontend/`): misst die gebaute App in Chromium und WebKit
in acht Bildschirmgrößen, ohne Backend.

```bash
npx playwright install chromium webkit   # einmalig
npm run build && npm run test:geraete
```

**Datenbank** (in `backend/`): spielt `supabase/migrations` in ein lokales
Postgres (PGlite, ohne Docker) und führt `supabase/tests` aus.

```bash
npm run test:db
```

Die Backend-Tests laufen mit `TZ=UTC` wie die Produktion.

## Datenschutz

Kein Konto, keine Werbung, keine Cookies. Der Standort wird nur mit Erlaubnis
verwendet, schon auf dem Gerät auf etwa 110 m gerundet und nirgends
gespeichert. Das Backend führt kein Zugriffsprotokoll. Die Website zählt
Seitenaufrufe ohne Cookies (Vercel Web Analytics); die App zählt Nutzung nur
mit Einwilligung. Einzelheiten in der
[Datenschutzerklärung](https://www.umstieg.online/datenschutz).

## Mitwirken

Fehler und Vorschläge gern als [Issue](https://github.com/jbee827-sys/Umstieg./issues)
oder in der App über „Etwas melden“. Pull Requests sind willkommen – bitte
vorher [`CONTRIBUTING.md`](./CONTRIBUTING.md) lesen: Beiträge werden nur
einschließlich der App-Store-Erlaubnis aus [`NOTICE`](./NOTICE) angenommen.
Zugangsdaten gehören nie ins Repository.

## Lizenz

Copyright © 2026 Julian Beerbaum.

Der Quellcode steht unter der [GNU Affero General Public License 3.0](./LICENSE)
(AGPL-3.0-only) mit einer zusätzlichen Erlaubnis nach § 7 AGPL für den
Vertrieb über App-Marktplätze wie den Apple App Store (Wortlaut in
[`NOTICE`](./NOTICE)). Wer eine veränderte Fassung über ein Netzwerk anbietet,
muss deren Quellcode den Nutzern zugänglich machen.

Die abgerufenen Daten stehen unter den Lizenzen ihrer Quellen (siehe
[Datenquellen](#datenquellen)); die Schrift Archivo unter der SIL Open Font
License 1.1.

## Dank

An die OpenStreetMap-Mitwirkenden, die Bahnhöfe Treppe für Treppe kartieren,
an [Transitous](https://transitous.org) und die Datenlieferanten dahinter, an
[OpenFreeMap](https://openfreemap.org) und an die Deutsche Bahn für den
API Marketplace.

Impressum: <https://www.umstieg.online/impressum>
