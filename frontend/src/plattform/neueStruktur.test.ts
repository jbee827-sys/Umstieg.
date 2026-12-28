import { afterEach, describe, expect, it, vi } from 'vitest'
import { neueStruktur } from './neueStruktur'

const nativ = vi.hoisted(() => ({ wert: false }))
vi.mock('./istApp', () => ({ istApp: () => nativ.wert }))

afterEach(() => {
  nativ.wert = false
  vi.unstubAllEnvs()
  sessionStorage.clear()
  history.replaceState(null, '', '/')
})

describe('neueStruktur', () => {
  it('gilt in der App', () => {
    nativ.wert = true
    expect(neueStruktur()).toBe(true)
  })

  it('gilt auf der Website nie - auch nicht mit ?ansicht=app', () => {
    history.replaceState(null, '', '/?ansicht=app')
    expect(neueStruktur()).toBe(false)
    expect(sessionStorage.length).toBe(0)
  })

  it('laesst sich in der Test-Umgebung ein- und ausschalten und merkt es sich', () => {
    vi.stubEnv('VITE_UMGEBUNG', 'test')
    expect(neueStruktur()).toBe(false)
    history.replaceState(null, '', '/?ansicht=app')
    expect(neueStruktur()).toBe(true)
    history.replaceState(null, '', '/weg')
    expect(neueStruktur()).toBe(true)
    history.replaceState(null, '', '/?ansicht=web')
    expect(neueStruktur()).toBe(false)
  })
})
