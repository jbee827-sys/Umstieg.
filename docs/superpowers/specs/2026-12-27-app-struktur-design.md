# Neue App-Struktur (Paket D3) – Design

Stand: 27.12.2026 · **freigegeben von Julian** · Grundlage: Konzept
V2.0.0 `05` (Abschnitte 2–4) und Design-Vorschau A4 (bestätigt 10.12.2026)

## Ziel

Die App bekommt die Leiste mit rotem Plus und das Menü ☰. Die Website behält
ihre Oberfläche. Anmeldung (D2) und Beiträge (E) hängen sich später in das Menü
und die Übersicht ein.

## Wo sie gilt

`neueStruktur()` in `plattform/`: wahr in der App, sonst falsch. Ausnahme nur in
der Test-Umgebung (`VITE_UMGEBUNG=test`): `test.umstieg.online/?ansicht=app`
zeigt sie im Browser, gemerkt für die Sitzung. So lässt sie sich ohne
TestFlight ansehen und in der Gerätematrix messen. In der Produktion hat der
Schalter keine Wirkung (Test).

## Leiste

- Rotes Plus links, 52 px rund, „Neuer Umstieg“; daneben Übersicht · Weg ·
  Meldungen, gleich breit, immer sichtbar.
- Aktuell: Kartengrau, 700, darunter 3 px rote Marke. Übrige: Nebelgrau, 500.
- Ohne Reise gedämpft (`aria-disabled`), Abzeichen wie bisher.
- Das Plus führt zur Eingabe. Die laufende Reise bleibt, bis ein neuer Umstieg
  berechnet ist.
- **Abweichung vom Konzept (Julian, 27.12.2026):** „Umstieg starten“ bleibt als
  beschrifteter Knopf auf der Eingabe. Ein Plus sagt nicht „berechnen“, und
  derselbe Knopf hätte sonst je nach Seite zwei Bedeutungen.

## Kopf und Menü

- ☰ steht auf jeder Seite an derselben Stelle: oben rechts im `Seitenrahmen`,
  44 px. Es bekommt keine eigene Zeile, sondern steht neben Wortmarke bzw.
  Seitentitel – die Weg-Seite hat auf dem Handy quer keine Höhe übrig.
- Blatt von rechts, 85 % breit (höchstens 360 px), 320 ms, bei reduzierter
  Bewegung sofort. `<dialog>`: Fokus bleibt darin, Escape, Antippen daneben und
  × schließen, Fokus kehrt zu ☰ zurück.
- Inhalt in D3: **Einstellungen · Etwas melden · Einführung ansehen**, unten
  klein Datenschutz · Impressum · Daten.
- Anmelden, Beitrag erstellen, Beiträge ansehen, Meine Beiträge, Favoriten,
  Moderation und Community-Regeln kommen mit D2 bzw. E dazu. In der
  Test-Umgebung stehen Anmelden, Beitrag erstellen, Beiträge ansehen und
  Community-Regeln schon da und sagen, dass sie in Arbeit sind (Julian);
  außerhalb davon erscheinen sie erst, wenn sie funktionieren.
- **Einstellungen** (zweite Ansicht im Blatt): Gehtempo, Darstellung, anonyme
  Zählung. Das Gehtempo gilt ab der nächsten Berechnung und wird in der App
  gemerkt.

## Was dafür von der Eingabe verschwindet (nur App)

Aufklapper „Einstellungen“, „Etwas melden“, Fußzeile und der Knopf „i“. Auf der
Website bleibt alles, wo es ist.

## Einführungstour

Der Schritt „Jederzeit wechseln“ nennt in der App das Plus. Start über das Menü;
das Blatt schließt vorher.

## Nicht in D3

Beitragsseite, Knopf „Beiträge (n)“, Anmeldung, Seitenleiste auf dem iPad.
