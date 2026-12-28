import { expect, test } from '@playwright/test'
import { bereiteVor, oeffne } from './gemeinsam'

test.beforeEach(({ page, baseURL }) => bereiteVor(page, baseURL!))

test('Einfuehrung aus dem Menue laeuft durch und bringt die Reise zurueck', async ({ page }) => {
  await oeffne(page, 'dashboard', '/uebersicht')
  await page.getByRole('button', { name: 'Menü öffnen' }).click()
  await page.getByRole('button', { name: 'Einführung ansehen' }).click()
  const blase = page.locator('.umstieg-tour')
  await expect(blase).toBeVisible()
  const titel: string[] = []
  for (let i = 0; i < 20 && (await blase.isVisible()); i++) {
    const t = (await blase.locator('.driver-popover-title').textContent()) ?? ''
    titel.push(t)
    if (t === 'Jederzeit wechseln') await expect(blase).toContainText('roten Plus')
    await blase.locator('.driver-popover-next-btn').click()
    await expect(async () => {
      const da = await blase.isVisible()
      expect(!da || (await blase.locator('.driver-popover-title').textContent()) !== t).toBe(true)
    }).toPass()
  }
  expect(titel).toContain('Jederzeit wechseln')
  expect(titel.at(-1)).toBe('Fertig!')
  // Danach wieder die App-Struktur, ohne Beispielreise in der Eingabe.
  await expect(page.getByRole('button', { name: 'Neuer Umstieg' })).toBeVisible()
})
