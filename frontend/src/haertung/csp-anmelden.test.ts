import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Geteilte CSP (Spec 2026-12-28): Clerks Fenster brauchen
 * `style-src 'unsafe-inline'` und fremde Skripte. Das gilt nur auf /anmelden
 * und /konto - Seiten ohne Inhalte von Nutzern. Ueberall sonst bleibt es
 * streng, und nie duerfen zwei Regeln mit CSP dieselbe Adresse treffen.
 */
interface Regel {
  source: string
  has?: { value: string }[]
  missing?: { value: string }[]
  headers: { key: string; value: string }[]
}
const pfad = resolve(dirname(fileURLToPath(import.meta.url)), '../../../vercel.json')
const regeln = (JSON.parse(readFileSync(pfad, 'utf-8')) as { headers: Regel[] }).headers
const TEST = 'test.umstieg.online'

function cspFuer(host: string, adresse: string): string[] {
  return regeln
    .filter((r) => new RegExp(`^${r.source}$`).test(adresse))
    .filter((r) => (r.has ?? []).every((b) => b.value === host) && (r.missing ?? []).every((b) => b.value !== host))
    .flatMap((r) => r.headers.filter((h) => h.key === 'Content-Security-Policy').map((h) => h.value))
}
const teil = (csp: string, name: string) => csp.split('; ').find((t) => t.startsWith(`${name} `)) ?? ''

describe.each(['www.umstieg.online', TEST])('CSP auf %s', (host) => {
  it.each(['/', '/eingabe', '/uebersicht', '/weg', '/meldungen', '/bahnhof/berlin-hbf', '/impressum', '/anmelden-hilfe', '/konto/fremd', '/bahnhof/konto', '/assets/x.js'])(
    '%s bleibt streng', (adresse) => {
      const csp = cspFuer(host, adresse)
      expect(csp).toHaveLength(1)
      expect(teil(csp[0]!, 'script-src')).toBe("script-src 'self'")
      expect(teil(csp[0]!, 'style-src')).toBe("style-src 'self'")
      expect(csp[0]).not.toContain('unsafe')
    })

  it.each(['/anmelden', '/konto'])('%s ist nur so weit gelockert, wie Clerk es braucht', (adresse) => {
    const csp = cspFuer(host, adresse)
    expect(csp).toHaveLength(1)
    const c = csp[0]!
    expect(teil(c, 'script-src')).toBe("script-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com")
    expect(c).not.toContain('unsafe-eval')
    expect(teil(c, 'frame-ancestors')).toBe("frame-ancestors 'none'")
    expect(teil(c, 'form-action')).toBe("form-action 'self'")
  })
})

it('nennt Clerks Testinstanz und das Test-Backend nur auf der Testadresse', () => {
  for (const adresse of ['/', '/anmelden']) {
    expect(cspFuer('www.umstieg.online', adresse)[0]).not.toMatch(/clerk\.accounts\.dev|api-test/)
    expect(cspFuer(TEST, adresse)[0]).toMatch(/clerk\.accounts\.dev/)
  }
})
