import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

/**
 * Was auf jeder Seite und jedem Geraet gilt (DESIGN.md §5, „Ein Rahmen fuer
 * alle Seiten"). Die Reise ist die Beispielreise der Einfuehrungstour; das
 * Netz ist gesperrt, es braucht kein Backend.
 */
const beispiel = JSON.parse(
  readFileSync(new URL('../src/einfuehrung/daten/berlin-hbf-14-6.json', import.meta.url), 'utf8'),
)

const reise = {
  werte: {
    eva: beispiel.eva,
    bahnhofName: 'Berlin Hbf',
    gleisAn: beispiel.gleisAn,
    gleisAb: beispiel.gleisAb,
    wagenAn: '',
    wagenAb: '',
    profil: 'normal',
    variante: 'schnellste',
    abschnitt: 'mitte',
  },
  route: beispiel.routen['schnellste|mitte'].antwort,
  variante: 'schnellste',
  standort: 'mitte',
  gehzeiten: {},
  meldungen: [],
  versatz: 0,
}

const SEITEN = [
  ['eingabe', '/eingabe'],
  ['dashboard', '/uebersicht'],
  ['navigation', '/weg'],
  ['meldungen', '/meldungen'],
  ['angekommen', '/weg'],
] as const

/** WCAG 2.5.5 und Apple HIG: kleinstes Ziel fuer den Finger. */
const ZIEL_PX = 44

async function oeffne(page: Page, seite: string, pfad: string) {
  await page.goto(pfad)
  if (seite === 'angekommen') {
    // Kein Ort zum Nachschlagen: nur ueber den letzten Schritt erreichbar.
    const ende = page.getByRole('button', { name: 'Angekommen' })
    const weiter = page.locator('.schrittsheet').getByRole('button', { name: 'Weiter' })
    for (let i = 0; i < reise.route.schritte.length && !(await ende.isVisible()); i++) await weiter.click()
    await ende.click()
  }
  // Ohne gueltige Reise fiele jede Seite still auf die Eingabe zurueck.
  await expect(page.locator(`main[data-seite="${seite}"]`)).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

function miss(page: Page) {
  return page.evaluate((ziel) => {
    const kasten = (el: Element) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return { x, y, breite: width, hoehe: height }
    }
    // Die Tippflaeche darf groesser sein als der sichtbare Knopf (`::after`).
    // Deshalb zaehlt, was der Finger trifft: von der Mitte nach aussen, bis
    // etwas anderes getroffen wird - auch ein Rollbereich, der sie abschneidet.
    const tippflaeche = (el: Element) => {
      el.scrollIntoView({ block: 'center' })
      const { x, y, width, height } = el.getBoundingClientRect()
      const weit = (dx: number, dy: number) => {
        let n = 0
        while (n < ziel && el.contains(document.elementFromPoint(x + width / 2 + dx * (n + 1), y + height / 2 + dy * (n + 1)))) n++
        return n
      }
      return { breite: weit(-1, 0) + weit(1, 0) + 1, hoehe: weit(0, -1) + weit(0, 1) + 1 }
    }
    const leiste = document.querySelector('.navileiste')!
    const wurzel = document.documentElement
    const knoepfe = [...document.querySelectorAll('main button, main [role="button"]')].filter((el) =>
      el.checkVisibility({ visibilityProperty: true }),
    )
    const lage = {
      rahmen: { x: kasten(document.querySelector('main')!).x, breite: kasten(document.querySelector('main')!).breite },
      leiste: kasten(leiste),
      leistenknoepfe: [...leiste.querySelectorAll('button')].map(kasten),
      unterrand: window.innerHeight - leiste.getBoundingClientRect().bottom,
      waagerecht: wurzel.scrollWidth - wurzel.clientWidth,
    }
    // Zuletzt, denn `tippflaeche` rollt die Seite. 1 px Messspiel.
    const zuKlein: string[] = []
    for (const el of knoepfe) {
      const { width, height } = el.getBoundingClientRect()
      if (width >= ziel - 0.5 && height >= ziel - 0.5) continue
      const t = tippflaeche(el)
      if (t.breite >= ziel - 1 && t.hoehe >= ziel - 1) continue
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)
      zuKlein.push(`${el.className} „${name}“ ${t.breite}x${t.hoehe}`)
    }
    window.scrollTo(0, 0)
    return Object.assign(lage, { zuKlein })
  }, ZIEL_PX)
}

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const eigen = url.origin === baseURL && !url.pathname.startsWith('/api/')
    return eigen ? route.continue() : route.abort()
  })
  await page.addInitScript((r) => {
    // Nur beim ersten Laden: „Angekommen" loescht die Reise mit Absicht.
    if (sessionStorage.getItem('geraetematrix')) return
    sessionStorage.setItem('geraetematrix', '1')
    sessionStorage.setItem('umstieg.reise', JSON.stringify({ fassung: 2, gespeichertUm: Date.now(), reise: r }))
  }, reise)
})

for (const [seite, pfad] of SEITEN) {
  test(`${seite}: Leiste unten, nichts rollt waagerecht, Ziele gross genug`, async ({ page }) => {
    await oeffne(page, seite, pfad)
    const m = await miss(page)
    expect.soft(Math.abs(m.unterrand), 'Leiste schliesst unten ab').toBeLessThanOrEqual(1)
    expect.soft(m.waagerecht, 'kein waagerechtes Rollen').toBeLessThanOrEqual(0)
    expect.soft(m.zuKlein, `Tippflaeche unter ${ZIEL_PX} px`).toEqual([])

    // Der Hauptknopf liegt frei: Kein Teil der Leiste deckt ihn zu.
    const haupt = page.locator('main .knopf-primaer:visible, main .knopf-angekommen:visible')
    for (const knopf of await haupt.all()) {
      await knopf.scrollIntoViewIfNeeded()
      const frei = await knopf.evaluate((el) => {
        const b = el.getBoundingClientRect()
        const leiste = document.querySelector('.navileiste')!.getBoundingClientRect()
        return b.top >= 0 && b.bottom <= leiste.top + 1
      })
      expect.soft(frei, `Hauptknopf „${await knopf.textContent()}“ ueber der Leiste`).toBe(true)
    }
  })
}

test('Rahmen und Leiste sind auf allen Seiten gleich', async ({ page }) => {
  const lagen: Record<string, unknown> = {}
  for (const [seite, pfad] of SEITEN) {
    await oeffne(page, seite, pfad)
    const { rahmen, leiste, leistenknoepfe } = await miss(page)
    lagen[seite] = JSON.parse(
      JSON.stringify({ rahmen, leiste, leistenknoepfe }, (_, w) => (typeof w === 'number' ? Math.round(w) : w)),
    )
  }
  for (const [seite] of SEITEN) expect.soft(lagen[seite], seite).toEqual(lagen.eingabe)
})
