import { describe, expect, it } from 'vitest'
import type { Bahnhofsdaten } from './typen'
import { bahnhofsseiteHtml, eingabeLink, sitemapXml, uebersichtHtml, type Bauteile } from './seiten'
import { appStoreLink, bannerInhalt } from '../apphinweis/texte'

/**
 * Die vorgerenderten Bahnhofsseiten (Konzept Nutzergewinnung AP 5b/5c):
 * vollstaendig lesbar ohne JavaScript, CSP-fest (kein Inline-Stil, kein
 * Inline-Skript), mit eigenem Titel und eigener kanonischer Adresse.
 */
const HANNOVER: Bahnhofsdaten = {
  name: 'Hannover Hbf',
  eva: '8000152',
  slug: 'hannover-hbf',
  lat: 52.376761,
  lon: 9.741021,
  stufe: 1,
  geholtAm: '2026-10-13T18:19:12.496Z',
  gleise: ['1', '2', '3'],
  paare: [
    { von: '1', nach: '2', gleicherBahnsteig: true, sek: 15, wechsel: 0, anlagen: [], lage: 'ebenerdig', stufenfreiSek: 15 },
    { von: '1', nach: '3', gleicherBahnsteig: false, sek: 110, wechsel: 2, anlagen: ['rolltreppe'], lage: 'unterfuehrung', stufenfreiSek: 243 },
    { von: '2', nach: '1', gleicherBahnsteig: true, sek: 15, wechsel: 0, anlagen: [], lage: 'ebenerdig', stufenfreiSek: 15 },
    { von: '2', nach: '3', gleicherBahnsteig: false, sek: 121, wechsel: 2, anlagen: ['treppe'], lage: 'unterfuehrung', stufenfreiSek: null },
    { von: '3', nach: '1', gleicherBahnsteig: false, sek: 130, wechsel: 2, anlagen: ['rolltreppe'], lage: 'unterfuehrung', stufenfreiSek: 250 },
    { von: '3', nach: '2', gleicherBahnsteig: false, sek: null, wechsel: 0, anlagen: [], lage: 'ebenerdig', stufenfreiSek: null },
  ],
}

const BAUTEILE: Bauteile = {
  css: '/assets/bahnhofsseiten-abc12345.css',
  messung: '/assets/messung-def67890.js',
  reiter: '/assets/reiter-0a1b2c3d.js',
  gluehbirne: '/assets/gluehbirne-9f8e7d6c.js',
}

const html = bahnhofsseiteHtml(HANNOVER, BAUTEILE)
const doc = new DOMParser().parseFromString(html, 'text/html')
const meta = (sel: string) => doc.querySelector(sel)?.getAttribute('content')

// Stuttgart Hbf, 02.11.2026: FaSta fuehrt dort keinen einzigen Aufzug, der VVS-Plan
// nennt zwei als ausser Betrieb. „Aufzugsstörungen zeigt die App“ stimmte also nicht.
describe('bahnhofsseiteHtml: Hinweis', () => {
  it('verspricht Aufzugsstörungen nur, wo die Bahn sie meldet', () => {
    const hinweis = doc.querySelector('.bs-hinweis')?.textContent ?? ''
    expect(hinweis).toContain('Aufzugsstörungen nur, wo die Bahn sie meldet')
    expect(hinweis).not.toContain('Aufzugsstörungen zeigt die App')
  })
})

describe('bahnhofsseiteHtml: Kopf', () => {
  it('ist ein vollstaendiges deutsches HTML-Dokument', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(doc.documentElement.getAttribute('lang')).toBe('de')
    expect(doc.querySelector('meta[name="viewport"]')).not.toBeNull()
  })

  it('traegt Titel (unter 65 Zeichen) und Beschreibung nach Konzept 4.2', () => {
    expect(doc.title).toBe('Umsteigen in Hannover Hbf: Gehzeit von Gleis zu Gleis')
    expect(doc.title.length).toBeLessThan(65)
    expect(meta('meta[name="description"]')).toMatch(/^Wie lange dauert der Umstieg in Hannover Hbf\?/)
  })

  it('hat die eigene kanonische Adresse und dieselben Angaben fuer geteilte Links', () => {
    const url = 'https://www.umstieg.online/bahnhof/hannover-hbf'
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(url)
    expect(meta('meta[property="og:url"]')).toBe(url)
    expect(meta('meta[property="og:title"]')).toBe(doc.title)
    expect(meta('meta[property="og:description"]')).toBe(meta('meta[name="description"]'))
  })

  it('beschreibt den Bahnhof als TrainStation (JSON-LD)', () => {
    const daten = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as Record<string, unknown>
    expect(daten['@type']).toBe('TrainStation')
    expect(daten.name).toBe('Hannover Hbf')
    expect(daten.url).toBe('https://www.umstieg.online/bahnhof/hannover-hbf')
    expect(daten.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 52.376761, longitude: 9.741021 })
  })

  // Spec 2026-12-14: Apples Banner für die App in Safari auf iPhone und iPad -
  // dieselbe Zeile wie in index.html.
  it('traegt Apples App-Banner (apple-itunes-app)', () => {
    expect(meta('meta[name="apple-itunes-app"]')).toBe(bannerInhalt())
  })

  // CSP: script-src 'self', style-src 'self'.
  it('laedt Stil und Messung als Dateien - kein Inline-Stil, kein Inline-Skript', () => {
    expect(html).not.toMatch(/\sstyle=/)
    expect(html).not.toMatch(/<style/)
    expect(doc.querySelector('link[rel="stylesheet"]')?.getAttribute('href')).toBe(BAUTEILE.css)
    const skripte = [...doc.querySelectorAll('script')].filter((s) => s.getAttribute('type') !== 'application/ld+json')
    expect(skripte.map((s) => s.getAttribute('src'))).toEqual([BAUTEILE.messung, BAUTEILE.reiter, BAUTEILE.gluehbirne])
    expect(skripte.every((s) => (s.textContent ?? '').trim() === '')).toBe(true)
  })
})

describe('bahnhofsseiteHtml: Inhalt', () => {
  it('beginnt mit der Ueberschrift und dem Einleitungssatz', () => {
    expect(doc.querySelector('h1')?.textContent).toBe('Umsteigen in Hannover Hbf')
    expect(doc.body.textContent).toContain(
      'Gehzeiten zwischen 3 Gleisen, berechnet aus dem Bahnhofsplan, bei normalem Gehtempo ab Bahnsteigmitte.',
    )
  })

  it('fuehrt mit vorbelegtem Bahnhof in die App', () => {
    const knopf = [...doc.querySelectorAll('a')].find((a) => a.textContent === 'Weg anzeigen')
    expect(knopf?.getAttribute('href')).toBe(eingabeLink(HANNOVER))
    expect(eingabeLink(HANNOVER)).toMatch(/^\/eingabe\?bahnhof=8000152&/)
  })

  // Die meisten Besucher kommen ueber die Bahnhofsseiten (Julian,
  // 26.10.2026): Der Knopf bleibt oben, vor allen neuen Abschnitten.
  it('zeigt den Knopf direkt nach der Einleitung, vor der ersten Zwischenueberschrift', () => {
    const main = doc.querySelector('main')!
    const kinder = [...main.children]
    const knopf = kinder.findIndex((e) => e.classList.contains('bs-knopf'))
    expect(kinder[knopf - 1].classList.contains('bs-einleitung')).toBe(true)
    expect(kinder.findIndex((e) => e.tagName === 'H2')).toBeGreaterThan(knopf)
  })

  it('hat je Ankunftsgleis einen aufklappbaren Block mit Tabelle', () => {
    const bloecke = doc.querySelectorAll('details')
    expect(bloecke).toHaveLength(3)
    expect(bloecke[0].querySelector('summary')?.textContent).toBe('Ankunft Gleis 1')
    expect(bloecke[0].querySelectorAll('tbody tr')).toHaveLength(2)
    const kopf = [...bloecke[0].querySelectorAll('thead th')].map((th) => th.textContent)
    expect(kopf).toEqual(['Abfahrt', 'Gehzeit', 'Weg', 'Stufenfrei'])
  })

  it('rundet Minuten auf und nennt den gleichen Bahnsteig als Text', () => {
    const zeilen = [...doc.querySelectorAll('details')[1].querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('th, td')].map((z) => z.textContent),
    )
    expect(zeilen).toEqual([
      ['Gleis 1', 'Gleicher Bahnsteig', 'über den Bahnsteig', 'ja'],
      ['Gleis 3', '3 min', 'Treppe, Unterführung', 'im Plan nicht bekannt'],
    ])
  })

  it('nennt die drei laengsten Umstiege als Fliesstext', () => {
    const absatz = doc.querySelector('.bs-laengste')?.textContent ?? ''
    expect(absatz).toMatch(/Gleis 3 nach Gleis 1/)
    expect(absatz).toMatch(/3 Minuten/)
  })

  it('laesst den Abschnitt weg, wenn alle Gleise an einem Bahnsteig liegen', () => {
    const einBahnsteig: Bahnhofsdaten = { ...HANNOVER, gleise: ['1', '2'], paare: HANNOVER.paare.filter((p) => p.gleicherBahnsteig) }
    const d = new DOMParser().parseFromString(bahnhofsseiteHtml(einBahnsteig, BAUTEILE), 'text/html')
    expect(d.querySelector('.bs-laengste')).toBeNull()
    expect([...d.querySelectorAll('h2')].map((h) => h.textContent)).not.toContain('Die längsten Umstiege')
  })

  it('weist auf Richtwerte, Stand und OpenStreetMap hin', () => {
    const text = doc.body.textContent ?? ''
    expect(text).toContain('Richtwerte. Mit Gepäck oder wenig Ortskenntnis mehr Zeit einplanen.')
    expect(text).toContain('Bahnhofsplan vom 13.10.2026')
    const osm = [...doc.querySelectorAll('a')].find((a) => a.getAttribute('href') === 'https://www.openstreetmap.org/copyright')
    expect(osm?.textContent).toBe('OpenStreetMap-Mitwirkende')
  })

  it('verlinkt Uebersicht, Impressum und Datenschutz', () => {
    const ziele = [...doc.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(ziele).toContain('/bahnhoefe')
    expect(ziele).toContain('/impressum')
    expect(ziele).toContain('/datenschutz')
  })

  it('beschreibt den Bahnhof im Ueberblick als Fliesstext', () => {
    const ueberblick = doc.querySelector('.bs-ueberblick')?.textContent ?? ''
    expect(ueberblick).toContain('Hannover Hbf hat 3 Gleise an 2 Bahnsteigen.')
    expect(ueberblick).toContain('Am selben Bahnsteig liegen Gleis 1 und 2')
    expect([...doc.querySelectorAll('h2')].map((h) => h.textContent)).toContain('Der Bahnhof im Überblick')
  })

  it('beantwortet die haeufigen Fragen sichtbar und als FAQPage (JSON-LD)', () => {
    const fragen = [...doc.querySelectorAll('.bs-frage h3')].map((h) => h.textContent)
    expect(fragen).toEqual([
      'Wie lange dauert der Umstieg in Hannover Hbf?',
      'Kann ich in Hannover Hbf stufenfrei umsteigen?',
    ])
    const bloecke = [...doc.querySelectorAll('script[type="application/ld+json"]')].map(
      (s) => JSON.parse(s.textContent!) as { '@type': string; mainEntity?: { name: string; acceptedAnswer: { text: string } }[] },
    )
    const faq = bloecke.find((b) => b['@type'] === 'FAQPage')
    expect(faq?.mainEntity?.map((f) => f.name)).toEqual(fragen)
    const antworten = [...doc.querySelectorAll('.bs-frage p')].map((p) => p.textContent)
    expect(faq?.mainEntity?.map((f) => f.acceptedAnswer.text)).toEqual(antworten)
  })

  it('verlinkt die Bahnhoefe in der Naehe mit Entfernung', () => {
    const nachbar: Bahnhofsdaten = { ...HANNOVER, name: 'Hannover Messe/Laatzen', slug: 'hannover-messe-laatzen' }
    const d = new DOMParser().parseFromString(
      bahnhofsseiteHtml(HANNOVER, BAUTEILE, [{ d: nachbar, km: 7.4 }]),
      'text/html',
    )
    const eintrag = d.querySelector('.bs-naehe li')
    expect(eintrag?.querySelector('a')?.getAttribute('href')).toBe('/bahnhof/hannover-messe-laatzen')
    expect(eintrag?.textContent).toBe('Hannover Messe/Laatzen · 7 km')
  })

  it('ohne Nachbarn kein Abschnitt „In der Nähe“', () => {
    expect(doc.querySelector('.bs-naehe')).toBeNull()
  })

  // Hinweis auf die App (Julian, 06.12.2026): schräg rechts über dem
  // Bahnhofsnamen, im Inhalt verankert (rollt mit). Das Markup steht im HTML,
  // gluehbirne-seiten.js macht es antippbar.
  it('trägt über der Überschrift die Glühbirne mit dem Hinweis auf die App', () => {
    const main = doc.querySelector('main.bahnhofsseite')!
    const knopf = main.querySelector('button.gluehbirne-knopf')!
    expect(knopf.getAttribute('aria-label')).toBe('Neu: Umstieg als App')
    expect(knopf.getAttribute('data-zustand')).toBe('neu')
    expect(knopf.getAttribute('aria-expanded')).toBe('false')
    // Versteckt, bis gluehbirne-seiten.js ein iOS-Gerät erkennt (Spec 2026-12-14).
    expect(knopf.hasAttribute('hidden')).toBe(true)
    // Vor der h1 im Dokument, damit sie im Lesefluss nicht mitten im Text steht.
    expect(main.firstElementChild).toBe(knopf)
    const blase = doc.getElementById(knopf.getAttribute('aria-controls')!)!
    expect(blase.hasAttribute('hidden')).toBe(true)
    expect(blase.querySelector('.gluehbirne-satz')?.textContent).toBe('Umstieg gibt es jetzt auch als App im App Store.')
    // Sichtbarer Link unter dem Satz (Julian, 14.12.2026).
    const link = blase.querySelector('a.gluehbirne-link')!
    expect(link.textContent).toBe('Im App Store ansehen')
    expect(link.getAttribute('href')).toBe(appStoreLink('gluehbirne'))
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(blase.querySelector('button.gluehbirne-zu')?.getAttribute('aria-label')).toBe('Hinweis schließen')
  })

  it('maskiert Namen mit Sonderzeichen', () => {
    const seltsam = bahnhofsseiteHtml({ ...HANNOVER, name: 'A & B <C>' }, BAUTEILE)
    expect(seltsam).not.toContain('<C>')
    expect(new DOMParser().parseFromString(seltsam, 'text/html').querySelector('h1')?.textContent).toBe('Umsteigen in A & B <C>')
  })
})

describe('uebersichtHtml (/bahnhoefe)', () => {
  const zweiter: Bahnhofsdaten = { ...HANNOVER, name: 'Aachen Hbf', slug: 'aachen-hbf', gleise: ['1', '2'] }
  const ueb = new DOMParser().parseFromString(uebersichtHtml([HANNOVER, zweiter], BAUTEILE), 'text/html')

  it('setzt die Anzahl aus dem Bestand in Titel und Ueberschrift', () => {
    expect(ueb.title).toBe('Umsteigezeiten für 2 Bahnhöfe in Deutschland | Umstieg.')
    expect(ueb.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://www.umstieg.online/bahnhoefe')
  })

  it('listet alle Bahnhoefe alphabetisch nach Anfangsbuchstaben, mit Gleisanzahl', () => {
    const gruppen = [...ueb.querySelectorAll('h2')].map((h) => h.textContent)
    expect(gruppen).toEqual(['A', 'H'])
    const links = [...ueb.querySelectorAll('li a')].map((a) => [a.textContent, a.getAttribute('href')])
    expect(links).toEqual([
      ['Aachen Hbf', '/bahnhof/aachen-hbf'],
      ['Hannover Hbf', '/bahnhof/hannover-hbf'],
    ])
    expect(ueb.body.textContent).toContain('2 Gleise')
  })

  it('kommt ohne Inline-Stil aus', () => {
    expect(uebersichtHtml([HANNOVER], BAUTEILE)).not.toMatch(/\sstyle=/)
  })

  it('fuehrt mit demselben Knopf in die App', () => {
    expect(ueb.querySelector('a.bs-knopf')?.textContent).toBe('Weg anzeigen')
  })

  // Julian, 06.12.2026: schräg rechts über „Umsteigezeiten für … Bahnhöfe“.
  it('trägt über der Überschrift die Glühbirne', () => {
    const main = ueb.querySelector('main.bahnhofsseite')!
    expect(main.firstElementChild?.matches('button.gluehbirne-knopf')).toBe(true)
    expect(main.querySelector('h1')?.textContent).toBe('Umsteigezeiten für 2 Bahnhöfe')
  })
})

describe('sitemapXml (Konzept AP 2)', () => {
  const xml = sitemapXml([HANNOVER], '2026-10-21')
  const sm = new DOMParser().parseFromString(xml, 'application/xml')
  const eintraege = [...sm.getElementsByTagName('url')].map((u) => [
    u.getElementsByTagName('loc')[0].textContent,
    u.getElementsByTagName('lastmod')[0].textContent,
  ])

  it('nennt Start, Uebersicht, jede Bahnhofsseite und die Rechtsseiten', () => {
    expect(eintraege.map(([loc]) => loc)).toEqual([
      'https://www.umstieg.online/',
      'https://www.umstieg.online/bahnhoefe',
      'https://www.umstieg.online/bahnhof/hannover-hbf',
      'https://www.umstieg.online/impressum',
      'https://www.umstieg.online/datenschutz',
      'https://www.umstieg.online/daten',
    ])
  })

  it('traegt bei Bahnhofsseiten das Datum des Bahnhofsplans', () => {
    expect(eintraege[2][1]).toBe('2026-10-13')
    expect(eintraege[0][1]).toBe('2026-10-21')
  })

  it('ist gueltiges Sitemap-XML', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(sm.getElementsByTagName('parsererror')).toHaveLength(0)
    expect(sm.documentElement.getAttribute('xmlns')).toBe('http://www.sitemaps.org/schemas/sitemap/0.9')
  })
})
