import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Datenschutz } from './Datenschutz'

/**
 * Diese Seite ist die einzige Stelle im Projekt, an der wir etwas zusichern
 * statt etwas zu tun. Zusicherungen veralten leise: Am 02.09.2026 wurde die
 * Protokollierung im Backend eingeschaltet, und damit war „Die Anwendung
 * schreibt keine Protokolle" zwei Tage lang unwahr, ohne dass etwas rot wurde.
 *
 * Am selben Tag kam der Sitzungsspeicher für die Eingabe dazu. Vorher stand
 * hier „weder localStorage noch sessionStorage" – dieser Test hält fest, dass
 * die Seite den neuen Zustand benennt und die alte Zusage nicht wieder
 * auftaucht.
 */
function zeige() {
  render(<Datenschutz onZurueck={() => {}} />)
  return document.body.textContent ?? ''
}

describe('Datenschutz ohne Rueckruf (vorgerendert)', () => {
  it('fuehrt per Link zur Startseite statt per Knopf', () => {
    const { container } = render(<Datenschutz />)
    expect(container.querySelector('a[href="/"]')?.textContent).toBe('Zur Startseite')
    expect(container.querySelector('button')).toBeNull()
  })
})

describe('Datenschutzerklaerung sagt, was die App wirklich tut', () => {
  it('benennt den Sitzungsspeicher fuer die Eingabe', () => {
    const text = zeige()
    expect(text).toContain('sessionStorage')
    expect(text).toMatch(/Tab schließt/)
  })

  /** Seit dem 11.10.2026 liegt dort auch die Reise (sitzung/reisespeicher.ts). */
  it('nennt Route und Meldungen der Reise im Sitzungsspeicher', () => {
    expect(zeige()).toMatch(/berechnete Route und die Meldungen dieser Reise/)
  })

  /** Seit dem 11.10.2026 traegt jeder Bildschirm eine eigene Adresse. */
  it('sagt, dass die gemessene Adresse nur den Bildschirm nennt', () => {
    expect(zeige()).toMatch(/nennt nur den Bildschirm/)
  })

  it('behauptet nicht mehr, gar nichts zu speichern', () => {
    // Die beiden Formulierungen, die durch den Sitzungsspeicher falsch
    // geworden sind. Sie duerfen nicht zurueckkehren.
    const text = zeige()
    expect(text).not.toContain('speichert nichts auf deinem Gerät')
    expect(text).not.toMatch(/weder\s+localStorage\s+noch\s+sessionStorage/)
  })

  // Bis zum 05.10.2026 stand hier die Zusage „localStorage wird nicht
  // verwendet". Mit der Darstellungswahl (Hell/Dunkel) ist sie nicht mehr
  // wahr - die Seite muss benennen, was dort liegt, und wann nicht.
  it('benennt die Darstellungswahl im localStorage - und nur sie', () => {
    const text = zeige()
    expect(text).toContain('localStorage')
    expect(text).toMatch(/Hell\s+oder\s+Dunkel/)
    expect(text).toMatch(/wieder auf\s+System, wird der Eintrag gelöscht/)
    expect(text).toMatch(/Solange du nichts wählst/)
  })

  // Seit 14.12.2026 (Spec 2026-12-14): nur iPhone/iPad, das Schließen gilt
  // für die Sitzung (sessionStorage), der alte localStorage-Eintrag wird gelöscht.
  it('benennt den Hinweis auf die App im sessionStorage', () => {
    const text = zeige()
    expect(text).toMatch(/Der Hinweis auf die App/)
    expect(text).toMatch(/Auf iPhone und iPad zeigt die Webseite/)
    expect(text).toMatch(/sessionStorage\s*das Wort „geschlossen“/)
    expect(text).toMatch(/Mit dem Ende der Sitzung/)
    expect(text).toMatch(/Vorher legt die Webseite dort nichts ab/)
    expect(text).toMatch(/Einen früheren Eintrag „gesehen“ im\s*localStorage\s*löscht die Webseite/)
    expect(text).toMatch(/Apples eigenes Banner/)
  })

  it('behauptet nicht mehr, localStorage gar nicht zu verwenden', () => {
    expect(zeige()).not.toMatch(/localStorage\s+wird\s+nach\s+wie\s+vor\s+nicht\s+verwendet/)
  })

  // Am 03.09.2026 kam Vercel Web Analytics dazu. Damit wurden drei Saetze
  // dieser Seite auf einen Schlag unwahr - zum dritten Mal in vier Tagen
  // waere sonst eine Zusage nebenbei verlorengegangen.
  it('benennt die Reichweitenmessung', () => {
    const text = zeige()
    expect(text).toMatch(/Vercel Web Analytics/)
    expect(text).toMatch(/Reichweitenmessung/)
  })

  // Seit dem 21.10.2026 (Konzept Nutzergewinnung AP 4): vier Ereignisse je
  // Umstieg. Die Zusage: nur der Name, keine Reisedaten - analytik/
  // messpunkte.test.ts haelt den Code darauf fest.
  it('benennt die vier Ereignisse und dass nur ihr Name uebermittelt wird', () => {
    const text = zeige()
    expect(text).toMatch(/Eingabe abgeschlossen/)
    expect(text).toMatch(/Navigation gestartet/)
    expect(text).toMatch(/erste Schritt erreicht/)
    expect(text).toMatch(/Ziel erreicht/)
    expect(text).toMatch(/nur der Name des Ereignisses/)
    expect(text).toMatch(/kein Bahnhof, kein Gleis, keine Uhrzeit und kein Standort/)
  })

  // Seit dem 21.10.2026 gibt es oeffentliche Bahnhofsseiten. Ihre Adresse
  // nennt den Bahnhof der gelesenen Seite - das ist keine Reise, muss aber
  // dastehen, sonst waere „nie einen Bahnhof" unwahr.
  it('sagt, dass die Adresse auf den Bahnhofsseiten die gelesene Seite nennt', () => {
    const text = zeige()
    expect(text).toMatch(/Bahnhofsseiten/)
    expect(text).toContain('/bahnhof/hannover-hbf')
    expect(text).not.toMatch(/nie einen Bahnhof oder ein Gleis/)
  })

  it('behauptet nicht mehr, ohne Analyse und ohne Reichweitenmessung zu arbeiten', () => {
    const text = zeige()
    expect(text).not.toMatch(/bindet keine Analyse-\s*oder\s*Werbedienste ein/)
    expect(text).not.toMatch(/Es gibt keine Reichweitenmessung/)
  })

  // Die Zusage, die BLEIBT - und die einzige, die die Messung ueberhaupt
  // vertretbar macht: keine Cookies, kein Speicher auf dem Geraet, deshalb
  // kein Zustimmungsbanner.
  it('haelt fest, dass die Messung ohne Cookies auskommt', () => {
    expect(zeige()).toMatch(/ohne Cookies/)
  })

  it('nennt das Widerspruchsrecht bei berechtigtem Interesse', () => {
    const text = zeige()
    expect(text).toMatch(/Art\. 6 Abs\. 1 lit\. f/)
    expect(text).toMatch(/Art\. 21/)
  })

  /**
   * Am 03.09.2026 kamen Ratenbegrenzung und Sicherheitsprotokoll dazu (P1 und
   * P18 der Haertungsrunde). Damit wurde „Die Anwendung selbst schreibt keine
   * Protokolle" unwahr - es waere das vierte Mal in fuenf Tagen gewesen, dass
   * eine Zusage nebenbei verlorengeht.
   *
   * Der Gegenwert: Das Backend haelt die neue Fassung nachweislich ein, siehe
   * backend/test/datenschutz.test.ts („meldet eine gegriffene Grenze - ohne
   * Adresse, ohne URL, ohne Koordinate").
   */
  it('behauptet nicht mehr, gar keine Protokolle zu schreiben', () => {
    expect(zeige()).not.toMatch(/schreibt keine Protokolle/)
  })

  it('haelt fest, dass die Eintraege ohne Personenbezug sind', () => {
    expect(zeige()).toMatch(/ohne Personenbezug/)
  })

  it('benennt die Missbrauchsabwehr und was dabei mit der Adresse geschieht', () => {
    const text = zeige()
    expect(text).toMatch(/Missbrauch/)
    expect(text).toMatch(/nicht gespeichert/)
  })

  // Diese Zusage BLEIBT wahr und ist die wichtigste der Seite: Die URL der
  // Bahnhofssuche traegt die Koordinate.
  it('haelt an der Zusage zum Koordinaten-Zugriffsprotokoll fest', () => {
    expect(zeige()).toMatch(/Zugriffsprotokoll mit Koordinaten wird nicht/)
  })

  it('nennt die Rechtsgrundlage der Speicherung', () => {
    // Ohne sie steht dort eine Tatsache ohne Begruendung, und beim naechsten
    // Mal fragt jemand wieder nach einem Zustimmungsbanner.
    expect(zeige()).toContain('TTDSG')
  })

  /** Umstieg 2.0: Haltestellensuche und Fusswege laufen ueber Transitous. */
  it('sagt, dass die gerundete Koordinate ueber unseren Server an Transitous geht', () => {
    const text = zeige()
    expect(text).toContain('Haltestellensuche nach Standort')
    expect(text).toMatch(/drei Nachkommastellen[^.]*an Transitous/)
    expect(text).toContain('api.transitous.org')
    expect(text).toMatch(/nicht deine IP-Adresse/)
  })

  it('nennt Tafel und Fussweg der Haltestellen ebenso', () => {
    expect(zeige()).toMatch(/Steigkoordinaten/)
  })
})

/**
 * Die App (Plan App Store, Pakete 5, 6 und 10). Eine Seite fuer Web und App -
 * sie muss sagen, was in der App anders ist, und darf nichts zusagen, was die
 * App nicht haelt.
 */
describe('Datenschutz: die App', () => {
  it('hat einen eigenen Abschnitt', () => {
    expect(zeige()).toContain('Die App für iPhone und iPad')
  })

  it('sagt, dass der Standort erst nach dem Tipp auf „Weiter“ abgefragt wird', () => {
    expect(zeige()).toContain('Erst wenn du unter dem Hinweis zum Standort auf „Weiter“ tippst')
  })

  // Seit den Server-Mitteilungen (Konzept Mitteilungen 7, 26.11.2026) gibt
  // es einen Push-Dienst - die alte Zusage darf nicht stehen bleiben.
  it('nennt Firebase, Google und die Speicherdauer bei den Mitteilungen', () => {
    const text = zeige()
    expect(text).toContain('Firebase')
    expect(text).toContain('Google')
    expect(text).toContain('8 Stunden')
    expect(text).toContain('Art. 6 Abs. 1 lit. b DSGVO')
    expect(text).toContain('Data Privacy Framework')
    expect(text).not.toContain('keinen Push-Dienst')
  })

  it('sagt, dass ohne Erlaubnis keine Geraetekennung entsteht und lokale Mitteilungen bleiben', () => {
    const text = zeige()
    expect(text).toContain('Ohne diese Erlaubnis entsteht keine Gerätekennung')
    expect(text).toContain('auf deinem Gerät')
  })

  it('sagt, dass die App nur mit Einwilligung zaehlt - und was dabei hinausgeht', () => {
    const text = zeige()
    expect(text).toContain('Nutzungszählung nur mit Einwilligung')
    expect(text).toContain('Ohne Antwort und mit „Nein“ wird nichts gesendet')
    expect(text).toContain('Namen des Ereignisses')
    expect(text).toContain('Art. 6 Abs. 1 lit. a DSGVO')
    expect(text).toContain('„Anonyme Nutzungszählung“ → „Aus“')
  })

  it('nennt den zweiten Eintrag im localStorage der App', () => {
    expect(zeige()).toMatch(/localStorage\s*als Wort „ja“ oder „nein“/)
  })

  // Laut den Privacy-Manifesten von FirebaseMessaging/-Installations meldet
  // das SDK Diagnosedaten (Firebase-„User-Agent“: Geraet, OS, App) - 30.11.2026.
  it('nennt die technischen Angaben, die das Firebase-Modul uebermittelt', () => {
    expect(zeige()).toContain('übermittelt technische Angaben wie Gerätetyp, iOS- und App-Version')
  })

  // Seit 30.11.2026 liegt die Reise in der App im localStorage
  // (sitzung/reisespeicher.ts, reiseAblage) - bis „Angekommen“.
  it('sagt, dass die Reise in der App bis „Angekommen“ im localStorage bleibt', () => {
    const text = zeige()
    expect(text).toMatch(/Die Reise selbst[\s\S]*speichert die App im\s*localStorage/)
    expect(text).toContain('auch wenn iOS die App zwischendurch beendet')
    expect(text).toContain('sobald du „Angekommen“ bestätigst')
    expect(text).toContain('nach 6 Stunden ohne Änderung')
    expect(text).not.toMatch(/neben der Darstellung der einzige Eintrag/)
  })

  it('nennt den Widerruf in den Einstellungen von iOS', () => {
    const text = zeige()
    expect(text).toContain('„Umstieg.“ → „Standort“')
    expect(text).toContain('„Umstieg.“ → „Mitteilungen“')
  })

  it('sagt, was mit einer geteilten Verbindung geschieht - und dass sie das Geraet nicht verlaesst', () => {
    const text = zeige()
    expect(text).toContain('Verbindung teilen')
    expect(text).toContain('löscht ihn dabei')
    expect(text).toContain('Der Text verlässt dein Gerät nicht.')
  })
})

/**
 * „Etwas melden" (Spec 2026-11-10): Seit es den Meldedialog gibt, bewahren wir
 * etwas auf - Text und freiwillige Adresse im Postfach. Die Seite muss das
 * sagen, und die alte Zusage „wir speichern keine personenbezogenen Daten"
 * darf nicht zurueckkommen.
 */
describe('Datenschutz: „Etwas melden"', () => {
  it('hat einen Abschnitt „Etwas melden"', () => {
    render(<Datenschutz onZurueck={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Etwas melden' })).toBeDefined()
  })

  it('nennt WEB.DE, lit. f und hoechstens 12 Monate', () => {
    const text = zeige()
    expect(text).toContain('WEB.DE der 1&1 Mail & Media GmbH')
    expect(text).toContain('Art. 6 Abs. 1 lit. f DSGVO). Die Meldung bleibt in unserem Postfach')
    expect(text).toContain('höchstens 12 Monate')
  })

  it('sagt, dass der Server Meldungen nicht speichert', () => {
    expect(zeige()).toContain('Unser Server reicht die Nachricht als E-Mail an unser Postfach weiter und speichert sie nicht')
  })

  it('behauptet nicht mehr, keine personenbezogenen Daten zu speichern', () => {
    expect(zeige()).not.toContain('Da wir keine personenbezogenen Daten speichern')
  })

  it('nennt Fly.io auch fuer das Weiterreichen von Meldungen', () => {
    expect(zeige()).toContain('betreibt den Server, der die Wege berechnet und Meldungen weiterreicht')
  })

  it('nennt Meldungen in der Kurzfassung', () => {
    expect(zeige()).toContain('Schreibst du uns über „Etwas melden“, kommt deine Nachricht')
  })
})
