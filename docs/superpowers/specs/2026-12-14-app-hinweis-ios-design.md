# App-Hinweis nur für iPhone und iPad – Design (Weg C)

Stand: 14.12.2026 · Entscheidung Julian: Weg C (Kombination) · klein, ein Zweig `feat/app-hinweis-ios` von `main`

## Warum

Die Glühbirne (seit 06.12.2026) bringt laut Julian 0 % Engagement. Befunde:
Sie erreicht alle Besucher, laden können die App aber nur iOS-Nutzer (etwa 40 %
von 50–90 Besuchern am Tag); der Link steckt unsichtbar im Wort „Umstieg“; der
Satz nennt keinen Grund für die App; die Website misst nichts davon.

Ziel: mehr App-Downloads von iOS-Besuchern, ohne die Website aufdringlich zu
machen. Messbar über App Store Connect, ohne eigenes Tracking.

## Was gebaut wird

1. **Nur auf iOS-Geräten** (iPhone, iPad, iPod; iPadOS meldet sich als Mac mit
   Touch). Android, Desktop und die App selbst sehen weder Glühbirne noch
   Hinweis.
2. **Glühbirne mit Blase** (Eingabe und Bahnhofsseiten):
   - Der Satz „Umstieg gibt es jetzt auch als App im App Store.“ ohne Link;
     darunter ein sichtbarer **blauer, unterstrichener Link** „Im App Store
     ansehen“ (Julian; bewusste Ausnahme von DESIGN.md, wo es kein Blau gibt).
     Blau mit mind. 4,5:1 auf beiden Paletten.
   - **iOS außer Safari** (Chrome, Firefox, In-App-Browser): Die Blase klappt
     beim ersten Laden **einer Sitzung** einmal von selbst auf.
   - **Safari auf iOS**: **keine Glühbirne**, weil dort Apples Banner
     (Punkt 3) erscheint – nie zwei Hinweise auf einmal (Julian, 14.12.2026,
     nach dem Test auf dem iPhone; zuerst stand sie dort still da).
   - **Schließen** (× in der Blase, 44 px; Esc; erneutes Tippen auf die
     Birne): Glühbirne **und** Blase verschwinden für den Rest der Sitzung,
     auf allen Seiten derselben Sitzung.
   - Gemerkt im **`sessionStorage`** `umstieg.appHinweis` = „geschlossen“.
     Der alte `localStorage`-Eintrag gleichen Namens („gesehen“) wird beim
     Laden gelöscht.
3. **Smart App Banner** in Safari: `<meta name="apple-itunes-app"
   content="app-id=6829508658">` in `index.html` und im Kopf der
   Bahnhofsseiten. Kein Skript, kein Speicher; das Schließen merkt sich iOS.
4. **Hinweis auf der Übersicht** (nach einer berechneten Reise), nur iOS,
   nicht in der App, nicht während der Einführungstour, einmal je Sitzung:
   Tonfläche nach DESIGN.md mit
   „Unterwegs Bescheid bekommen“ / „Die App meldet Verspätung, Gleiswechsel
   und Ausfall auf dem Sperrbildschirm.“ / Link „Kostenlos im App Store laden“
   (blau, unterstrichen) / ×. Schließen merkt sich `sessionStorage`
   `umstieg.appHinweisReise` = „geschlossen“.
5. **Kampagnencodes**: Alle Links zum App Store laufen über eine Funktion, die
   `pt` (Anbieter-Token aus App Store Connect), `ct` (Stelle: `gluehbirne`,
   `uebersicht`, `banner`) und `mt=8` anhängt – **sobald Julian den
   Anbieter-Token liefert**. Bis dahin der Link ohne Zusätze.
6. **Datenschutzerklärung**: Abschnitt „Der Hinweis auf die App“ auf
   `sessionStorage`, Sitzungsende und Apples Banner umgeschrieben.

## Nicht

Kein eigenes Zählen von Klicks, keine Cookies, kein Vollbild, nichts, was die
Eingabe oder den Bahnhofstext verdeckt (Google: aufdringliche Interstitials),
kein Hinweis auf Android oder Desktop.

## Rechtlich (Einschätzung, keine Rechtsberatung)

Hinweis auf das eigene Angebot, jederzeit schließbar: keine unzumutbare
Belästigung (§ 7 UWG). Merken des Schließens im Sitzungsspeicher: im Interesse
des Nutzers, unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG), in der
Datenschutzerklärung genannt.

## Offen

- Anbieter-Token (`pt`) aus App Store Connect (Julian).
- Wirkung nach zwei bis vier Wochen in App Store Connect ansehen (Kampagnen,
  Seitenaufrufe aus dem Web).
