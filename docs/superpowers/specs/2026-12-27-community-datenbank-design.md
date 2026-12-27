# Community-Datenbank (Paket D1) – Design

Stand: 27.12.2026 · freigegeben von Julian (Plan vom 27.12.2026)

## Ziel

Die Regeln für Beiträge, Hinweise, Reaktionen, Meldungen und Moderation laufen
in der Datenbank (Supabase, Postgres 17) und sind getestet. Anmeldung (D2) und
Lesen (E4) bauen darauf auf.

Nicht in D1: Oberfläche, Backend-Schnittstellen, Clerk-Ereignisse, App Attest,
Foto-Upload, E-Mail-Versand, Produktionsprojekt.

## Aufbau

- **`intern`** enthält alle Tabellen und Hilfsfunktionen. Das Schema ist über
  die Schnittstelle nicht erreichbar, `anon` und `authenticated` haben kein
  Recht darauf. Zusätzlich sind auf jeder Tabelle Zeilenrechte eingeschaltet,
  ohne Regel, also alles verboten.
- **`public`** enthält nur Funktionen (`security definer`, leerer
  `search_path`). Sie sind die ganze Schnittstelle. Eine neue Funktion ohne
  ausdrücklich eingetragene Rechte lässt den Test `090-rechte` scheitern.
- **Kennung:** `auth.jwt()->>'sub'` (Clerk, Text). Nach außen geht nie die
  Kennung, nur der Benutzername.
- **Zeit:** `intern.jetzt()`. Tests stellen die Uhr über `umstieg.jetzt`; das
  wirkt nur in einer direkten Sitzung als `postgres`, nie über die
  Schnittstelle.
- **Fehler:** `message` ist ein fester Code (`konto_gesperrt`), `detail` der
  deutsche Satz, `hint` das Feld.

## Funktionen

| Gruppe | Funktion | Wer |
|---|---|---|
| Lesen | `beitraege_lesen`, `hinweise_lesen`, `gehzeit_gestoppt`, `schlagworte_vorschlagen`, `community_schalter` | alle |
| Konto | `profil_anlegen`, `benutzername_aendern`, `mein_profil`, `favorit_setzen`, `meine_favoriten`, `einstellungen_speichern`, `blockieren` | Konto |
| Schreiben | `beitrag_anlegen`, `beitrag_aendern`, `beitrag_loeschen`, `meine_beitraege`, `hinweis_geben`, `hinweis_erledigt`, `reagieren`, `beitrag_melden` | Konto |
| Mitteilungen | `meine_mitteilungen`, `mitteilung_gelesen`, `widersprechen` | Konto |
| Moderation | `moderation_liste`, `beitrag_entscheiden`, `hinweis_entscheiden`, `konto_sperren`, `konto_entsperren` | je Recht |
| Verwaltung | `moderator_setzen`, `einstellwert_setzen`, `wort_setzen` | Verwaltung |
| Backend | `gast_melden` | `service_role` |

Jede schreibende Funktion ruft zuerst `intern.pruefe_schreiben(art)`: angemeldet,
Community eingeschaltet, Profil vorhanden, nicht gesperrt, Tagesgrenze frei
(in den ersten 24 h die Hälfte). Dort setzt später App Attest an (C, Teil 2).

## Regeln, die hier festgelegt wurden

- **Barrierefrei** schließt Treppe und Rolltreppe aus, solange weder Aufzug noch
  Rampe angegeben ist (Julian, 27.12.2026).
- **`reagieren` ist eindeutig statt umschaltend:** Die Oberfläche schickt die
  gewünschte Reaktion oder `null` zum Zurücknehmen. So verfälscht eine doppelt
  gesendete Anfrage nichts. Erneutes „Aktuell“ nach 24 h erneuert den Zeitpunkt.
- **Zustand eines Hinweises** wird beim Lesen berechnet (`07` 4.1). Der Zeitlauf
  hält nur fest, was endgültig ist: beendet, archiviert, erste Bestätigung,
  letzter Zeitpunkt.
- **Beitrag gesperrt:** Seine Hinweise gelten als beendet, solange er gesperrt
  ist. Wird er wiederhergestellt, sind sie wieder da.
- **Bahnhof und Gleise** eines Beitrags sind nach dem Anlegen fest, sonst
  gälten Likes für einen anderen Weg.
- **Löschen** entfernt Titel, Text, Bausteine und Schlagworte sofort; die leere
  Zeile bleibt für das Protokoll.
- **Je Konto und Beitrag eine Meldung**, auch nach „Behalten“. Eine neue Frist
  braucht zwei andere Konten.
- **Sofort ausgeblendet** wird ab zwei zählenden Meldungen mit **demselben**
  schweren Grund (Personen auf Foto, rechtswidrig).
- **Moderatorrechte** brauchen `email` und `email_verified` im Clerk-Token. Das
  Token der Testinstanz enthält beides noch nicht (einzustellen in D2).
- **`mitteilung`** ist neu gegenüber dem Konzept: Nachricht mit Grund an die
  eintragende Person und Platz für den Widerspruch (`04` 7.2).
- **Sperrliste** (`intern.wortliste`): Die Migration legt nur reservierte Namen
  an. Schimpfwörter stehen nur in der Datenbank, nicht in diesem Repo.

## Tests

pgTAP in `supabase/tests`. CI: echte lokale Supabase in Docker. Lokal ohne
Docker: `npm run test:db` in `backend/` (PGlite mit nachgestellten Rollen und
`auth.jwt()`); maßgeblich ist das CI.
