import { describe, expect, it } from 'vitest'
import { istIosGeraet, istSafariAufIos, type Geraet } from './zielgeraet'
import { UA } from '../testhilfen/geraete'

/**
 * Wer den Hinweis auf die App sieht (Spec 2026-12-14, Weg C): nur iPhone,
 * iPad und iPod - nur dort lässt sich die App laden. In Safari erscheint
 * stattdessen Apples eigenes Banner, deshalb klappt die Blase dort nicht
 * von selbst auf.
 */
const g = (userAgent: string, maxTouchPoints = 0): Geraet => ({ userAgent, maxTouchPoints })

describe('istIosGeraet', () => {
  it.each([
    ['iPhone mit Safari', g(UA.iphoneSafari, 5)],
    ['iPhone mit Chrome', g(UA.iphoneChrome, 5)],
    ['iPhone im Instagram-Browser', g(UA.iphoneInstagram, 5)],
    ['iPad, das sich als Mac meldet', g(UA.ipadAlsMac, 5)],
  ])('erkennt %s', (_name, geraet) => {
    expect(istIosGeraet(geraet)).toBe(true)
  })

  it.each([
    ['Mac mit Safari (ohne Touch)', g(UA.ipadAlsMac, 0)],
    ['Android mit Chrome', g(UA.androidChrome, 5)],
    ['Windows mit Chrome', g(UA.windowsChrome, 0)],
    ['leere Kennung', g('', 0)],
  ])('schließt %s aus', (_name, geraet) => {
    expect(istIosGeraet(geraet)).toBe(false)
  })
})

describe('istSafariAufIos', () => {
  it('erkennt Safari auf dem iPhone und auf dem iPad', () => {
    expect(istSafariAufIos(g(UA.iphoneSafari, 5))).toBe(true)
    expect(istSafariAufIos(g(UA.ipadAlsMac, 5))).toBe(true)
  })

  it.each([
    ['Chrome', UA.iphoneChrome],
    ['Firefox', UA.iphoneFirefox],
    ['Edge (trägt „Version/“ wie Safari)', UA.iphoneEdge],
    ['die Google-App (trägt „Version/“ wie Safari)', UA.iphoneGoogleApp],
    ['Instagram', UA.iphoneInstagram],
  ])('zählt %s auf dem iPhone nicht als Safari', (_name, ua) => {
    expect(istSafariAufIos(g(ua, 5))).toBe(false)
  })

  it('zählt Safari auf dem Mac nicht mit - das ist kein iOS-Gerät', () => {
    expect(istSafariAufIos(g(UA.ipadAlsMac, 0))).toBe(false)
  })
})
