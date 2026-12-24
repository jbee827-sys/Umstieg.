import { describe, it, expect, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dashboard } from './Dashboard'
import type { EingabeWerte } from '../components/Eingabe'
import type { RouteErgebnis } from '../api/typen'

const werte: EingabeWerte = {
  eva: '8011160',
  bahnhofName: 'Berlin Hbf',
  gleisAn: '6',
  gleisAb: '14',
  wagenAn: '',
  wagenAb: '',
  profil: 'normal',
  variante: 'schnellste',
  abschnitt: 'mitte',
}
const route: RouteErgebnis = { stufe: 1, schritte: [], gehzeitSek: 300, hinweise: [] }

function zeige(ueber: Partial<Parameters<typeof Dashboard>[0]> = {}) {
  const props = {
    werte,
    route,
    restSek: undefined as number | undefined,
    abgefahren: false,
    varianten: { schnellste: 300, gewaehlt: 'schnellste' as const },
    standorte: { mitte: 300, gewaehlt: 'mitte' as const },
    hinweis: false,
    onVariante: vi.fn(),
    onStandort: vi.fn(),
    onNavigation: vi.fn(),
    onMeldungen: vi.fn(),
    ...ueber,
  }
  render(<Dashboard {...props} />)
  return props
}

describe('Dashboard', () => {
  it('zeigt die Gehzeit auch ohne Abfahrtszeit', () => {
    zeige()
    expect(screen.getByText("Gehzeit 5 min")).toBeDefined()
  })

  it('bietet Schnellste, Barrierefrei und Mit Stopp an - aber nicht Einfachste', () => {
    zeige({ varianten: { schnellste: 300, barrierefrei: 540, gewaehlt: 'schnellste' } })
    expect(screen.getByRole('button', { name: /Schnellste/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /Barrierefrei/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /Mit Stopp/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Einfachste/ })).toBeNull()
  })

  it('nennt WC und Kiosk in EINEM Knopf', () => {
    // Der Entwurf laesst den Nutzer nicht zwischen beiden waehlen - welches
    // Zwischenziel es wird, entscheidet die kuerzere Gehzeit.
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' } })
    const knopf = screen.getByRole('button', { name: /Mit Stopp/ })
    expect(knopf.textContent).toMatch(/WC/)
    expect(knopf.textContent).toMatch(/Kiosk/)
  })

  it('laesst den Stopp-Knopf ohne Minuten, wenn der Bahnhof keine kartiert hat', () => {
    // 'mit-stopp' antwortet 404, wenn weder WC noch Kiosk erreichbar ist -
    // dann steht am Knopf keine Zahl statt einer geratenen.
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' } })
    expect(screen.getByRole('button', { name: /Mit Stopp/ }).textContent).not.toMatch(/min/)
  })

  it('nennt die Minuten am Knopf, wenn sie bekannt sind', () => {
    zeige({ varianten: { schnellste: 300, barrierefrei: 540, gewaehlt: 'schnellste' } })
    expect(screen.getByRole('button', { name: /Barrierefrei.*9 min/ })).toBeDefined()
  })

  it('laesst die Minuten weg, wenn die Berechnung fehlschlug', () => {
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' } })
    const bf = screen.getByRole('button', { name: /Barrierefrei/ })
    expect(bf.textContent).not.toMatch(/min/)
  })

  it('zeigt die Abkuerzung zu den Meldungen nur bei Hinweis', () => {
    zeige({ hinweis: false })
    expect(screen.queryByRole('button', { name: /Meldung/ })).toBeNull()
  })

  it('meldet den Klick auf die Abkuerzung zu den Meldungen', async () => {
    const props = zeige({ hinweis: true })
    await userEvent.click(screen.getByRole('button', { name: /Meldung/ }))
    expect(props.onMeldungen).toHaveBeenCalled()
  })

  it('startet die Navigation auf Knopfdruck', async () => {
    const props = zeige()
    await userEvent.click(screen.getByRole('button', { name: /Navigation starten/ }))
    expect(props.onNavigation).toHaveBeenCalled()
  })

  it('nennt Ankunfts- und Zielgleis', () => {
    zeige()
    expect(screen.getByText(/Gl\. 6/)).toBeDefined()
    expect(screen.getByText(/Gl\. 14/)).toBeDefined()
  })
})

/**
 * Regression (Mobilabnahme 07.09.2026): Die Routenzeilen fuehlten sich tot an.
 *
 * Der Tipp feuerte - nur war JEDER Ausgang unsichtbar. `laden` und `fehler`
 * lagen in `App.tsx` und wurden ausschliesslich an `Eingabe` durchgereicht;
 * auf dem Dashboard zeichnete sie niemand. Wer auf "Barrierefrei" tippte,
 * bekam bei einem kalten Bahnhof sekundenlang nichts zu sehen - und bei
 * einem Bahnhof ohne nutzbaren Aufzug (HTTP 404, im Backend ein eigener
 * Text) fuer immer nichts.
 *
 * Das Dashboard muss beides selbst zeigen.
 */
describe('Dashboard: Rueckmeldung beim Variantenwechsel', () => {
  it('zeigt an der getippten Zeile, dass sie laedt', () => {
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' }, laedt: 'barrierefrei' })
    const bf = screen.getByRole('button', { name: /Barrierefrei/ })
    expect(bf.getAttribute('aria-busy')).toBe('true')
    expect(bf.textContent).toMatch(/lädt/i)
  })

  it('markiert nur die getippte Zeile als ladend', () => {
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' }, laedt: 'barrierefrei' })
    expect(
      screen.getByRole('button', { name: /Schnellste/ }).getAttribute('aria-busy'),
    ).not.toBe('true')
  })

  it('zeigt den Fehler, wenn die Variante nicht berechnet werden konnte', () => {
    zeige({
      varianten: { schnellste: 300, gewaehlt: 'schnellste' },
      variantenFehler: 'Kein WC und kein Kiosk auf dem Weg gefunden.',
    })
    expect(screen.getByText(/Kein WC und kein Kiosk/)).toBeDefined()
  })

  it('schweigt ohne Fehler', () => {
    zeige({ varianten: { schnellste: 300, gewaehlt: 'schnellste' } })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

/**
 * Standortwahl am Ankunftsgleis (Entwurf: Artboard „Kopfbahnhof").
 *
 * Sie ist keine Verzierung. An Leipzig Hbf, Gleis 6 nach 16, fuehrt „Anfang"
 * durch die Unterfuehrung (343 s) und „Ende" ueber den Bahnhofskopf (251 s) -
 * derselbe Umstieg, zwei Wege, 100 s Unterschied. Solange die Wagenreihung
 * tot ist, ist diese Wahl die einzige Eingabe, die den Weg kennt.
 */
describe('Dashboard: Standortwahl am Ankunftsgleis', () => {
  const LEIPZIG = { anfang: 343, mitte: 354, ende: 251, gewaehlt: 'mitte' as const }

  /** 25.10.2026: Gefragt wird nach der Stelle im Zug - das Gleis steht schon in der Karte darueber. */
  it('fragt, wo man sich im Zug befindet', () => {
    zeige({ standorte: LEIPZIG })
    expect(screen.getByText('Wo befindest du dich im Zug?')).toBeDefined()
  })

  it('bietet Anfang, Mitte und Ende an - in der Reihenfolge des Bahnsteigs', () => {
    zeige({ standorte: LEIPZIG })
    const gruppe = screen.getByRole('group', { name: /Wo befindest du dich im Zug/ })
    const namen = within(gruppe)
      .getAllByRole('button')
      .map((b) => b.textContent)
    expect(namen).toEqual(['Anfang6 min', 'Mitte6 min', 'Ende5 min'])
  })

  /**
   * ToDo 31 (15.09.2026): Der Anfang ist das Nord- bzw. Westende, und der
   * Knopf sagt es. „Anfang" allein hiess im Bahnhof nichts.
   */
  it('nennt die Enden nach der Himmelsrichtung des Ankunftsbahnsteigs', () => {
    const mitSchema = {
      ...route,
      schema: {
        ebenen: [
          {
            level: 0,
            art: 'gleise',
            bahnsteige: [
              {
                bahnsteigId: 'w1',
                gleise: ['6'],
                rolle: 'start',
                himmelsrichtung: { von: 'W', bis: 'O' },
              },
            ],
          },
        ],
        anlagen: [],
        pois: [],
        wechsel: [],
        vorbehalte: [],
      },
    } as unknown as RouteErgebnis
    zeige({ route: mitSchema, standorte: LEIPZIG })
    const gruppe = screen.getByRole('group', { name: /Wo befindest du dich im Zug/ })
    const namen = within(gruppe)
      .getAllByRole('button')
      .map((b) => b.textContent)
    expect(namen).toEqual(['Westende6 min', 'Mitte6 min', 'Ostende5 min'])
  })

  it('markiert die gewaehlte Stelle', () => {
    zeige({ standorte: LEIPZIG })
    expect(screen.getByRole('button', { name: /^Mitte/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /^Ende/ }).getAttribute('aria-pressed')).toBe('false')
  })

  /** Dieselbe Regel wie bei den Varianten: lieber keine Zahl als eine geratene. */
  it('laesst die Minuten weg, solange sie nicht gerechnet sind', () => {
    zeige({ standorte: { mitte: 354, gewaehlt: 'mitte' } })
    expect(screen.getByRole('button', { name: /^Anfang/ }).textContent).toBe('Anfang')
  })

  it('meldet den Tipp nach oben', async () => {
    const props = zeige({ standorte: LEIPZIG })
    await userEvent.click(screen.getByRole('button', { name: /^Anfang/ }))
    expect(props.onStandort).toHaveBeenCalledWith('anfang')
  })

  it('zeigt am getippten Knopf, dass er laedt', () => {
    zeige({ standorte: LEIPZIG, standortLaedt: 'anfang' })
    const knopf = screen.getByRole('button', { name: /^Anfang/ })
    expect(knopf.getAttribute('aria-busy')).toBe('true')
    expect(knopf.textContent).toMatch(/lädt/i)
  })

  /**
   * Ein laufender Wechsel sperrt BEIDE Reihen. Sonst stapeln sich auf dem
   * Handy Anfragen, von denen die zuletzt beantwortete gewinnt - und das muss
   * nicht die zuletzt getippte sein.
   */
  it('sperrt die Routenwahl, solange ein Standort geholt wird', () => {
    zeige({ standorte: LEIPZIG, standortLaedt: 'anfang' })
    expect(
      (screen.getByRole('button', { name: /Barrierefrei/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('sperrt die Standortwahl, solange eine Variante geholt wird', () => {
    zeige({ standorte: LEIPZIG, laedt: 'barrierefrei' })
    expect((screen.getByRole('button', { name: /^Ende/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  /**
   * `BRIEF.md`, Dashboard a): Die Standortwahl ist ein Bahnsteigstreifen, auf
   * dem man die Stelle antippt – räumliche Frage, räumliche Antwort. Die
   * Wahl zeigt EIN Standortpunkt, der an die neue Stelle wandert, statt dass
   * eine Fläche sich füllt wie bei der Routenwahl.
   */
  it('setzt EINEN Standortpunkt an die gewaehlte Stelle', () => {
    zeige({ standorte: { ...LEIPZIG, gewaehlt: 'ende' } })
    const punkte = document.querySelectorAll('.bahnsteigstreifen .standortpunkt')
    expect(punkte).toHaveLength(1)
    expect(punkte[0].getAttribute('data-stelle')).toBe('ende')
    // Nur Bild: Die Wahl sagt `aria-pressed` am Knopf.
    expect(punkte[0].getAttribute('aria-hidden')).toBe('true')
  })

  /**
   * Entwurf vom 25.10.2026: Ueber dem Streifen steht ein dreiteiliger Zug. Er
   * ist nur Bild - gewaehlt wird weiter am Streifen -, und er hebt den Zugteil
   * ueber der gewaehlten Stelle hervor.
   */
  it('zeigt einen dreiteiligen Zug, der nur Bild ist', () => {
    zeige({ standorte: LEIPZIG })
    const zug = document.querySelector('.zugbild')
    expect(zug).not.toBeNull()
    expect(zug!.getAttribute('aria-hidden')).toBe('true')
    const teile = Array.from(zug!.querySelectorAll('.zugbild-wagen')).map((w) =>
      w.getAttribute('data-stelle'),
    )
    expect(teile).toEqual(['anfang', 'mitte', 'ende'])
    // Keine zusaetzlichen Knoepfe: Die Gruppe hat weiter genau drei.
    const gruppe = screen.getByRole('group', { name: /Wo befindest du dich im Zug/ })
    expect(within(gruppe).getAllByRole('button')).toHaveLength(3)
  })

  it('hebt den Zugteil der gewaehlten Stelle hervor', () => {
    zeige({ standorte: { ...LEIPZIG, gewaehlt: 'ende' } })
    const gewaehlt = document.querySelectorAll('.zugbild-wagen.gewaehlt')
    expect(gewaehlt).toHaveLength(1)
    expect(gewaehlt[0].getAttribute('data-stelle')).toBe('ende')
  })

  /**
   * 25.10.2026: Kennt das Backend die Zugspitze (aus dem vorherigen Halt des
   * Zuges), fragt die App nach der Stelle im Zug. Die Reihenfolge bleibt die
   * des Bahnsteigs - nur die Namen und die Spitze im Bild folgen der
   * Fahrtrichtung.
   */
  function mitZugspitze(zugspitze?: 'anfang' | 'ende', ausstiegLinks?: 'anfang' | 'ende'): RouteErgebnis {
    return {
      ...route,
      schema: {
        ebenen: [
          {
            level: 0,
            art: 'gleise',
            bahnsteige: [
              {
                bahnsteigId: 'w1',
                gleise: ['6'],
                rolle: 'start',
                himmelsrichtung: { von: 'W', bis: 'O' },
                ...(zugspitze ? { zugspitze } : {}),
                ...(ausstiegLinks ? { ausstiegLinks } : {}),
              },
            ],
          },
        ],
        anlagen: [],
        pois: [],
        wechsel: [],
        vorbehalte: [],
      },
    } as unknown as RouteErgebnis
  }

  it('ohne Fahrtrichtung, mit Gleisseite: „Links · Mitte · Rechts“, und Links steht links (06.11.2026)', () => {
    // Beim Aussteigen liegt das Ende links - also steht es auch links.
    zeige({ route: mitZugspitze(undefined, 'ende'), standorte: LEIPZIG })
    const gruppe = screen.getByRole('group', { name: /Wo befindest du dich/ })
    const knoepfe = within(gruppe).getAllByRole('button')
    expect(knoepfe.map((b) => b.querySelector('.standortwahl-name')!.textContent)).toEqual(['Links', 'Mitte', 'Rechts'])
    // Der Knopf „Links“ waehlt das Bahnsteigende, der Punkt steht beim gewaehlten Platz.
    expect(screen.getByText(/mit dem Zug im Rücken/)).toBeDefined()
    expect(document.querySelectorAll('.zugbild-wagen')[0].getAttribute('data-stelle')).toBe('ende')
    const punkt = document.querySelector('.standortpunkt')!
    expect(punkt.getAttribute('data-platz')).toBe(String(['ende', 'mitte', 'anfang'].indexOf(punkt.getAttribute('data-stelle')!)))
  })

  it('keine Himmelsrichtung, wenn die Gleisseite bekannt ist', () => {
    zeige({ route: mitZugspitze(undefined, 'anfang'), standorte: LEIPZIG })
    expect(screen.queryByText(/Westende|Ostende/)).toBeNull()
  })

  it('nennt Zuganfang, Zugmitte und Zugende, wenn die Fahrtrichtung bekannt ist', () => {
    zeige({ route: mitZugspitze('ende'), standorte: LEIPZIG })
    const gruppe = screen.getByRole('group', { name: /Wo befindest du dich im Zug/ })
    const namen = within(gruppe)
      .getAllByRole('button')
      .map((b) => b.textContent)
    expect(namen).toEqual(['Zugende6 min', 'Zugmitte6 min', 'Zuganfang5 min'])
    expect(screen.getByText(/Wähle den Zugteil, in dem du sitzt/)).toBeDefined()
  })

  it('zeigt die Spitze des Zuges an dem Ende, an dem sie steht', () => {
    zeige({ route: mitZugspitze('ende'), standorte: LEIPZIG })
    const rolle = (stelle: string) =>
      document.querySelector(`.zugbild-wagen[data-stelle="${stelle}"]`)!.getAttribute('data-rolle')
    expect(rolle('ende')).toBe('spitze')
    expect(rolle('anfang')).toBe('schluss')
    expect(rolle('mitte')).toBeNull()
  })

  /**
   * Die Lichter muessen Spitze und Ende auf einen Blick trennen: vorn ein
   * grosses weisses Spitzenlicht, hinten ein grosses rotes Schlusslicht. Sie
   * bleiben voll sichtbar, auch wenn ihr Wagen nicht gewaehlt ist.
   */
  it('zeichnet vorn das Spitzenlicht und hinten das Schlusslicht', () => {
    zeige({ route: mitZugspitze('anfang'), standorte: LEIPZIG })
    const wagen = (stelle: string) => document.querySelector(`.zugbild-wagen[data-stelle="${stelle}"]`)!
    expect(wagen('anfang').querySelector('.zugbild-spitzenlicht')).not.toBeNull()
    expect(wagen('anfang').querySelector('.zugbild-schlusslicht')).toBeNull()
    expect(wagen('ende').querySelector('.zugbild-schlusslicht')).not.toBeNull()
    // Nur der Wagenkoerper wird blass, nicht das Licht.
    expect(wagen('ende').querySelector('.zugbild-koerper .zugbild-schlusslicht')).toBeNull()
  })

  it('zeigt ohne Fahrtrichtung weder Spitzen- noch Schlusslicht', () => {
    zeige({ route: mitZugspitze(undefined), standorte: LEIPZIG })
    expect(document.querySelector('.zugbild-spitzenlicht, .zugbild-schlusslicht')).toBeNull()
  })

  it('bleibt ohne Fahrtrichtung bei der Himmelsrichtung und einem Zug ohne Spitze', () => {
    zeige({ route: mitZugspitze(undefined), standorte: LEIPZIG })
    expect(screen.getByRole('button', { name: /^Westende/ })).toBeDefined()
    expect(document.querySelectorAll('.zugbild-wagen[data-rolle]')).toHaveLength(0)
    expect(screen.queryByText(/Wähle den Zugteil/)).toBeNull()
  })
})

/** Ankunft auf Ebene −2, Abfahrt auf Ebene +1 – wie im Entwurf vom 18.09. */
function mitEbenen(stufe: RouteErgebnis['stufe'] = 1): RouteErgebnis {
  return {
    ...route,
    stufe,
    schema: {
      ebenen: [
        { level: -2, rolle: 'start', art: 'gleise', bahnsteige: [] },
        { level: 0, art: 'verbindung', bahnsteige: [] },
        { level: 1, rolle: 'ziel', art: 'gleise', bahnsteige: [] },
      ],
      anlagen: [],
      pois: [],
      wechsel: [],
      vorbehalte: [],
    },
  }
}

function karte(kicker: string): HTMLElement {
  return screen.getByText(kicker).closest('section') as HTMLElement
}

/**
 * `BRIEF.md`, Dashboard b): Die Ebene fehlte, wo sie am meisten zählt. Sie
 * steht jetzt auf beiden Karten – ohne „tief" und ohne Abschnitt aus dem
 * Entwurfsbild: Das eine hiesse raten, wo die Straße liegt, für das andere
 * gibt es seit dem Ende der Wagenreihung keine Quelle.
 */
describe('Dashboard: Ebenenangabe auf beiden Karten', () => {
  it('nennt an jedem Gleis seine Ebene', () => {
    zeige({ route: mitEbenen() })
    expect(within(karte('Du kommst an')).getByText('Ebene −2')).toBeDefined()
    expect(within(karte('Dein Anschluss')).getByText('Ebene +1')).toBeDefined()
  })

  it('schweigt im Standardmodell, wo die Ebenen geraten sind', () => {
    zeige({ route: mitEbenen(3) })
    expect(screen.queryByText(/^Ebene/)).toBeNull()
  })

  it('schweigt ohne Schema', () => {
    zeige()
    expect(screen.queryByText(/^Ebene/)).toBeNull()
  })
})

/**
 * `BRIEF.md`, Dashboard c): „Navigation starten" lag unter dem Falz – hinter
 * Kopf, Ampel, Karten, Standortwahl, Routenwahl und Hinweisen. Jetzt rollt
 * nur der Inhalt, der Knopf steht fest über der Leiste (die Regeln dazu
 * prüft `dashboard-css.test.ts`).
 */
describe('Dashboard: der Hauptknopf bleibt stehen', () => {
  it('liegt ausserhalb des Rollbereichs, die Wahl darin', () => {
    zeige()
    const bereich = document.querySelector('.dashboard-rollbereich') as HTMLElement | null
    expect(bereich).not.toBeNull()
    expect(within(bereich!).getByRole('group', { name: /Wo befindest du dich im Zug/ })).toBeDefined()
    expect(within(bereich!).getByRole('group', { name: /Routenvariante/ })).toBeDefined()
    const knopf = screen.getByRole('button', { name: /Navigation starten/ })
    expect(knopf.closest('.dashboard-rollbereich')).toBeNull()
  })

  /**
   * Wunsch vom 12.10.2026: Angeheftet ist nur der Knopf, nicht ein Streifen um
   * ihn. Er schwebt in derselben Flaeche wie der Rollbereich ueber ihm.
   */
  it('schwebt mit dem Rollbereich in einer gemeinsamen Flaeche', () => {
    zeige()
    const knopf = screen.getByRole('button', { name: /Navigation starten/ })
    expect(knopf.classList.contains('knopf-schwebend')).toBe(true)
    const flaeche = knopf.parentElement as HTMLElement
    expect(flaeche.classList.contains('dashboard-flaeche')).toBe(true)
    expect(flaeche.querySelector(':scope > .dashboard-rollbereich')).not.toBeNull()
  })
})

describe('Dashboard: Haltestellenpfad (Umstieg 2.0)', () => {
  const ort = { name: 'Washingtonplatz', haltestelleId: 'h', lat: 1, lon: 2, verkehrsmittel: ['bus' as const] }
  const eintrag = {
    fahrtId: 'x', zeitSoll: '2026-10-18T10:00:00Z', steigLat: 1, steigLon: 2, steigGenau: true, echtzeit: true, ausfall: false, ziel: 'Zoo',
  }
  const halteWerte: EingabeWerte = {
    ...werte,
    eva: '',
    bahnhofName: 'Berlin Hbf → Washingtonplatz',
    gleisAn: '7',
    gleisAb: 'Pos. 11',
    zugAnName: 'ICE 1206',
    zugAbName: '245',
    haltestellen: {
      ankunft: { ort, fahrt: { ...eintrag, linie: 'ICE 1206', verkehrsmittel: 'bahn', steigSoll: '7' } },
      anschluss: { ort, fahrt: { ...eintrag, linie: '245', verkehrsmittel: 'bus', steigSoll: 'Pos. 11' } },
    },
  }

  it('ohne Standortwahl und ohne „Mit Stopp“, Steig statt Gleis', () => {
    zeige({ werte: halteWerte, pfad: 'haltestelle' })
    expect(screen.queryByRole('group', { name: /Wo befindest du dich im Zug/ })).toBeNull()
    expect(screen.queryByText(/Wo befindest du dich im Zug/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Mit Stopp/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Barrierefrei/ })).toBeDefined()
    expect(screen.getByText('Gleis 7')).toBeDefined()
    expect(screen.getByText('Steig Pos. 11')).toBeDefined()
    expect(screen.getByText('Bus 245')).toBeDefined()
  })

  /**
   * 25.10.2026: Kommt man mit Bus oder Tram an, gibt es keine Stelle im Zug -
   * Zugbild und Standortwahl wuerden nur verwirren.
   */
  it('zeigt bei Ankunft mit Bus oder Tram weder Zug noch Standortwahl', () => {
    for (const verkehrsmittel of ['bus', 'tram'] as const) {
      const busWerte: EingabeWerte = {
        ...halteWerte,
        haltestellen: {
          ...halteWerte.haltestellen!,
          ankunft: { ort, fahrt: { ...eintrag, linie: 'M5', verkehrsmittel, steigSoll: 'A' } },
        },
      }
      zeige({ werte: busWerte, pfad: 'haltestelle' })
      expect(document.querySelector('.zugbild')).toBeNull()
      expect(screen.queryByText(/Wo befindest du dich im Zug/)).toBeNull()
      cleanup()
    }
  })

  it('der Bahnhofspfad bleibt, wie er war', () => {
    zeige()
    expect(screen.getByText('Gl. 6')).toBeDefined()
    expect(screen.getByRole('button', { name: /Mit Stopp/ })).toBeDefined()
  })
})

describe('Dashboard: Linie statt Zugnummer', () => {
  it('zeigt die Linie der gewaehlten Zuege, nicht die Zugnummer', () => {
    zeige({
      werte: { ...werte, zugAnName: 'OE 62005', zugAnAnzeige: 'RE 8', zugAbName: 'S 15632', zugAbAnzeige: 'S 15' },
    })
    expect(screen.getByText('RE 8')).toBeDefined()
    expect(screen.getByText('S 15')).toBeDefined()
    expect(screen.queryByText('S 15632')).toBeNull()
    cleanup()
  })

  it('bleibt ohne Linie bei der Zugnummer (Fernverkehr, aeltere gespeicherte Reise)', () => {
    zeige({ werte: { ...werte, zugAnName: 'ICE 1006' } })
    expect(screen.getByText('ICE 1006')).toBeDefined()
    cleanup()
  })
})

/**
 * Im breiten Layout zwei Spalten (Spec 2026-12-24 einheitlicher Rahmen):
 * links, wie die Lage ist, rechts, was man waehlt. jsdom rechnet kein
 * Layout - festgehalten wird, was in welcher Spalte steht.
 */
describe('Dashboard: zwei Spalten', () => {
  it('stellt Bahnhof, Ampel und Gleise in die Spalte Lage', () => {
    zeige()
    const container = document
    const lage = container.querySelector('.dashboard-spalte.lage')!
    expect(lage.querySelector('h2')?.textContent).toBe('Berlin Hbf')
    expect(lage.querySelector('.ampel-leiste')).not.toBeNull()
    expect(lage.querySelector('.dashboard-bloecke')).not.toBeNull()
    cleanup()
  })

  it('stellt Standort- und Routenwahl in die Spalte Wahl', () => {
    zeige()
    const container = document
    const wahl = container.querySelector('.dashboard-spalte.wahl')!
    expect(wahl.querySelector('[aria-label="Routenvariante"]')).not.toBeNull()
    expect(wahl.querySelector('[data-tour="standort"]')).not.toBeNull()
    expect(container.querySelector('.dashboard-spalte.lage [aria-label="Routenvariante"]')).toBeNull()
    cleanup()
  })

  it('laesst „Navigation starten“ ausserhalb der Spalten schweben', () => {
    zeige()
    const container = document
    const knopf = container.querySelector('.knopf-schwebend')!
    expect(knopf.parentElement?.className).toBe('dashboard-flaeche')
    cleanup()
  })
})
