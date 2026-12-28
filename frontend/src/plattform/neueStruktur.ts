import { istApp } from './istApp'

const MERKER = 'umstieg.ansicht'

/** Ob dies ein Bau der Test-Umgebung ist (test.umstieg.online, TestFlight-Testbau). */
export function istTestumgebung(): boolean {
  return import.meta.env.VITE_UMGEBUNG === 'test'
}

/**
 * Ob die App-Struktur von 2.0 gilt: Leiste mit rotem Plus und Menü (Spec
 * 2026-12-27). In der App immer, auf der Website nie.
 *
 * Nur in der Test-Umgebung zeigt sie `?ansicht=app` auch im Browser - zum
 * Ansehen ohne TestFlight und fuer die Geraetematrix. Gemerkt fuer die
 * Sitzung, weil die Adresse beim ersten Seitenwechsel ersetzt wird;
 * `?ansicht=web` schaltet zurueck.
 */
export function neueStruktur(): boolean {
  if (istApp()) return true
  if (!istTestumgebung()) return false
  try {
    const wunsch = new URLSearchParams(window.location.search).get('ansicht')
    if (wunsch === 'app') window.sessionStorage.setItem(MERKER, 'app')
    if (wunsch === 'web') window.sessionStorage.removeItem(MERKER)
    return window.sessionStorage.getItem(MERKER) === 'app'
  } catch {
    return false
  }
}
