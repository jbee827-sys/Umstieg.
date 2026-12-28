import { useSyncExternalStore } from 'react'
import type { Gehprofil } from '../api/typen'

/**
 * Das Gehtempo als gemerkte Einstellung - nur in der App-Struktur von 2.0
 * (Spec 2026-12-27). Dort steht es im Menü statt in der Eingabe und gilt fuer
 * jeden Umstieg. Auf der Website gehoert es weiter zur Eingabe und endet mit
 * dem Tab (sitzung/eingabespeicher.ts).
 */
const SCHLUESSEL = 'umstieg.gehtempo'
const WERTE = new Set<unknown>(['zuegig', 'normal', 'langsam'])
const zuhoerer = new Set<() => void>()
let ohneSpeicher: Gehprofil = 'normal'

export function ladeGehtempo(): Gehprofil {
  try {
    const wert = window.localStorage.getItem(SCHLUESSEL)
    return WERTE.has(wert) ? (wert as Gehprofil) : ohneSpeicher
  } catch {
    return ohneSpeicher
  }
}

export function waehleGehtempo(wert: Gehprofil): void {
  ohneSpeicher = wert
  try {
    window.localStorage.setItem(SCHLUESSEL, wert)
  } catch {
    // Kein Speicher - die Wahl gilt bis zum Neustart.
  }
  for (const z of zuhoerer) z()
}

function abonniere(z: () => void): () => void {
  zuhoerer.add(z)
  return () => zuhoerer.delete(z)
}

export function useGehtempo(): Gehprofil {
  return useSyncExternalStore(abonniere, ladeGehtempo)
}
