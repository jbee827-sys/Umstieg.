# App Store: Vorlagen für den Store-Eintrag (Paket 10)

Stand 02.12.2026 (erste Fassung 24.10.2026; am 30.11. gegen Apples aktuelle
Anforderungen geprüft, siehe „Prüfung 30.11.2026“ am Ende). Claude liefert,
Julian trägt in App Store Connect ein und gibt frei. Grenzen von Apple in
Klammern; gezählt mit Leerzeichen.

## Grunddaten

| Feld | Wert |
|---|---|
| Name (30) | `Umstieg.` |
| Untertitel (30) | `Von Gleis zu Gleis umsteigen` (28) |
| Primäre Kategorie | Navigation |
| Sekundäre Kategorie | Reisen |
| Preis | kostenlos |
| Verfügbarkeit | nur Deutschland (Österreich und Schweiz später) |
| Support-URL | `https://www.umstieg.online/impressum` |
| Datenschutz-URL | `https://www.umstieg.online/datenschutz` |
| Marketing-URL | `https://www.umstieg.online/` |
| Copyright | `2026 Julian Beerbaum` |
| Altersfreigabe | 4+ – Fragebogen siehe unten |
| Inhaltsrechte | **Ja** – die App zeigt Inhalte Dritter, und die Rechte und Einwilligungen dazu liegen vor (bestätigt 02.12.2026) |
| Anmeldung für die Prüfung | nicht nötig (kein Konto) |
| Kontakt für die Prüfung | Vorname, Name, Telefon, E-Mail – trägt Julian ein |

## Altersfreigabe (Fragebogen seit 2025)

Apple hat die Stufen 2025 auf 4+, 9+, 13+, 16+ und 18+ umgestellt und
Pflichtfragen ergänzt (In-App-Kontrollen, Fähigkeiten, Medizin/Wellness).
Seit dem 16.11.2026 fragt App Store Connect zusätzlich nach **geteiltem
Standort**, Pflicht für alle Apps bis zum 12.01.2027.

- Alle Inhaltsfragen (Gewalt, Sexualität, Glücksspiel, Drogen, Horror …):
  **Keine**
- Medizinische oder Wellness-Themen: **Nein**
- Freier Web-Zugang: **Nein** (Links öffnen nur einzelne Seiten in einer
  Safari-Ansicht)
- Nutzergenerierte Inhalte: **Nein**
- Nachrichten/Chat: **Nein** („Etwas melden“ ist eine Mail an uns, kein
  Austausch zwischen Nutzern)
- Werbung: **Nein**
- Geteilter Standort (mit anderen Personen): **Nein**
- In-App-Kontrollen / Elternkontrolle / Altersprüfung: **Nein**

Ergebnis: 4+.

## Schlüsselwörter (100)

Ohne „DB“, „Deutsche Bahn“, „ICE“ und andere Marken (Richtlinie 2.3.7), ohne
Wörter, die schon in Name oder Untertitel stehen:

```
umsteigen,bahnhof,anschluss,bahnsteig,zug,weg,aufzug,barrierefrei,verspätung,gleiswechsel,reise
```

(95 Zeichen, 96 Byte – Apple zählt Byte.)

## Werbetext (170)

> Umstieg. warnt dich, wenn dein Anschluss das Gleis wechselt, und erinnert
> dich fünf Minuten vor der Ankunft an dein Abfahrtsgleis.

(Ohne „Neu:“ – für die erste Fassung ist nichts neu. Der Werbetext lässt sich
jederzeit ohne neue Prüfung ändern.)

## Beschreibung (4000)

> Du kommst auf Gleis 14 an, dein Anschluss fährt in acht Minuten von Gleis 6 –
> und du weißt nicht, wo es langgeht. Umstieg. zeigt dir den Weg durch den
> Bahnhof: ab der Stelle, an der dein Wagen hält, über Treppe, Rolltreppe,
> Aufzug oder Unterführung, Schritt für Schritt bis zum Abfahrtsgleis.
>
> SO FUNKTIONIERT ES
> • Bahnhof wählen – oder den Standort erkennen lassen
> • Ankunfts- und Anschlusszug aus der Tafel wählen, die Gleise übernimmt die App
> • Weg starten: ein Ebenenschema zeigt jede Ebene, die du durchquerst
>
> SCHAFFE ICH DEN ANSCHLUSS?
> Eine Ampel vergleicht laufend die Restzeit bis zur Abfahrt mit deiner
> Gehzeit – mit den Live-Daten der Bahn. Grün heißt entspannt, Gelb knapp,
> Rot kaum zu schaffen.
>
> UNTERWEGS
> • Mitteilung bei Gleiswechsel, neuer Abfahrtszeit oder Ausfall – auch bei
>   gesperrtem Handy
> • Erinnerung fünf Minuten vor der Ankunft
> • Barrierefreie Route mit Aufzug oder Route mit Stopp an WC und Kiosk
> • Gehtempo wählbar, der Bildschirm bleibt beim Gehen an
> • Verbindung aus einer Reise-App teilen und direkt übernehmen
>
> BUS, TRAM UND U-BAHN
> Auch der Weg vom Zug zur Haltestelle vor dem Bahnhof – und zwischen zwei
> Haltestellen.
>
> OHNE KONTO, OHNE WERBUNG
> Umstieg. ist kostenlos, braucht keine Anmeldung und zeigt keine Werbung.
> Dein Standort wird nur mit deiner Erlaubnis verwendet, auf dem Gerät
> gerundet und nirgends gespeichert.
>
> Für Bahnhöfe in Deutschland.
>
> Quelloffen unter der AGPL:
> https://github.com/jbee827-sys/Umstieg.

Die Quellen (DB, Transitous/DELFI, OpenStreetMap, OpenFreeMap) nennt die App
selbst unter „Daten“; im Store-Text sind sie nicht nötig und seit dem
02.12.2026 gestrichen. Der Punkt am Ende des Links gehört zum Namen des
Repos (`Umstieg.`) – deshalb steht der Link allein in der letzten Zeile.

## Neuigkeiten (erst ab Version 1.0.1)

Bei der ersten Version zeigt App Store Connect das Feld „Neuigkeiten“ nicht
an. Für das erste Update liegt bereit:

> Die erste Fassung von Umstieg. als App – mit Mitteilungen bei Gleiswechsel,
> Erinnerung vor der Ankunft und Haptik beim Gehen.

## Bildschirmfotos

Erzeugt der Actions-Ablauf `iOS` bei jedem Lauf (Artefakt
`ios-bildschirmfotos`): iPhone 6,9 Zoll und iPad 13 Zoll, hell und dunkel,
je Eingabe, Übersicht und Weg mit der Beispielreise Berlin Hbf. Apple
verlangt für iPhone mindestens ein Foto in 6,9 Zoll (1320 × 2868) und für
iPad in 13 Zoll (2064 × 2752); kleinere Größen leitet App Store Connect
daraus ab. Julian wählt aus (Vorschlag: hell, alle drei Bildschirme).
**Beide Sätze sind Pflicht**: Die App läuft auch auf dem iPad
(`TARGETED_DEVICE_FAMILY = 1,2`). Fotos aus einem Bau ohne
„Testmitteilung“-Knopf nehmen.

## Barrierefreiheit (freiwillig)

Das Barrierefreiheits-Etikett ist noch freiwillig. Angeben darf man eine
Funktion nur, wenn alle üblichen Aufgaben der App damit gehen. Vorschlag:
vorerst leer lassen. *Dunkle Darstellung* erst angeben, wenn Julian sie am
iPhone durchgeprüft hat; VoiceOver und Große Schrift erst nach eigener Prüfung.

## App-Datenschutz („Datenschutz-Etikett“)

Frage in App Store Connect: *Erfassen Sie oder Ihre Drittanbieter Daten von
dieser App?*

Nach Apples Begriff heißt „erfassen“: vom Gerät übertragen **und** länger
aufbewahrt, als die Anfrage in Echtzeit braucht. Umstieg. bewahrt nichts auf
(Datenschutzerklärung). Die gerundete Koordinate geht aber über unseren
Server an Transitous, und dort haben wir keinen Einfluss darauf, ob sie
protokolliert wird. Deshalb der vorsichtige Vorschlag:

- **Ja, Daten werden erfasst** – sieben Arten (Kontakt und Kundensupport seit
  dem 16.11.2026, für „Etwas melden“ in der App; Gerätekennung und Andere
  Daten seit dem 26.11.2026, für die Server-Mitteilungen; Diagnosedaten seit
  dem 30.11.2026, weil das Firebase-SDK sie in seinem Manifest angibt):
  - *Standort → Genauer Standort*: Verwendung **App-Funktionalität**, mit
    der Identität verknüpft **Nein**, Tracking **Nein**. Nicht „grob“: Die
    App rundet auf drei Nachkommastellen (etwa 110 m), und ab drei Stellen
    zählt Apple den Standort als genau (berichtigt am 16.11.2026).
  - *Nutzungsdaten → Produktinteraktion*: Verwendung **Analyse**, mit der
    Identität verknüpft **Nein**, Tracking **Nein** (die Nutzungszählung mit
    Einwilligung, Paket 4 – nur Ereignisnamen, Summen je Stunde)
  - *Kontaktinformationen → E-Mail-Adresse*: Verwendung
    **App-Funktionalität**, mit der Identität verknüpft **Ja**, Tracking
    **Nein** (freiwillig in „Etwas melden“, nur für die Antwort)
  - *Benutzerinhalte → Kundensupport*: Verwendung **App-Funktionalität**,
    mit der Identität verknüpft **Ja**, Tracking **Nein** (die Nachricht aus
    „Etwas melden“; sie liegt bis zu 12 Monate im Postfach)
  - *Kennungen → Geräte-ID*: Verwendung **App-Funktionalität**, mit der
    Identität verknüpft **Nein**, Tracking **Nein** (das FCM-Token für die
    Mitteilungen; nur mit der Mitteilungs-Erlaubnis von iOS)
  - *Andere Daten → Andere Datentypen*: Verwendung **App-Funktionalität**
    und **Analyse**, mit der Identität verknüpft **Nein**, Tracking **Nein**
    (die laufende Reise – Bahnhof, Züge, Gleise, Zeiten –, die der Server bis
    kurz nach der Abfahrt, höchstens 8 Stunden, im Arbeitsspeicher hält;
    Google erhält als Auftragsverarbeiter Token und Mitteilungstext. „Analyse“
    nur, weil das Manifest von FirebaseMessaging diesen Zweck nennt – wir
    werten nichts aus)
  - *Diagnose → Andere Diagnosedaten*: Verwendung **App-Funktionalität** und
    **Analyse**, mit der Identität verknüpft **Nein**, Tracking **Nein**
    (der Firebase-„User-Agent“: Gerätetyp, iOS-Version, Bundle-ID; laut den
    Manifesten von FirebaseMessaging und FirebaseInstallations)

Warum die Firebase-Angaben: Firebase bringt eigene Privacy-Manifeste mit
(`FirebaseMessaging`: Geräte-ID, Andere Daten [Analyse], Andere
Diagnosedaten; `FirebaseInstallations`: Andere Diagnosedaten [Analyse]).
Apple fasst alle Manifeste eines Baus im Datenschutzbericht zusammen. Das
Etikett in App Store Connect soll dazu passen, sonst kann die Prüfung
nachfragen. Firebase selbst schreibt, der Entwickler müsse die Angaben am
tatsächlichen Gebrauch prüfen
(firebase.google.com/docs/ios/app-store-data-collection).

„Verknüpft: Ja“ ist die vorsichtige Angabe: Wer seine Adresse dazuschreibt,
ist über sie erkennbar, und die Nachricht steht in derselben Mail. Apple
nimmt freiwillige Rückmeldeformulare unter Bedingungen von der Angabepflicht
aus (selten genutzt, nicht Kernfunktion, jedes Mal bewusst abgeschickt) –
ob die Ausnahme hier greift, muss Julian in App Store Connect an Apples
aktuellem Wortlaut prüfen. Angeben schadet nicht; Weglassen kann es.

Die strenge Lesart („Daten werden nicht erfasst“) wäre vertretbar, solange
nur unser Server die Koordinate sieht; mit Transitous als Drittem ist sie es
nicht sicher. Die ersten sechs Angaben stehen in `PrivacyInfo.xcprivacy`; die
Diagnosedaten deckt das Manifest des Firebase-SDK ab. Zusätzlich steht dort
seit dem 30.11.2026 der Grund `1C8F.1` für `UserDefaults` (App Group der
Teilen-Erweiterung), ebenso in `Teilen/PrivacyInfo.xcprivacy`.

Die gespeicherte Reise im `localStorage` der App (seit 30.11.2026) zählt
nicht: Was nur auf dem Gerät bleibt, gilt bei Apple nicht als „erfasst“.

## Exportkonformität

`ITSAppUsesNonExemptEncryption = NO` steht in `Info.plist` – die App nutzt nur
die Verschlüsselung des Systems (HTTPS). Die Frage erscheint dann nicht.

## Hinweis für die Prüfung (App Review Information → Notes, englisch)

> Umstieg. helps rail passengers in Germany change trains: it shows the walking
> route inside a station from the arrival platform to the departure platform
> (stairs, escalators, lifts, underpasses), step by step and level by level,
> and continuously rates whether the connection can still be made, based on
> live data from Deutsche Bahn.
>
> No account is needed. All data covers stations in Germany only, so live
> results outside Germany are empty.
>
> To see the full flow without being at a German station: on the first screen,
> tap the round "i" at the top right. A guided tour runs through a recorded
> example journey at Berlin Hbf (arrival on platform 14, connection from
> platform 6) on the real screens – input, overview and route – without network
> access.
>
> Native features beyond the website:
> - Notifications when a train of the journey changes platform or time or is
>   cancelled, when the connection becomes unlikely (status turns red), and five
>   minutes before arrival. Permission is requested only once a journey is
>   running. With permission, the app registers the running journey with our
>   server, which watches the departure board and sends the notifications via
>   Firebase Cloud Messaging (no Google Analytics, no other Firebase services); the
>   journey is held in memory only until shortly after departure (at most 8
>   hours). Without permission or server, the app falls back to local
>   notifications. Long-press a notification to see the live status (content
>   extension).
> - Location via Core Location ("while using"), requested only after the user
>   taps "Weiter" below the explanation shown first. Used to detect
>   the station and the arrival at the platform; rounded on device, not stored.
>   Info.plist also contains NSLocationAlwaysAndWhenInUseUsageDescription only
>   because the location plugin's code includes an "always" request (ITMS-90683);
>   the app never asks for "always" access.
> - Haptic feedback on step changes and arrival; screen stays awake during
>   navigation.
> - Optional anonymous usage counting, asked once with equal "Ja"/"Nein"
>   buttons and revocable under "Einstellungen". Only event names are sent to
>   our own server; nothing is sent without consent.
> - Share extension: in a journey planner app (e.g. DB Navigator), share a
>   connection as text and pick "Umstieg." in the share sheet. The next time
>   Umstieg. opens, the "Reise importieren" dialog shows the connection and
>   asks which change to take over.
>
> - "Etwas melden" (report a problem, below the settings on the first screen): sends a message,
>   and optionally an email address for a reply, by email to the developer.
>   There is no exchange between users.
>
> Live notifications need a real train journey in Germany. The attached screen
> recording shows them on a locked iPhone during a real journey, including the
> long-press view, and the share extension with DB Navigator.
>
> The app is open source under the AGPL with an additional permission for app
> store distribution. The repository name ends with a dot, so the link is:
> <https://github.com/jbee827-sys/Umstieg.>

## Prüfung 30.11.2026 – was vor dem Einreichen noch fehlt

Abgeglichen mit den App Review Guidelines (Fassung 16.10.2026), den Seiten
„App Privacy Details“ und „Submitting“, der Altersfreigabe 2025/2026, den
Bildschirmfoto-Größen und den Firebase-Manifesten.

**Texte:** fertig (Name, Untertitel 28/30, Schlüsselwörter 96/100 Byte ohne
Marken, Werbetext, Beschreibung, URLs, Prüfhinweis). Alle Funktionen der
Beschreibung sind mit den Mitteilungen in 1.0 wahr.

**Erledigt im Code (30.11.2026):** Privacy-Manifest mit `UserDefaults`/`1C8F.1`
(App und Teilen); `aps-environment` = `development` (Ursache für das
Scheitern von Lauf 21 im Archiv); Datenschutzerklärung nennt die
Firebase-Diagnosedaten.

**Erledigt am 02.12.2026:** Testfunktionen entfernt („Testmitteilung senden“
samt Backend-Route, „Teilen-Diagnose“; Richtlinien 2.1/2.5.19). Rechte und
Einwilligungen an den Inhalten bestätigt (5.2.1/5.2.2). Die Vorabfrage zum
Standort hat nur noch einen neutralen Knopf „Weiter“ (5.1.1(iv)).

**Noch offen:**
1. Neuer Bau mit Firebase (*Run workflow* auf `main`, Version 1.0 aus dem
   Projekt) und Test am iPhone.
2. Bildschirmfotos (iPhone 6,9" und iPad 13") aus dem Artefakt dieses Baus
   wählen und vorher ansehen. Nicht die Kampagnenfotos in
   `Umstieg_Konzepte/10-…/screenshots` nehmen – die stammen aus der
   Web-Fassung (Hinweis „Browsereinstellungen“).
3. In App Store Connect: Etikett mit sieben Arten, Altersfreigabe-Fragebogen,
   Inhaltsrechte, Prüfkontakt, Bildschirmfotos iPhone **und** iPad.
4. iPad-Sichtprüfung (die Prüfung testet iPhone-Apps auch auf dem iPad). Seit dem
   02.12.2026 laufen iPhone und iPad nur im Hochformat (`Info.plist`), das iPad
   mit `UIRequiresFullScreen` (kein geteilter Bildschirm). Grund: Übersicht und
   Weg wirkten auf dem iPad quer als schmale Spalte mit viel Leerraum; ein
   breites Layout kommt später.
5. Version: *Run workflow* auf `main` – ohne Tag nimmt der Ablauf
   `MARKETING_VERSION` = 1.0 aus dem Projekt. Der alte Tag `app-v1.0.0`
   (Commit `1fd512d`) bleibt unbenutzt.

`NSLocationAlwaysAndWhenInUseUsageDescription` bleibt in `Info.plist`, obwohl
die App nur „Beim Verwenden“ fragt. Ohne den Text meldet Apple ITMS-90683,
weil das Standort-Plugin die „Immer“-Abfrage im Code enthält
(`docs/app-ios.md`).

SDK: Hochladen verlangt seit 28.04.2026 Xcode 26 mit iOS-26-SDK; der Ablauf
läuft auf `macos-26`. Ab April 2027 kommen Xcode 27 und iOS 15 als Minimum.
