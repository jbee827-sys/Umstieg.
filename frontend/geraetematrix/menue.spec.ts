import { expect, test } from '@playwright/test'
import { SEITEN, ZIEL_PX, bereiteVor, oeffne } from './gemeinsam'

test.beforeEach(({ page, baseURL }) => bereiteVor(page, baseURL!))

test('☰ verdeckt auf keiner Seite Text oder Knoepfe', async ({ page }) => {
  for (const [seite, pfad] of SEITEN) {
    await oeffne(page, seite, pfad)
    const verdeckt = await page.evaluate(() => {
      const m = document.querySelector('.kopfmenue-knopf')!.getBoundingClientRect()
      const trifft = (r: DOMRect) => r.width > 0 && r.left < m.right - 1 && r.right > m.left + 1 && r.top < m.bottom - 1 && r.bottom > m.top + 1
      const treffer: string[] = []
      const texte = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
      for (let t = texte.nextNode(); t; t = texte.nextNode()) {
        if (!t.textContent!.trim() || !t.parentElement!.checkVisibility({ visibilityProperty: true })) continue
        const bereich = document.createRange()
        bereich.selectNodeContents(t)
        if ([...bereich.getClientRects()].some(trifft)) treffer.push(t.textContent!.trim().slice(0, 40))
      }
      for (const b of document.querySelectorAll('main button:not(.kopfmenue-knopf), main input, main .lockup img'))
        if (b.checkVisibility() && trifft(b.getBoundingClientRect())) treffer.push(b.className || b.tagName)
      return treffer
    })
    expect.soft(verdeckt, seite).toEqual([])
  }
})

test('Menue: im Bild, Ziele gross genug, schliesst mit Escape und daneben', async ({ page }) => {
  await oeffne(page, 'dashboard', '/uebersicht')
  const knopf = page.getByRole('button', { name: 'Menü öffnen' })
  await knopf.click()
  const blatt = page.getByRole('dialog', { name: 'Menü' })
  await expect(blatt).toBeVisible()
  const m = await blatt.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const klein = [...el.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)
    return { rechts: innerWidth - r.right, breite: r.width, quer: el.scrollWidth - el.clientWidth, klein: klein.map((b) => b.textContent || b.ariaLabel) }
  })
  expect.soft(Math.abs(m.rechts)).toBeLessThanOrEqual(1)
  expect.soft(m.breite).toBeLessThanOrEqual(360)
  expect.soft(m.quer).toBeLessThanOrEqual(0)
  expect.soft(m.klein, `Ziele unter ${ZIEL_PX} px`).toEqual([])
  await page.keyboard.press('Escape')
  await expect(blatt).toBeHidden()
  await expect(knopf).toBeFocused()
  await knopf.click()
  await page.mouse.click(4, 200)
  await expect(blatt).toBeHidden()
})
