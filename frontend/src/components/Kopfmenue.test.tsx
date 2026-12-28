import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ladeGehtempo } from '../einstellungen/gehtempo'
import { Kopfmenue } from './Kopfmenue'

beforeEach(() => {
  // jsdom zeigt <dialog>, kennt aber showModal/close nicht in jeder Fassung.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  localStorage.clear()
  history.replaceState(null, '', '/')
})

async function oeffne(onEinfuehrung = () => {}) {
  render(<Kopfmenue onEinfuehrung={onEinfuehrung} />)
  await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
  return within(screen.getByRole('dialog'))
}

describe('Kopfmenue', () => {
  it('zeigt ausserhalb der Test-Umgebung nur, was es schon gibt', async () => {
    const m = await oeffne()
    expect(m.getAllByRole('button').map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual([
      'Menü schließen', 'Einstellungen', 'Etwas melden', 'Einführung ansehen', 'Datenschutz', 'Impressum', 'Daten',
    ])
  })

  it.each(['Beitrag erstellen', 'Beiträge ansehen', 'Community-Regeln', 'Anmelden'])('zeigt „%s“ nur in der Test-Umgebung, als „in Arbeit“', async (name) => {
    vi.stubEnv('VITE_UMGEBUNG', 'test')
    const m = await oeffne()
    await userEvent.click(m.getByRole('button', { name }))
    expect(m.getByText(/Noch in Arbeit/)).toBeTruthy()
    await userEvent.click(m.getByRole('button', { name: 'Zurück zum Menü' }))
    expect(m.getByRole('button', { name })).toBeTruthy()
  })

  it('merkt sich das Gehtempo', async () => {
    const m = await oeffne()
    await userEvent.click(m.getByRole('button', { name: 'Einstellungen' }))
    await userEvent.click(m.getByRole('button', { name: 'Langsam / Gepäck' }))
    expect(m.getByRole('button', { name: 'Langsam / Gepäck' }).getAttribute('aria-pressed')).toBe('true')
    expect(ladeGehtempo()).toBe('langsam')
  })

  it('schliesst und gibt den Fokus zurueck', async () => {
    const m = await oeffne()
    await userEvent.click(m.getByRole('button', { name: 'Menü schließen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menü öffnen' }))
  })

  it('oeffnet „Etwas melden“, eine Rechtsseite und die Einfuehrung - das Menü ist dann zu', async () => {
    const tour = vi.fn()
    const m = await oeffne(tour)
    await userEvent.click(m.getByRole('button', { name: 'Etwas melden' }))
    expect(screen.getByRole('dialog', { name: 'Etwas melden' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Impressum' }))
    expect(location.pathname).toBe('/impressum')
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Menü öffnen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Einführung ansehen' }))
    expect(tour).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
