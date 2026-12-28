import { expect, test } from '@playwright/test'
import { SEITEN, ZIEL_PX, bereiteVor, miss, oeffne } from './gemeinsam'

test.beforeEach(({ page, baseURL }) => bereiteVor(page, baseURL!))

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
    const { rahmen, leiste, leistenknoepfe, menue } = await miss(page)
    lagen[seite] = JSON.parse(
      JSON.stringify({ rahmen, leiste, leistenknoepfe, menue }, (_, w) => (typeof w === 'number' ? Math.round(w) : w)),
    )
  }
  for (const [seite] of SEITEN) expect.soft(lagen[seite], seite).toEqual(lagen.eingabe)
})
