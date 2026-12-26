import { defineConfig } from '@playwright/test'

/**
 * Geraetematrix (Konzept V2.0.0/11, Abschnitt 3.6): misst die echte App im
 * echten Browser. jsdom rechnet kein Layout - die springende Leiste vom
 * 23.12.2026 fiel deshalb keinem Test auf.
 *
 * Laeuft gegen `dist`: vorher `npm run build`. WebKit steht dabei fuer Safari
 * und die iOS-App, Chromium fuer den Rest.
 */
const GROESSEN = {
  'iphone-se': [320, 568],
  iphone: [393, 852],
  'iphone-quer': [852, 393],
  'ipad-11-hoch': [834, 1194],
  'ipad-11-quer': [1194, 834],
  'ipad-13-hoch': [1024, 1366],
  'ipad-13-quer': [1366, 1024],
  desktop: [1440, 900],
} as const

const PORT = 4183

export default defineConfig({
  testDir: './geraetematrix',
  outputDir: './.playwright/ergebnisse',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    // Gemessen wird die Endlage, nicht der Seitenuebergang.
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
  },
  projects: (['chromium', 'webkit'] as const).flatMap((browserName) =>
    Object.entries(GROESSEN).map(([name, [width, height]]) => ({
      name: `${browserName}-${name}`,
      use: { browserName, viewport: { width, height } },
    })),
  ),
  webServer: {
    command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
})
