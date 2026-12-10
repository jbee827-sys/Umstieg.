import './testband.css'

/**
 * Schmales Band oben: „Testumgebung – nicht die echte App“. Nur in Bauten mit
 * VITE_UMGEBUNG=test – auf der Testadresse (Vercel, Zweig feat/community) und
 * in TestFlight-Testbauten (`npm run build:app-test`). Konzept
 * V2.0.0/10-test-umgebung.md, Tor B.
 *
 * Gelesen beim Zeichnen, nicht beim Laden des Moduls, damit Tests die
 * Umgebung umstellen können.
 */
export function Testband() {
  if (import.meta.env.VITE_UMGEBUNG !== 'test') return null
  return (
    <div className="testband" role="status">
      Testumgebung – nicht die echte App
    </div>
  )
}
