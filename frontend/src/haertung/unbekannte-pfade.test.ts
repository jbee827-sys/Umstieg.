import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { PFAD } from '../navigation/adressen'

/**
 * Sicherheitskonzept V2.0.0, Lücke L1 (07.12.2026): Die Website antwortete auf
 * JEDEN Pfad mit 200 und der Startseite - `/.env`, `/admin`, `/.git/config`
 * eingeschlossen (`vercel.json`: `/(.*)` → `/index.html`). Preisgegeben wurde
 * nichts, aber Scanner werten 200 als Treffer und bohren weiter.
 *
 * Seitdem leitet `vercel.json` nur die Bildschirme der App auf die App um
 * (`navigation/adressen.ts`). Rechts- und Bahnhofsseiten sind echte Dateien
 * und brauchen keine Umleitung; alles andere bekommt `404.html`.
 *
 * Wie `csp.test.ts` prüft der Test die Konfigurationsdatei selbst - Vercel
 * hat keinen eigenen Server, den man befragen könnte.
 */
const hier = dirname(fileURLToPath(import.meta.url))
const config = JSON.parse(readFileSync(resolve(hier, '../../../vercel.json'), 'utf-8')) as {
  rewrites?: { source: string; destination: string }[]
}
const umleitungen = config.rewrites ?? []

/**
 * Vercel-Quellmuster in einen regulären Ausdruck - nur so weit, wie diese
 * Datei es nutzt: wörtliche Pfade und Gruppen „(a|b)“. Alles andere (`:name`,
 * `*`) lehnt der Test ab, damit kein Fang-alles-Muster unbemerkt zurückkommt.
 */
function alsAusdruck(quelle: string): RegExp {
  if (/[:*]/.test(quelle)) throw new Error(`Muster nicht erlaubt: ${quelle}`)
  return new RegExp(`^${quelle.replace(/\./g, '\\.')}$`)
}

const trifft = (pfad: string) => umleitungen.some((u) => alsAusdruck(u.source).test(pfad))

describe('Unbekannte Pfade auf der Website (Sicherheitskonzept L1)', () => {
  it('leitet jeden Bildschirm der App auf die App um', () => {
    for (const pfad of Object.values(PFAD)) {
      const treffer = umleitungen.find((u) => alsAusdruck(u.source).test(pfad))
      expect(treffer?.destination, pfad).toBe('/index.html')
    }
  })

  // Konzept Nutzergewinnung: Ein Bahnhof ohne eigene Seite landet in der App.
  it('leitet Bahnhofsadressen ohne eigene Seite auf die App um', () => {
    expect(trifft('/bahnhof/kleinstadt-west')).toBe(true)
  })

  it('hat kein Fang-alles-Muster mehr', () => {
    for (const u of umleitungen) {
      expect(u.source).not.toMatch(/\(\.\*\)|\.\*|:[a-z]+\*/i)
    }
  })

  it.each([
    '/.env',
    '/.env.local',
    '/.git/config',
    '/admin',
    '/admin/login',
    '/wp-login.php',
    '/wp-admin/',
    '/phpmyadmin',
    '/server-status',
    '/backup.zip',
    '/.DS_Store',
    '/config.json',
    '/eingabe/../.env',
    '/vorfuehrung/uebersicht',
    '/bahnhof/.env',
    '/bahnhof/../admin',
    '/bahnhof/x.php',
    '/bahnhof/a/b',
  ])('leitet %s nicht auf die App um', (pfad) => {
    expect(trifft(pfad)).toBe(false)
  })

  it('liefert eine eigene 404-Seite ohne Skript und ohne Inline-Stil (CSP)', () => {
    const datei = resolve(hier, '../../public/404.html')
    expect(existsSync(datei)).toBe(true)
    const html = readFileSync(datei, 'utf-8')
    expect(html).toContain('<html lang="de">')
    expect(html).toContain('href="/"')
    expect(html).not.toMatch(/<script|\sstyle=|<style/)
    expect(html).toMatch(/<meta name="robots" content="noindex"/)
  })
})
