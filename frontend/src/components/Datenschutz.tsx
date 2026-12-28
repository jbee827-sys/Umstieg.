import { BETREIBER } from '../rechtliches/betreiber'

// Beschreibt ausschliesslich, was der Code tatsaechlich tut. Bei Aenderungen
// an der Datenverarbeitung ist diese Seite mitzupflegen:
// - Standort: standort/useStandort.ts, standort/bahnhofErkennung.ts (Rundung)
// - Haltestellen ueber Transitous, seit Umstieg 2.0: backend/src/clients/
//   haltestellen.ts (Standortsuche ohne Zwischenspeicher), clients/motis.ts
//   (rundeKoordinate), abgesichert in backend/test/datenschutz.test.ts
// - Eingabe im sessionStorage: sitzung/eingabespeicher.ts, abgesichert in
//   sitzung/eingabespeicher.test.ts ("fasst localStorage nicht an") und
//   components/Datenschutz.test.tsx
// - Reise (Route, Meldungen) im sessionStorage, seit 11.10.2026:
//   sitzung/reisespeicher.ts, geloescht bei „Angekommen" (App.tsx,
//   bestaetigeAnkunft), abgesichert in sitzung/reisespeicher.test.ts und
//   App.test.tsx. In der App seit 30.11.2026 im localStorage (reiseAblage),
//   abgesichert in sitzung/reisespeicher.app.test.ts
// - Adressen je Bildschirm (/eingabe, /weg ...), seit 11.10.2026:
//   navigation/adressen.ts - sie tragen keine Reisedaten
// - Darstellung (Hell/Dunkel) im localStorage, seit 05.10.2026:
//   einstellungen/darstellung.ts, abgesichert in
//   einstellungen/darstellung.test.ts ("schreibt nichts, solange niemand
//   waehlt", "loescht den Eintrag, wenn wieder System gewaehlt wird")
// - Hinweis auf die App (Gluehbirne, Uebersicht) seit 14.12.2026 im
//   sessionStorage `umstieg.appHinweis` und `umstieg.appHinweisReise`
//   („geschlossen“, nur iPhone/iPad; bis 13.12. localStorage „gesehen“, wird
//   geloescht): apphinweis/Gluehbirne.tsx (Eingabe), AppHinweisReise.tsx
//   (Uebersicht), gluehbirne-seiten.js (Bahnhofsseiten), abgesichert in
//   deren Tests ("legt vor dem Schliessen nichts ab")
// - Kartenkacheln: components/Karte.tsx (OpenFreeMap seit 24.10.2026)
// - Schriften: index.css (lokale @font-face, KEIN Google Fonts)
// - App (iOS), seit 24.10.2026: plattform/ (istApp, geraet, mitteilungen),
//   standort/appStandort.ts, abgesichert in plattform/*.test.ts und
//   standort/useStandort.app.test.ts
// - Nutzungszaehlung der App mit Einwilligung, seit 24.10.2026:
//   analytik/einwilligung.ts (localStorage `umstieg.messung`, nur der Name an
//   POST /api/zaehle), backend/src/routes/zaehler.ts (Summen je Stunde),
//   abgesichert in analytik/einwilligung.test.ts und backend/test/zaehler.test.ts
// - Reichweitenmessung: main.tsx (<Analytics>), analytik/ereignis.ts
//   (schneidet die Abfragezeichenkette ab), abgesichert in
//   analytik/ereignis.test.ts und components/Datenschutz.test.tsx
// - Vorgerenderte Bahnhofsseiten, seit 21.10.2026: dieselbe Messung ohne
//   React (bahnhofsseiten/messung.js, schneidet die Abfrage ebenso ab),
//   abgesichert in bahnhofsseiten/messung.test.ts
// - Vier Ereignisse je Umstieg, seit 21.10.2026: analytik/ereignis.ts
//   (melde - nur der Name), analytik/messpunkte.ts, abgesichert in
//   analytik/messpunkte.test.ts und App.nutzergewinnung.test.tsx
// - „Etwas melden", seit 11.11.2026, seit 16.11.2026 auch in der App (Spec 2026-11-10):
//   components/EtwasMelden.tsx und api/meldung.ts (nur Text und freiwillige
//   Adresse), backend/src/routes/meldung.ts und clients/mailversand.ts (SMTP
//   ueber web.de, nichts gespeichert, nichts protokolliert), abgesichert in
//   backend/test/datenschutz.test.ts („schreibt weder Text noch Adresse einer
//   Meldung ins Protokoll") und components/Eingabe.etwas-melden.test.tsx;
//   App-Datenschutz: ios/App/App/PrivacyInfo.xcprivacy
// - Server-Mitteilungen der App, seit 26.11.2026 (Konzept Mitteilungen 7):
//   plattform/push.ts und api/mitteilungen.ts (Token + Reise, nie ohne
//   iOS-Erlaubnis), backend/src/core/reisewachen.ts (nur RAM, Ende nach
//   Abfahrt + 2 Min. bzw. 8 h, Protokoll nur Summen) und clients/fcm.ts,
//   abgesichert in plattform/push.test.ts und backend/test/reisewachen.test.ts
// - Backend ohne Zugriffsprotokoll: backend/src/app.ts
//   (disableRequestLogging), abgesichert in backend/test/datenschutz.test.ts
// - Ratenbegrenzung und Sicherheitsprotokoll: backend/src/app.ts (GRENZEN,
//   trustProxy), backend/src/core/sicherheitsprotokoll.ts, abgesichert in
//   backend/test/ratelimit.test.ts und backend/test/datenschutz.test.ts
//
//   Seit dem 03.09.2026 begrenzt der Server die Anfragen je Aufrufer und
//   meldet, WENN eine Grenze gegriffen hat. Der Eintrag traegt Ereignisart,
//   Routen-Muster und Trefferzahl - keine Adresse, keine URL. Die Adresse
//   bleibt im Zaehlwerk im Arbeitsspeicher. Damit war der Satz „Die Anwendung
//   selbst schreibt keine Protokolle" nicht mehr zu halten; er ist durch die
//   genauere Aussage ersetzt, dass kein ZUGRIFFSPROTOKOLL gefuehrt wird.
//
//   Nicht mehr `logger: false`: Seit dem 02.09.2026 protokolliert das Backend
//   Ausfaelle (Overpass, FaSta, RIS::Stations, Timetables), damit sie nicht
//   lautlos geschehen. Diese Eintraege haengen an einem Bahnhof, nicht an
//   einem Menschen - kein Personenbezug. Was ausbleibt, ist Fastifys
//   Anfrageprotokoll: Es traegt `url` und `remoteAddress`, und die URL der
//   Bahnhofssuche IST die Koordinate. Genau dieser Satz auf dieser Seite
//   waere damit unwahr geworden.
export function Datenschutz({ onZurueck }: { onZurueck?: () => void }) {
  return (
    <main className="app">
      <header className="kopf">
        <h1>Datenschutz</h1>
      </header>
      <hr className="trennlinie" />

      <div className="rechtstext">
        <h2>Kurzfassung</h2>
        <p>
          Diese App setzt keine Cookies und bindet keine Werbedienste ein. Zur
          Reichweitenmessung zählen wir Seitenaufrufe – ohne Cookies, ohne
          Kennung und ohne Profil. Es gibt kein Nutzerkonto. Auf deinem Gerät bleibt
          allein deine eigene Eingabe – Bahnhof oder Haltestelle, Gleise, Zug – und nur so
          lange, wie dieser Browser-Tab offen ist (in der App: bis iOS die App
          beendet). Dein Standort wird nur mit deiner Erlaubnis verwendet,
          bereits auf deinem Gerät auf etwa 110 Meter gerundet und nirgends
          gespeichert. Erlaubst du der App Mitteilungen, meldet sie deine
          laufende Reise bei unserem Server an und lässt die Mitteilungen über
          Google Firebase zustellen (siehe „Die App für iPhone und iPad“).
          Schreibst du uns über „Etwas melden“, kommt deine
          Nachricht – und deine E-Mail-Adresse, wenn du sie angibst – per
          E-Mail bei uns an.
        </p>

        <h2>Verantwortlicher</h2>
        <p>
          {BETREIBER.name}
          <br />
          {BETREIBER.strasse}
          <br />
          {BETREIBER.ort}
          <br />
          E-Mail: {BETREIBER.email}
        </p>

        <h2>Standortdaten</h2>
        <p>
          <strong>Zweck:</strong> den Umstiegsbahnhof vorzuschlagen, deine
          Position auf der Karte zu zeigen und zu erkennen, wann du am Zielgleis
          angekommen bist.
        </p>
        <p>
          <strong>Rechtsgrundlage:</strong> deine Einwilligung nach Art. 6 Abs. 1
          lit. a DSGVO. Du erteilst sie über die Abfrage deines Browsers und
          kannst sie dort jederzeit widerrufen. Ohne Einwilligung funktioniert
          die App weiter – du suchst den Bahnhof dann von Hand.
        </p>
        <p>
          <strong>Was das Gerät verlässt:</strong> Zur Bahnhofserkennung werden
          Breiten- und Längengrad <em>gerundet auf drei Nachkommastellen</em> an
          unseren Server gesendet – das entspricht einem Raster von rund 110
          Metern und reicht, um einen Bahnhof zuzuordnen, nicht aber, um einen
          Weg nachzuvollziehen. Die Rundung geschieht im Browser, bevor gesendet
          wird. Für die Suche nach Haltestellen reicht unser Server die
          gerundete Koordinate weiter (siehe „Haltestellensuche nach Standort“). Die genaue Position bleibt ausschließlich auf deinem Gerät und
          wird dort nur zur Anzeige des Punktes auf der Karte und zur
          Ankunftserkennung verwendet.
        </p>
        <p>
          <strong>Speicherung:</strong> keine. Der Server verarbeitet die
          gerundete Koordinate im Arbeitsspeicher, um die Bahnhofs- und
          Haltestellensuche auszuführen, und verwirft sie danach. Ein Zugriffsprotokoll mit
          Koordinaten wird nicht geführt.
        </p>

        <h2>Server-Protokolle</h2>
        <p>
          Die Anwendung führt <strong>kein Zugriffsprotokoll</strong>. Es wird
          nicht festgehalten, wer wann welche Seite oder welchen Bahnhof
          aufgerufen hat.
        </p>
        <p>
          Geschrieben werden ausschließlich Einträge{' '}
          <strong>ohne Personenbezug</strong>: Ausfälle der Datenquellen – damit
          sie nicht lautlos geschehen – und Sicherheitsereignisse, etwa dass
          eine Anfragegrenze gegriffen hat und auf welcher Route. Wer sie
          ausgelöst hat, steht nicht darin, und die aufgerufene Adresse
          ebenfalls nicht.
        </p>
        <p>
          <strong>Missbrauchsabwehr:</strong> Der Server begrenzt, wie viele
          Anfragen ein einzelner Aufrufer stellen darf – sonst könnte jeder die
          kostenpflichtigen Datenquellen dahinter leerlaufen lassen. Dafür wird
          deine IP-Adresse flüchtig im Arbeitsspeicher mitgezählt und nach
          kurzer Zeit verworfen. Sie wird <strong>nicht gespeichert</strong> und
          nicht protokolliert; ein Neustart des Servers löscht die Zähler
          vollständig. Rechtsgrundlage ist das berechtigte Interesse am sicheren
          Betrieb (Art. 6 Abs. 1 lit. f DSGVO, Erwägungsgrund 49). Du kannst
          dem nach Art. 21 DSGVO widersprechen – ohne diese Begrenzung ließe
          sich der Dienst allerdings nicht offen betreiben.
        </p>
        <p>
          Die eingesetzten Hosting-Anbieter erfassen technisch bedingt
          Verbindungsdaten einschließlich IP-Adresse, um den Betrieb
          sicherzustellen und Angriffe abzuwehren (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
        <ul>
          <li>
            <strong>Vercel Inc.</strong> liefert die Webseite aus und stellt die
            Reichweitenmessung bereit (siehe unten).
          </li>
          <li>
            <strong>Fly.io Inc.</strong> betreibt den Server, der die Wege
            berechnet und Meldungen weiterreicht.
          </li>
        </ul>
        <p>
          Beide Anbieter sitzen in den USA. Die Übermittlung stützt sich auf die
          Standardvertragsklauseln der EU-Kommission.
        </p>

        <h2>Etwas melden</h2>
        <p>
          Über „Etwas melden“ kannst du uns einen falschen Weg, einen fehlenden
          Bahnhof oder ein fehlendes Gleis melden oder uns einfach etwas
          schreiben – auf der Webseite und in der App.
        </p>
        <p>
          Übertragen wird nur, was du selbst eingibst: deine Nachricht und, wenn
          du möchtest, deine E-Mail-Adresse. Webseite und App schicken nichts
          weiter mit – keinen Bahnhof, keine Gleise, keinen Standort.
        </p>
        <p>
          Unser Server reicht die Nachricht als E-Mail an unser Postfach weiter
          und <strong>speichert sie nicht</strong>; auch in ein Protokoll
          gelangt sie nicht. Für Versand und Postfach nutzen wir{' '}
          <strong>WEB.DE</strong> der 1&amp;1 Mail &amp; Media GmbH mit Sitz in
          Deutschland.
        </p>
        <p>
          Die E-Mail-Adresse ist freiwillig. Wir verwenden sie nur, um dir auf
          deine Meldung zu antworten.
        </p>
        <p>
          Rechtsgrundlage ist unser berechtigtes Interesse, Fehler in der App zu
          beheben und deine Meldung zu bearbeiten (Art. 6 Abs. 1 lit. f DSGVO).
          Die Meldung bleibt in unserem Postfach, bis sie erledigt ist,{' '}
          <strong>höchstens 12 Monate</strong>; danach löschen wir sie. Möchtest
          du sie früher gelöscht haben, schreib uns an {BETREIBER.email}.
        </p>

        <h2>Kartendaten</h2>
        <p>
          Die Karte wird erst geladen, wenn du sie aufklappst. Kartenbild,
          Schriften und Symbole stammen direkt vom freien Kartendienst{' '}
          <strong>OpenFreeMap</strong> (<code>tiles.openfreemap.org</code>);
          die Karteninhalte selbst kommen aus OpenStreetMap. Dabei erfährt
          OpenFreeMap deine IP-Adresse und den betrachteten Kartenausschnitt.
          Solange du die Karte nicht öffnest, findet keine Verbindung dorthin
          statt.
        </p>

        <h2>Schriftarten</h2>
        <p>
          Die Schrift „Archivo" wird von unserem eigenen Server ausgeliefert.
          Es besteht keine Verbindung zu Google Fonts oder einem anderen
          Schriftendienst – beim Laden der Schrift werden keinerlei Daten an
          Dritte übertragen.
        </p>

        <h2>Fahrplan- und Stationsdaten</h2>
        <p>
          Abfragen an die Schnittstellen der Deutschen Bahn stellt
          ausschließlich unser Server, nie dein Browser. Übermittelt werden dabei
          nur Bahnhofsnummer und Zugdaten – keine personenbezogenen Angaben und
          keine Kennung, die auf dich zurückführt.
        </p>

        <h2>Haltestellensuche nach Standort</h2>
        <p>
          Neben den Bahnhöfen sucht Umstieg. auch Haltestellen. Dazu leitet
          unser Server die bereits im Browser auf drei Nachkommastellen (rund
          110 Meter) gerundete Koordinate an Transitous weiter
          (<code>api.transitous.org</code>), einen gemeinschaftlich betriebenen,
          offenen Auskunftsdienst. Transitous erhält die Anfrage unseres
          Servers – nicht deine IP-Adresse und keine Kennung, die auf dich
          zurückführt.
        </p>
        <p>
          Denselben Weg über unseren Server nehmen ein Suchtext, wenn du einen
          Ort von Hand suchst, die Kennungen der gewählten Haltestellen für ihre
          Abfahrtstafel und die Steigkoordinaten für den Fußweg zwischen zwei
          Steigen. Auch hier fragt nie dein Browser selbst bei Transitous an.
        </p>
        <p>
          <strong>Speicherung:</strong> Die Koordinate deines Standorts
          speichert der Server nicht, auch nicht vorübergehend. Suchtexte,
          Tafeln und Fußwege hält er kurz im Arbeitsspeicher vor – die Suche
          und den Fußweg bis zu 24 Stunden, die Tafel 30 Sekunden –, damit nicht
          jede gleiche Anfrage erneut an Transitous geht. Diese Einträge
          tragen keinen Bezug zu dir. Gezählt wird nur, wie viele Anfragen je
          Stunde an Transitous gingen, ohne ihren Inhalt.
        </p>

        <h2>Reichweitenmessung</h2>
        <p>
          Wir zählen, welche Seiten wie oft aufgerufen werden – mit{' '}
          <strong>Vercel Web Analytics</strong> (Vercel Inc.). Ohne diese Zahlen
          wüssten wir nicht, ob die App überhaupt jemand benutzt.
        </p>
        <p>
          <strong>Ohne Cookies und ohne Speicher auf deinem Gerät.</strong> Es
          wird nichts gesetzt und nichts ausgelesen; deshalb greift § 25 TTDSG
          nicht und es gibt kein Zustimmungsbanner. Es wird keine Kennung
          vergeben, die dich über mehrere Aufrufe oder über verschiedene
          Webseiten hinweg wiedererkennt.
        </p>
        <p>
          <strong>Was übermittelt wird:</strong> die aufgerufene Adresse – die
          Adresse der App nennt nur den Bildschirm (etwa <code>/weg</code>),
          nie deinen Bahnhof oder dein Gleis; auf unseren öffentlichen
          Bahnhofsseiten ist es die gelesene Seite (etwa{' '}
          <code>/bahnhof/hannover-hbf</code>) –, der
          Verweis, aus dem du kamst, sowie Land, Betriebssystem und Browser in
          grober Form. Die <strong>Abfragezeichenkette der Adresse wird vorher
          abgeschnitten</strong> – sie könnte künftig Angaben tragen, die die
          Messung nichts angehen. Deine IP-Adresse wird zur Bestimmung des
          Landes verarbeitet und nicht gespeichert.
        </p>
        <p>
          <strong>Vier Ereignisse je Umstieg:</strong> Damit wir sehen, an
          welcher Stelle Menschen aufgeben, zählen wir zusätzlich, wenn eine
          Eingabe abgeschlossen ist, die Navigation gestartet wurde, der
          erste Schritt erreicht ist und das Ziel erreicht ist – jedes
          höchstens einmal je Umstieg. Übermittelt wird dabei nur der Name des
          Ereignisses: kein Bahnhof, kein Gleis, keine Uhrzeit und kein
          Standort.
        </p>
        <p>
          <strong>Rechtsgrundlage:</strong> unser berechtigtes Interesse an
          einer Nutzungsstatistik nach Art. 6 Abs. 1 lit. f DSGVO. Du kannst
          dieser Verarbeitung nach Art. 21 DSGVO widersprechen; ein Browser mit
          aktiviertem Tracking-Schutz oder ein Inhaltsblocker verhindert die
          Zählung bereits technisch.
        </p>
        <p>
          Es findet <strong>kein Profiling</strong> und keine automatisierte
          Entscheidungsfindung statt.
        </p>

        <h2>Deine Eingabe im Browser</h2>
        <p>
          Damit du Bahnhof, Gleise und Zugauswahl nicht erneut eingeben musst,
          wenn du zwischen den Ansichten wechselst oder die Seite neu lädt,
          bleibt deine Eingabe im <code>sessionStorage</code> deines Browsers.
          Ebenso die berechnete Route und die Meldungen dieser Reise – damit ein
          Neuladen, etwa im Bahnhof ohne Netz, den Weg nicht verliert.
          Das ist der Speicher eines einzelnen Tabs: Er wird geleert, sobald du
          den Tab schließt – und außerdem, sobald du „Angekommen“ bestätigst
          oder einen neuen Umstieg eingibst.
        </p>
        <p>
          Diese Daten verlassen dein Gerät nicht; sie werden zu keinem Zeitpunkt
          an uns übertragen. Es handelt sich um eine Speicherung, die für den
          von dir ausdrücklich gewünschten Dienst erforderlich ist
          (§ 25 Abs. 2 Nr. 2 TTDSG) – eine Einwilligung ist dafür nicht nötig,
          und ein Zustimmungsbanner gibt es deshalb bewusst nicht.
        </p>

        <h2>Deine Wahl der Darstellung</h2>
        <p>
          Wählst du unter „Einstellungen“ ausdrücklich <em>Hell</em> oder{' '}
          <em>Dunkel</em>, merkt sich dein Browser diese eine Angabe im{' '}
          <code>localStorage</code>, damit die App beim nächsten Öffnen gleich
          so aussieht. Gespeichert wird nur das Wort „hell“ oder „dunkel“ –
          nichts über dich und nichts über deine Reise. Stellst du wieder auf{' '}
          <em>System</em>, wird der Eintrag gelöscht. Solange du nichts wählst,
          legt die App dort nichts ab.
        </p>
        <p>
          Auch diese Angabe verlässt dein Gerät nicht und ist für die von dir
          gewünschte Einstellung erforderlich (§ 25 Abs. 2 Nr. 2 TTDSG).
        </p>

        <h2>Der Hinweis auf die App</h2>
        <p>
          Auf iPhone und iPad zeigt die Webseite in anderen Browsern als
          Safari in der Eingabe unter dem „i“ und auf den Bahnhofsseiten über
          der Überschrift eine leuchtende Glühbirne mit dem Hinweis auf unsere
          App, nach einer berechneten Reise – auch in Safari – außerdem einen
          kurzen Hinweis in der Übersicht. Ob du ein
          iPhone oder iPad benutzt, liest die Webseite nur in deinem Browser
          aus der Kennung, die jeder Browser mitschickt; sie speichert und
          sendet das nicht. Schließt du einen Hinweis, legt dein Browser im{' '}
          <code>sessionStorage</code> das Wort „geschlossen“ ab, damit er in
          dieser Sitzung nicht wiederkommt. Mit dem Ende der Sitzung, also
          wenn du den Tab schließt, löscht dein Browser den Eintrag. Vorher
          legt die Webseite dort nichts ab. Einen früheren Eintrag „gesehen“
          im <code>localStorage</code> löscht die Webseite. Auch diese Angaben
          verlassen dein Gerät nicht und sagen nichts über dich oder deine
          Reise (§ 25 Abs. 2 Nr. 2 TTDSG).
        </p>
        <p>
          In Safari blendet iOS außerdem Apples eigenes Banner für die App
          ein. Das steuert iOS, nicht die Webseite; ob du es geschlossen hast,
          merkt sich dein Gerät. Der Link zum App Store führt zu Apple – was
          Apple dort verarbeitet, regelt Apples Datenschutzrichtlinie.
        </p>

        <h2>Die App für iPhone und iPad</h2>
        <p>
          Umstieg. gibt es auch als App im App Store von Apple. Sie enthält
          dieselbe Anwendung wie diese Webseite; was oben steht, gilt für sie
          ebenso. Die Unterschiede:
        </p>
        <p>
          <strong>App Store:</strong> Laden und Aktualisieren der App wickelt
          Apple ab; dafür gilt die Datenschutzrichtlinie von Apple. Von Apple
          erhalten wir nur zusammengefasste Zahlen, etwa wie oft die App
          geladen wurde – und Absturzberichte nur, wenn du in iOS zugestimmt
          hast, Analysedaten mit App-Entwicklern zu teilen. Wer du bist,
          erfahren wir dabei nicht.
        </p>
        <p>
          <strong>Standort:</strong> Die App fragt nicht beim Start. Erst wenn
          du unter dem Hinweis zum Standort auf „Weiter“ tippst, zeigt iOS die Abfrage – und nur
          für die Zeit, in der du die App verwendest. Verarbeitet wird die
          Position wie unter „Standortdaten“ beschrieben. Widerrufen kannst du
          die Erlaubnis jederzeit in den Einstellungen von iOS unter
          „Umstieg.“ → „Standort“.
        </p>
        <p>
          <strong>Mitteilungen:</strong> Läuft eine Reise, fragt iOS einmal, ob
          die App Mitteilungen senden darf – etwa wenn dein Anschluss das Gleis
          wechselt, die Zeit knapp wird oder fünf Minuten vor deiner Ankunft.
          Damit sie auch bei gesperrtem Handy ankommen, meldet die App die
          laufende Reise bei unserem Server an: eine Gerätekennung für
          Mitteilungen (das „Token“) und die Reise selbst – Bahnhof oder
          Haltestellen, Züge, Gleise, Zeiten und die Gehzeit deines Wegs. Der
          Server beobachtet damit die Abfahrtstafel und schickt eine
          Mitteilung, wenn sich etwas ändert. Er hält diese Angaben nur im
          Arbeitsspeicher, bis kurz nach der Abfahrt deines Anschlusses und
          höchstens 8 Stunden; mit „Angekommen“ meldet die App die Reise ab,
          und sie sind sofort weg. Auf Platte und ins Protokoll kommt davon
          nichts – dort stehen nur Summen je Stunde ohne Kennung.
        </p>
        <p>
          Verschickt werden die Mitteilungen über <strong>Firebase Cloud
          Messaging</strong> von Google, das sie über den Mitteilungsdienst von
          Apple an dein Gerät zustellt. Google erhält dafür als unser
          Auftragsverarbeiter die Gerätekennung und den Text jeder Mitteilung
          (Zug, Gleis, Uhrzeit, Bahnhof); das Firebase-Modul in der App bildet
          dazu eine Installationskennung und übermittelt technische Angaben wie
          Gerätetyp, iOS- und App-Version. Google verarbeitet die Daten auch in
          den USA; abgesichert ist das durch das EU-US Data Privacy Framework.
          Google Analytics, Crashlytics oder andere Firebase-Dienste nutzt die
          App nicht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO – die
          Mitteilungen sind eine Funktion, die du mit der Erlaubnis in iOS
          einschaltest.
        </p>
        <p>
          Ohne diese Erlaubnis entsteht keine Gerätekennung, und nichts wird
          angemeldet. Kommt die Anmeldung nicht zustande, entstehen die
          Mitteilungen wie bisher auf deinem Gerät aus den Daten, die die App
          ohnehin hat – dann nur, solange iOS die App laufen lässt, und die
          geplante Erinnerung vor der Ankunft. Widerruf in den Einstellungen
          von iOS unter „Umstieg.“ → „Mitteilungen“.
        </p>
        <p>
          <strong>Verbindung teilen:</strong> Teilst du eine Verbindung aus
          einer anderen App mit „Umstieg.“, legt die Teilen-Funktion ihren Text
          in einem Speicher ab, den nur Umstieg. auf deinem Gerät lesen kann.
          Beim nächsten Öffnen liest die App ihn, löscht ihn dabei und zeigt
          ihn unter „Reise importieren“; ist er älter als einen Tag, verwirft
          sie ihn ungelesen. Der Text verlässt dein Gerät nicht.
        </p>
        <p>
          <strong>Speicher auf dem Gerät:</strong> Die Eingabe liegt wie oben
          beschrieben im <code>sessionStorage</code> – in der App bleibt sie,
          bis du „Angekommen“ bestätigst, einen neuen Umstieg eingibst oder iOS
          die App beendet. Die Reise selbst – Bahnhof oder Haltestellen, Züge,
          Gleise, berechneter Weg und Meldungen – speichert die App im{' '}
          <code>localStorage</code>, damit sie da ist, auch wenn iOS die App
          zwischendurch beendet, etwa wenn du später eine Mitteilung antippst.
          Gelöscht wird sie, sobald du „Angekommen“ bestätigst; ein neuer
          Umstieg ersetzt sie, und nach 6 Stunden ohne Änderung verwirft die App
          sie beim nächsten Öffnen. Auch sie verlässt dein Gerät dafür nicht.
          Wählst du im Menü unter „Einstellungen“ ein Gehtempo, merkt sich die
          App auch dieses eine Wort.
        </p>
        <p>
          <strong>Nutzungszählung nur mit Einwilligung:</strong> Die oben
          beschriebene Messung mit Vercel Web Analytics gilt nur für die
          Webseite. Die App fragt beim ersten Start, ob sie anonym zählen darf,
          welche Schritte genutzt werden – „Ja“ und „Nein“ sind gleichwertig,
          nichts ist vorgewählt. Ohne Antwort und mit „Nein“ wird nichts
          gesendet.
        </p>
        <p>
          Mit „Ja“ sendet die App bei jedem Start, bei jedem Bildschirmwechsel
          und bei den vier Ereignissen je Umstieg (siehe oben) allein den{' '}
          <strong>Namen des Ereignisses</strong> – etwa{' '}
          <code>bildschirm-weg</code> – an unseren Server: kein Bahnhof, kein
          Gleis, keine Uhrzeit, kein Standort und keine Kennung. Der Server
          zählt nur mit und schreibt je Stunde eine Summe je Name in sein
          Protokoll; die einzelne Anfrage und deine IP-Adresse werden dabei
          nicht gespeichert (zur IP-Adresse siehe „Missbrauchsabwehr“).
          Während der Einführungstour wird nie gezählt.
        </p>
        <p>
          <strong>Rechtsgrundlage</strong> ist deine Einwilligung nach Art. 6
          Abs. 1 lit. a DSGVO. Widerrufen kannst du sie jederzeit unter
          „Einstellungen“ → „Anonyme Nutzungszählung“ → „Aus“; danach wird
          nichts mehr gesendet. Deine Antwort merkt sich die App im{' '}
          <code>localStorage</code> als Wort „ja“ oder „nein“ – dort liegen
          in der App sonst nur die Darstellung, dein Gehtempo und die laufende
          Reise (siehe „Speicher auf dem Gerät“).
        </p>
        <p>
          <strong>Links zu anderen Seiten</strong> (etwa zu den Datenquellen
          oder zum Quellcode) öffnen in einer Safari-Ansicht über der App. Dort
          gelten die Regeln der jeweiligen Seite.
        </p>

        <h2>Deine Rechte</h2>
        <p>
          Dir stehen die Rechte auf Auskunft (Art. 15), Berichtigung (Art. 16),
          Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18),
          Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21) zu.
          Personenbezogene Daten bewahren wir nur auf, wenn du uns über „Etwas
          melden“ schreibst: deine Nachricht und, falls angegeben, deine
          E-Mail-Adresse in unserem Postfach. Darauf beziehen sich diese Rechte;
          schreib uns dazu an {BETREIBER.email}. Darüber hinaus können wir dich
          in unseren Beständen nicht identifizieren – es gibt schlicht nichts,
          worüber Auskunft zu erteilen wäre. Unabhängig davon kannst du dich bei
          einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO).
        </p>
      </div>

      {/* Vorgerendert (ohne Rueckruf) ein Link - ohne JavaScript taete ein Knopf nichts. */}
      {onZurueck ? (
        <button type="button" className="knopf-sekundaer" onClick={onZurueck}>
          Zurück
        </button>
      ) : (
        <a className="knopf-sekundaer" href="/">
          Zur Startseite
        </a>
      )}
    </main>
  )
}
