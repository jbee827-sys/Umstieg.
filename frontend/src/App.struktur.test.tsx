import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

/** Die App-Struktur von 2.0 gegen die Website (Spec 2026-12-27). */
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('kein Netz'))))
  history.replaceState(null, '', '/eingabe')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  sessionStorage.clear()
  localStorage.clear()
})

function zeigeApp() {
  vi.stubEnv('VITE_UMGEBUNG', 'test')
  sessionStorage.setItem('umstieg.ansicht', 'app')
  return render(<App />)
}

describe('App-Struktur', () => {
  it('hat Plus und Menü; Einstellungen, Melden, Fusszeile und „i“ stehen nicht mehr in der Eingabe', () => {
    const { container } = zeigeApp()
    expect(screen.getByRole('button', { name: 'Neuer Umstieg' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Menü öffnen' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Umstieg starten' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Übersicht, nicht verfügbar, erst Umstieg starten' })).toBeTruthy()
    for (const weg of ['details.einstellungen', '.etwas-melden-einstieg', '.fusszeile', '.tour-knopf']) {
      expect(container.querySelector(weg), weg).toBeNull()
    }
  })

  it('laesst die Website, wie sie ist', async () => {
    const { container } = render(<App />)
    expect(screen.queryByRole('button', { name: 'Neuer Umstieg' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Menü öffnen' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Eingabe' })).toBeTruthy()
    for (const da of ['details.einstellungen', '.etwas-melden-einstieg', '.fusszeile', '.tour-knopf']) {
      expect(container.querySelector(da), da).not.toBeNull()
    }
    await userEvent.click(screen.getByRole('button', { name: 'Langsam / Gepäck', hidden: true }))
    expect(localStorage.getItem('umstieg.gehtempo')).toBeNull()
  })
})
