import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { APP_STORE_URL, appStoreLink, bannerInhalt } from './texte'

/**
 * Links zum App Store laufen über EINE Funktion (Spec 2026-12-14): Sobald der
 * Anbieter-Token aus App Store Connect da ist, hängt sie Kampagnencodes an -
 * App Store Connect zeigt dann Seitenaufrufe und Downloads je Stelle, ohne
 * dass die Webseite selbst etwas zählt.
 */
describe('appStoreLink', () => {
  it('führt ohne Anbieter-Token zum schlichten Eintrag', () => {
    expect(appStoreLink('gluehbirne', '')).toBe(APP_STORE_URL)
  })

  it('hängt mit Anbieter-Token pt, ct und mt=8 an', () => {
    const url = new URL(appStoreLink('uebersicht', '123456'))
    expect(url.origin + url.pathname).toBe(APP_STORE_URL)
    expect(url.searchParams.get('pt')).toBe('123456')
    expect(url.searchParams.get('ct')).toBe('uebersicht')
    expect(url.searchParams.get('mt')).toBe('8')
  })
})

describe('bannerInhalt (Apples Banner in Safari)', () => {
  it('nennt nur die App ohne Anbieter-Token', () => {
    expect(bannerInhalt('')).toBe('app-id=6829508658')
  })

  it('trägt mit Anbieter-Token die Kampagne „banner“', () => {
    expect(bannerInhalt('123456')).toBe('app-id=6829508658, affiliate-data=pt=123456&ct=banner')
  })

  // index.html ist reines HTML und kann nichts importieren.
  it('steht so auch in index.html', () => {
    const html = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../index.html'), 'utf8')
    expect(html).toContain(`<meta name="apple-itunes-app" content="${bannerInhalt()}" />`)
  })
})
