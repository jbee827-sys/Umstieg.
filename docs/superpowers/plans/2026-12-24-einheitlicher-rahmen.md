# Einheitlicher Seitenrahmen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Alle fünf Seiten stehen in einem Rahmen gleicher Breite; Übersicht und Weg nutzen die Breite zweispaltig, kurze Seiten eine lesbare Spalte.

**Architecture:** Ein Bauteil `Seitenrahmen` (nicht `Bildschirm` – so heißt schon der Seitentyp in `navigation/bildschirme.ts`) ersetzt die fünf `<main>` in `App.tsx`. Breiten kommen aus drei Tokens in `index.css`. Die breiten Aufbauten sind reine CSS-Raster in der bestehenden `BREIT_ABFRAGE`, getragen von drei neuen Hüllen, die in der Telefonspalte nichts verändern.

**Tech Stack:** React 19, TypeScript, Vite 8, plain CSS, vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-24-einheitlicher-rahmen-design.md`

## Global Constraints

- Breit = `(min-width: 700px) and (min-height: 600px)` (`BREIT_ABFRAGE`, `aufbau/breite.ts`).
- Tokens: `--rahmen-schmal: 430px`, `--rahmen-breit: 1280px`, `--inhalt-lesbar: 560px`.
- Keine Regel mit `.navileiste` außer `.navileiste` selbst (`leiste-css.test.ts`).
- Kein `overflow: hidden` an `.app-eingabe`, `.app-dashboard`, `.app-navigation`.
- Deutsche Klassennamen, keine Emojis, Kommentare im Stil der Datei (ASCII-Umlaute in CSS).
- Frontend- und Backend-Suite nie parallel laufen lassen.

## Review Focus

- Kurze Seiten in der Telefonspalte: Leiste bleibt am Unterrand (Hüllen dürfen `margin-top: auto` der Leiste nicht brechen) – Messung in Task 5.
- Übersicht breit mit langem Inhalt: „Navigation starten“ verdeckt nichts in der rechten Spalte (Polster unten bleibt) – CSS-Test Task 2.
- Weg breit mit aufgeklappter Karte im Schritt: Schritt-Box rollt in sich statt die Seite zu verlängern – CSS-Test Task 3 (`overflow-y: auto`, `max-height: 100%`).
- Angekommen mit Echtzeit-Banner darüber: grüne Fläche bleibt bildschirmbreit, Text in der lesbaren Spalte – Messung Task 5.
- Handy quer (844 × 390): kein breiter Aufbau, keine zwei Spalten – Messung Task 5.

---

### Task 1: Rahmen – Tokens, Bauteil `Seitenrahmen` (nicht `Bildschirm` – so heißt schon der Seitentyp in `navigation/bildschirme.ts`), eine Breite für alle Seiten

**Files:**
- Create: `frontend/src/aufbau/Seitenrahmen.tsx`, `frontend/src/aufbau/Seitenrahmen.test.tsx`, `frontend/src/rahmen-breite-css.test.ts`
- Modify: `frontend/src/index.css` (`:root`), `frontend/src/App.css` (`.app`, BREIT-Block der Eingabe, `.navileiste`, `.stoermeldung-inhalt`, Banner-Ausnahme), `frontend/src/App.tsx` (fünf `<main>`), `frontend/src/eingabe-css.test.ts`, `frontend/src/leiste-css.test.ts`

**Interfaces:**
- Produces: `export type Seite`, `export function Seitenrahmen(props: SeitenrahmenProps): JSX.Element` mit `seite`, `oben?`, `leiste`, `lesbar?`, `children`; Klasse `bildschirm-lesbar`.

- [ ] **Step 1:** Tests schreiben – `Seitenrahmen.test.tsx`: `main` hat Klassen `app app-dashboard` und `data-seite="dashboard"`; Kinder in Reihenfolge oben, Inhalt, Leiste; mit `lesbar` steckt der Inhalt (nicht oben, nicht Leiste) in `.bildschirm-lesbar`. `rahmen-breite-css.test.ts`: die drei Tokens in `index.css`; `.app` enthält `max-width: var(--rahmen-schmal)`; im BREIT-Block `.app` mit `max-width: var(--rahmen-breit)`; kein `max-width` für `.app-eingabe`/`-dashboard`/`-navigation` irgendwo; `.navileiste` enthält `--leiste-gruppe: var(--inhalt-lesbar)`; keine `view-transition-name: none`. In `leiste-css.test.ts` die Erwartung `--leiste-gruppe: 560px` und den Banner-Block entsprechend ersetzen, in `eingabe-css.test.ts` die 1280-Erwartung auf `.app`/Token umstellen.
- [ ] **Step 2:** `npx vitest run src/aufbau/Seitenrahmen.test.tsx src/rahmen-breite-css.test.ts src/leiste-css.test.ts src/eingabe-css.test.ts` → FAIL.
- [ ] **Step 3:** Implementieren: Tokens, CSS-Änderungen, `Seitenrahmen`; in `App.tsx` `const leiste = <Navileiste … />` einmal, jede Seite `<Seitenrahmen seite=… oben={meldung} leiste={leiste} [lesbar]>`. `.bildschirm-lesbar { display:flex; flex-direction:column; gap:18px; width:100%; max-width:var(--inhalt-lesbar); margin-inline:auto }`.
- [ ] **Step 4:** Gezielte Tests → PASS; danach `App.test.tsx`, `Kopf.test.tsx`, `Navileiste.test.tsx` → PASS.
- [ ] **Step 5:** Commit `feat(frontend): ein Rahmen fuer alle Seiten (Bildschirm, Breiten-Tokens)`.

### Task 2: Übersicht zweispaltig

**Files:** Modify `frontend/src/screens/Dashboard.tsx` (zwei Hüllen im Rollbereich), `frontend/src/App.css`; Test `frontend/src/screens/dashboard-css.test.ts`, `frontend/src/screens/Dashboard.test.tsx`

- [ ] **Step 1:** Tests: `Dashboard.test.tsx` – `.dashboard-spalte.lage` enthält die Überschrift (Bahnhofsname) und die Ampel, `.dashboard-spalte.wahl` enthält die Gruppe „Routenvariante“. `dashboard-css.test.ts` – `.dashboard-spalte` ist `display: flex`, `flex-direction: column`, `gap: 18px`; im BREIT-Block `.dashboard-rollbereich` mit `display: grid`, `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)`, `column-gap: 40px`, `align-items: start`, und `.dashboard-flaeche > .knopf-schwebend` mit `left: calc(50% + 20px)`; `padding-bottom` des Rollbereichs (76px) bleibt.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3:** Hüllen `<div className="dashboard-spalte lage">` (routen-kopf, Ampel, dashboard-bloecke) und `<div className="dashboard-spalte wahl">` (Rest bis `AppHinweisReise`); CSS.
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5:** Commit `feat(frontend): Uebersicht im breiten Layout zweispaltig`.

### Task 3: Weg zweispaltig

**Files:** Modify `frontend/src/screens/Navigation.tsx` (Hülle `weg-flaeche` statt Fragment), `frontend/src/App.css`; Test `frontend/src/navigation-css.test.ts` (neu), `frontend/src/screens/Navigation.test.tsx`

- [ ] **Step 1:** Tests: `Navigation.test.tsx` – `.weg-flaeche` enthält Schema-Bereich und `section.schrittsheet`. `navigation-css.test.ts` – `.weg-flaeche` `display: flex`, `flex-direction: column`, `flex: 1 1 auto`, `min-height: 0`, `gap: 18px`; BREIT: `.weg-flaeche` `display: grid`, `grid-template-columns: minmax(0, 1fr) minmax(340px, 400px)`, `grid-template-rows: minmax(0, 1fr)`, `column-gap: 32px`; `.weg-flaeche > .schrittsheet` `align-self: end`, `max-height: 100%`, `overflow-y: auto`.
- [ ] **Step 2:** Tests → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Tests → PASS, `Ebenenschema.test.tsx` → PASS.
- [ ] **Step 5:** Commit `feat(frontend): Weg im breiten Layout mit Bild und Schritt nebeneinander`.

### Task 4: Meldungen und Angekommen in der lesbaren Spalte

**Files:** Modify `frontend/src/App.tsx` (`lesbar` an beiden), `frontend/src/App.css` (`.angekommen-flaeche`); Test `frontend/src/rahmen-breite-css.test.ts`

- [ ] **Step 1:** Test: `.angekommen-flaeche` enthält `margin-inline: calc(50% - 50vw)` und ein `padding`, das `calc((100vw - var(--inhalt-lesbar)) / 2)` enthält; App-Test: auf „angekommen“ liegt `.angekommen-flaeche` in `.bildschirm-lesbar`.
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(frontend): kurze Seiten in der lesbaren Spalte, Angekommen bis an den Rand`.

### Task 5: Messen, Suite, Doku

- [ ] **Step 1:** Messseite `frontend/.entwurf/leiste/messen.html` um alle fünf Seitenklassen und die Hüllen erweitern; Größen aus Spec §6; Ergebnis: `main`-Lage/-Breite je Größe auf allen Seiten gleich, Leiste gleich, `waagerecht` 0, zwei Spalten nur ab breit, Leiste 0 px zum Unterrand auf kurzer Seite.
- [ ] **Step 2:** `npm test`, `npm run lint`, `npm run build` in `frontend/` → grün.
- [ ] **Step 3:** `design/DESIGN.md` Abschnitt Layout um Rahmen und Tokens ergänzen; Stand in `E:\Claude-code\Readme-intern.md`.
- [ ] **Step 4:** Commit `docs: einheitlicher Rahmen in DESIGN.md`.
