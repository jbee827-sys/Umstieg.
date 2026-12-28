import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cspAusVercel } from '../plattform/appHtml'

/**
 * Test-Umgebung (Konzept V2.0.0/10-test-umgebung.md, Abschnitt 4): Die
 * Testadresse bekommt eigene Köpfe – `noindex` und eine CSP, die das
 * Test-Backend erlaubt. Die Produktion behält ihre Köpfe unverändert, und
 * keine Regel darf auf beiden Adressen zugleich eine CSP setzen.
 */
const TESTADRESSE = 'test.umstieg.online'

type Regel = {
  source: string
  has?: { type: string; value: string }[]
  missing?: { type: string; value: string }[]
  headers: { key: string; value: string }[]
}

const hier = dirname(fileURLToPath(import.meta.url))
const vercel = JSON.parse(readFileSync(resolve(hier, '../../../vercel.json'), 'utf-8')) as { headers: Regel[] }

const nurHost = (r: Regel['has']) => r?.some((b) => b.type === 'host' && b.value === TESTADRESSE) ?? false
const produktion = vercel.headers.find((r) => r.source === '/((?!(?:anmelden|konto)$).*)' && nurHost(r.missing))
const test = vercel.headers.find((r) => r.source === '/((?!(?:anmelden|konto)$).*)' && nurHost(r.has))
const kopf = (r: Regel | undefined, k: string) => r?.headers.find((h) => h.key === k)?.value

describe('Köpfe der Testadresse in vercel.json', () => {
  it('trennt Produktion und Testadresse über den Host', () => {
    expect(produktion).toBeDefined()
    expect(test).toBeDefined()
  })

  it('setzt die CSP sonst nur auf /anmelden und /konto (csp-anmelden.test.ts)', () => {
    const mitCsp = vercel.headers.filter((r) => kopf(r, 'Content-Security-Policy'))
    expect(mitCsp.slice(0, 2)).toEqual([produktion, test])
    expect(mitCsp.slice(2).map((r) => r.source)).toEqual(['/(anmelden|konto)', '/(anmelden|konto)'])
  })

  it('hält die Testadresse aus Suchmaschinen heraus', () => {
    expect(kopf(test, 'X-Robots-Tag')).toBe('noindex, nofollow')
    expect(kopf(produktion, 'X-Robots-Tag')).toBeUndefined()
  })

  it('erlaubt auf der Testadresse das Test-Backend statt des Produktions-Backends', () => {
    const csp = kopf(test, 'Content-Security-Policy')!
    expect(csp).toMatch(/connect-src[^;]*https:\/\/api-test\.umstieg\.online/)
    expect(csp).not.toContain('umstieg-backend.fly.dev')
  })

  it('weicht sonst nicht von der Produktion ab', () => {
    const erwartet = kopf(produktion, 'Content-Security-Policy')!.replace(
      'https://umstieg-backend.fly.dev',
      // Clerks Testinstanz laeuft ohne Proxy unter ihrer eigenen Adresse.
      'https://api-test.umstieg.online https://*.clerk.accounts.dev',
    )
    expect(kopf(test, 'Content-Security-Policy')).toBe(erwartet)
    const ohne = (r: Regel | undefined) => r?.headers.filter((h) => !['Content-Security-Policy', 'X-Robots-Tag'].includes(h.key))
    expect(ohne(test)).toEqual(ohne(produktion))
  })
})

describe('cspAusVercel für die App', () => {
  it('nimmt ohne Host die Produktions-CSP', () => {
    expect(cspAusVercel(vercel)).toContain('https://umstieg-backend.fly.dev')
  })

  it('nimmt mit der Testadresse die Test-CSP (TestFlight-Testbau)', () => {
    const csp = cspAusVercel(vercel, TESTADRESSE)
    expect(csp).toContain('https://api-test.umstieg.online')
    expect(csp).not.toContain('umstieg-backend.fly.dev')
  })
})
