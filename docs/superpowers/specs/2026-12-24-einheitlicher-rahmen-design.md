# Einheitlicher Seitenrahmen – Design

Stand 24.12.2026 · freigegeben von Julian („top, setz es so um“) nach der
Übersicht <https://claude.ai/artifact/LVz2awMbZiMDi7X6DrqoYX> · Teil von D3
(App-Struktur) aus dem V2-Fahrplan, gebaut vorab auf `main`-Basis, weil er
Fehler der Version 1.x behebt.

## 1. Anlass

Am 23.12.2026 sprang die Navileiste auf dem iPad bei jedem Seitenwechsel in
der Breite (1240 ↔ 390 px). Behoben in `7dced76`: Die Leiste hängt seitdem am
Sichtfeld. Geblieben ist die Ursache: **Jede Seite baut ihre Spalte selbst**
(`<main className="app …">` fünfmal in `App.tsx`). Die Eingabe ist ab
„breit“ 1280 px breit, alle anderen Seiten 430 px; der Inhalt beginnt auf dem
iPad quer einmal bei x = 63, einmal bei x = 488. In 2.0 kommt ein Kopf mit
Menü ☰ auf jede Seite – er würde genauso springen.

## 2. Ziel

1. **Ein Rahmen für alle Seiten:** gleiche Breite, gleicher Rand, gleiche
   Leiste – auf jedem Gerät. Was über Seiten hinweg stehen bleibt (Leiste,
   Banner, Störmeldung, später der Kopf), hat auf jeder Seite dieselbe Lage.
2. **Der Inhalt passt sich im Rahmen an,** er wird nicht gedehnt. Im breiten
   Layout teilen Übersicht und Weg den Platz in zwei Spalten; kurze Seiten
   (Meldungen, Angekommen) stehen in einer lesbaren Spalte.
3. **Breiten als Tokens,** nicht als verstreute Zahlen.

Nicht Teil dieses Pakets: Kopf mit Menü ☰, Leiste mit rotem Plus, Beiträge
(D3/E-Pakete). Der Rahmen bereitet sie vor.

## 3. Bauteil `Seitenrahmen` (nicht `Bildschirm` – so heißt schon der Seitentyp in `navigation/bildschirme.ts`)

`frontend/src/aufbau/Seitenrahmen.tsx`

```tsx
export type Seite = 'eingabe' | 'dashboard' | 'navigation' | 'meldungen' | 'angekommen'
interface SeitenrahmenProps {
  seite: Seite
  oben?: ReactNode      // Echtzeit-Banner und Störmeldung (heute `meldung`)
  leiste: ReactNode     // die Navileiste, in App EINMAL gebaut
  lesbar?: boolean      // Inhalt in einer lesbaren Spalte (Meldungen, Angekommen)
  children: ReactNode
}
```

Rendert `<main className="app app-<seite>" data-seite="<seite>">`, darin
`oben`, den Inhalt (bei `lesbar` in `<div className="bildschirm-lesbar">`)
und zuletzt die Leiste. `App.tsx` nutzt ihn an allen fünf Stellen; die
Leiste entsteht dort einmal als Element.

## 4. Tokens (`index.css`, `:root`)

| Token | Wert | Bedeutung |
|---|---|---|
| `--rahmen-schmal` | `430px` | Rahmen in der Telefonspalte |
| `--rahmen-breit` | `1280px` | Rahmen ab „breit“, auf JEDER Seite |
| `--inhalt-lesbar` | `560px` | lesbare Spalte; zugleich die Knopfgruppe der Leiste |

„Breit“ bleibt `BREIT_ABFRAGE` = `(min-width: 700px) and (min-height: 600px)`.

- `.app { max-width: var(--rahmen-schmal) }`, in „breit“
  `.app { max-width: var(--rahmen-breit) }` – die Sonderregel
  `.app-eingabe { max-width: 1280px }` entfällt.
- `.navileiste { --leiste-gruppe: var(--inhalt-lesbar) }`.
- `.stoermeldung-inhalt { max-width: var(--rahmen-schmal) }` statt `430px`.

## 5. Seiten im breiten Layout

| Seite | Aufbau ab „breit“ |
|---|---|
| Eingabe | unverändert (ab 900 px drei Spalten) |
| Übersicht | Rollbereich als Raster, zwei gleich breite Spalten, 40 px Abstand: links **Lage** (Bahnhof, Ampel, Ankunft/Anschluss), rechts **Wahl** (Standortwahl, Routenwahl, Hinweise, „Meldung ansehen“, App-Hinweis). „Navigation starten“ schwebt über der rechten Spalte. |
| Weg | Bild und Schritt nebeneinander: Schema/Karte links (dehnbar), Schritt-Box rechts `minmax(340px, 400px)`, unten bündig; rollt sie über, rollt sie in sich. |
| Meldungen, Angekommen | eine lesbare Spalte `--inhalt-lesbar`, mittig – auf einer Achse mit der Knopfgruppe der Leiste. |

In der Telefonspalte ändert sich nichts Sichtbares: Die neuen Hüllen
(`dashboard-spalte`, `weg-flaeche`, `bildschirm-lesbar`) sind dort Spalten
mit demselben Abstand (18 px), den vorher `.app` bzw. der Rollbereich setzte.

**Angekommen:** Die grüne Fläche reicht bis an den Bildschirmrand
(`margin-inline: calc(50% - 50vw)`), ihr Inhalt steht in der lesbaren
Spalte. Am Handy ist das genau der bisherige Rand von −20 px.

**Echtzeit-Banner:** Mit einem Rahmen für alle Seiten ist es wieder überall
gleich breit; die Ausnahme vom 23.12. (`view-transition-name: none` im
breiten Layout) entfällt, das Banner steht beim Wechsel wieder still.

## 6. Prüfung

- Komponententest `Seitenrahmen`: Klasse, `data-seite`, Reihenfolge
  oben → Inhalt → Leiste, `lesbar`-Hülle.
- CSS-Tests: Tokens; `.app` nutzt nur Tokens als Breite; in „breit“ eine
  Rahmenbreite für alle Seiten und keine seitenbezogene `max-width`; Raster
  von Übersicht und Weg; keine Banner-Ausnahme mehr.
- Messung im Browser (Headless-Chrome, echtes `index.css` + `App.css`) auf
  1366 × 1024, 1180 × 820, 1024 × 1366, 834 × 1194, 390 × 844, 844 × 390:
  Rahmen auf allen Seiten gleich (Lage und Breite von `main`), Leiste gleich,
  kein waagerechtes Rollen; zwei Spalten nur ab „breit“.
- Volle Frontend-Suite, Lint, Build.

## 7. Risiken

- Das Ebenenschema misst seine Fensterhöhe per `ResizeObserver` – in der
  linken Spalte bekommt es mehr Höhe; das ist gewollt.
- Tests, die Seiten über `main.app-…` finden, bleiben gültig (Klassen
  bleiben, `app-meldungen` und `app-angekommen` kommen dazu).

## 8. Umgesetzt (24.12.2026) – Abweichungen nach Messung und Sichtprüfung

- **Weg nebeneinander erst ab 900 px** (wie die drei Spalten der Eingabe):
  Auf einem iPad 11" hochkant (834 px) blieben dem Bild neben der
  Schritt-Box nur 362 px.
- **Schritt oben, nicht unten bündig:** Unten stand er rechts unten, das
  aktive Band links oben – der Blick sprang diagonal. Er rückt um
  `ANKER_H` (56 px) ein und steht damit auf Höhe des aktiven Bandes; neben
  der Karte des Haltestellenpfads nicht.
- **Im festen Band schrumpft nur das Bild** (`.schema-bandkopf`,
  `.schema-bandfuss` mit `flex: none`): Im breiteren Schema wurde die rote
  Fußzeile sonst abgeschnitten.
- **„Navigation starten“ breit `width: auto`:** Mit den 100 % von
  `.knopf-primaer` war er 1240 px breit und ragte 577 px aus der Seite.
- **Text der grünen Fläche** bündig mit der lesbaren Spalte über
  `(100vw - 100%) / 2` statt über das Token – so stimmt er auch am Handy quer.

Gemessen (Headless-Chrome, echtes CSS, sechs Größen): Rahmen und Leiste auf
allen fünf Seiten je Größe gleich, Leiste 0 px zum Unterrand, kein
waagerechtes Rollen. Sichtprüfung mit der Beispielreise Berlin Hbf 14 → 6 auf
1366 × 1024, 1180 × 820, 1024 × 1366, 834 × 1194 und in der Telefonspalte.
Am echten iPad noch nicht gesehen.
