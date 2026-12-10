import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Die Tests laufen immer in deutscher Ortszeit - auf jedem Rechner und in
// GitHub Actions, dessen Ubuntu-Laeufer auf UTC stehen.
//
// Die DB-Tafel fuehrt nur „HH:MM“ in deutscher Ortszeit; die Tafelauswahl
// (api/tafelauswahl.ts) und die Ampel lesen diese Zeichenkette mit der
// LOKALEN Uhr. Die Tests bauen ihre Tafelzeilen mit `uhrzeit()` (fest
// Europe/Berlin). Unter UTC lag der Zug dadurch eine Stunde weiter weg als
// gedacht, fiel aus dem 45-Minuten-Fenster, und „Prüfung“ scheiterte seit dem
// 09.12.2026 bei jedem Lauf an drei Tests in Eingabe.test.tsx. Lokal fiel das
// nie auf, und der iOS-Bau setzt TZ selbst (ios.yml).
//
// Hier statt im Workflow, damit `npm test` ueberall gleich rechnet. Node liest
// TZ bei jeder Zuweisung neu; die Testprozesse erben den Wert.
process.env.TZ = 'Europe/Berlin'

export default defineConfig({
  plugins: [react()],
  test: {
    // .tsx muss mit hinein, sonst findet vitest keine Komponententests.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
