import { existsSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { appHtml, cspAusVercel } from './src/plattform/appHtml.ts'

// Geolocation braucht einen sicheren Kontext. Liegen lokale Zertifikate
// vor (mkcert, siehe README), laeuft der Dev-Server ueber HTTPS – nur so
// ist das Standort-Feature auf einem echten Mobilgeraet testbar.
const zertifikat = existsSync('.cert/key.pem')
  ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') }
  : undefined

/**
 * Die iOS-App (`npm run build:app`, Modus `app`) spricht immer mit dem
 * Backend auf Fly: Sie hat keinen Vite-Proxy und kein Vercel davor. Fest
 * eingetragen, nicht aus der Umgebung - ein App-Build ohne Backend-Adresse
 * waere eine App, die nichts findet.
 */
const APP_API_BASIS = 'https://umstieg-backend.fly.dev'

/**
 * TestFlight-Testbau (`npm run build:app-test`, Modus `app-test`, Konzept
 * V2.0.0/10-test-umgebung.md): Test-Backend, Testband und die CSP der
 * Testadresse aus vercel.json. Nur aus dem Zweig feat/community bauen.
 */
const APP_TEST_API_BASIS = 'https://api-test.umstieg.online'
const TESTADRESSE = 'test.umstieg.online'

/** CSP als <meta>, sichere Raender, kein Vortext - siehe src/plattform/appHtml.ts. */
function appSeite(host?: string): Plugin {
  const csp = cspAusVercel(JSON.parse(readFileSync('../vercel.json', 'utf8')), host)
  return {
    name: 'umstieg-app-seite',
    transformIndexHtml: { order: 'pre', handler: (html) => appHtml(html, csp) },
  }
}

export default defineConfig(({ mode }) => {
  const test = mode === 'app-test'
  const app = mode === 'app' || test
  return {
    plugins: app ? [react(), appSeite(test ? TESTADRESSE : undefined)] : [react()],
    // Eigenes Ausgabeverzeichnis: Ein Web-Build (`dist`, mit vorgerenderten
    // Seiten und Vercel-Messung) soll nie versehentlich ins App-Paket geraten.
    ...(app && {
      define: {
        'import.meta.env.VITE_API_BASE': JSON.stringify(test ? APP_TEST_API_BASIS : APP_API_BASIS),
        'import.meta.env.VITE_UMGEBUNG': JSON.stringify(test ? 'test' : ''),
      },
      build: { outDir: 'dist-app' },
    }),
    // Geraetematrix der App-Struktur: ein Web-Bau, der `?ansicht=app` kennt
    // (src/plattform/neueStruktur.ts). Wird nie ausgeliefert.
    ...(mode === 'geraete' && {
      define: { 'import.meta.env.VITE_UMGEBUNG': JSON.stringify('test') },
      build: { outDir: 'dist-geraete' },
    }),
    server: {
      https: zertifikat,
      host: true,
      // Alle API-Aufrufe gehen ans Fastify-Backend – das Frontend spricht nie
      // direkt mit Overpass/DB-APIs (Fairness- und Schlüsselschutz-Prinzip).
      proxy: {
        '/api': 'http://localhost:3001',
      },
    },
  }
})
