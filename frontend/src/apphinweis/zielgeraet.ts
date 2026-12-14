/**
 * Wer den Hinweis auf die App sieht (Spec 2026-12-14, Weg C).
 *
 * Nur iPhone, iPad und iPod: Nur dort lässt sich die App laden. Das iPad
 * meldet sich seit iPadOS 13 in Safari als Mac - erkennbar am Touchscreen,
 * den kein Mac hat.
 *
 * In Safari zeigt iOS Apples eigenes App-Banner (Meta-Zeile
 * `apple-itunes-app`); dort klappt die Blase nicht zusätzlich von selbst auf.
 * Andere Browser auf dem iPhone tragen ihr Kürzel (CriOS, FxiOS, EdgiOS,
 * GSA …) in der Kennung - Edge und die Google-App sogar zusätzlich „Version/“
 * wie Safari -, In-App-Browser (Instagram, Facebook) kein „Safari/“.
 *
 * gluehbirne-seiten.js (Bahnhofsseiten, reines JavaScript) wiederholt beide
 * Regeln; gluehbirne-seiten.test.ts prüft dieselben Geräte.
 */
export interface Geraet {
  userAgent: string
  maxTouchPoints: number
}

const ANDERE_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\//

export function istIosGeraet(g: Geraet): boolean {
  if (/iPhone|iPad|iPod/.test(g.userAgent)) return true
  return /Macintosh/.test(g.userAgent) && g.maxTouchPoints > 1
}

export function istSafariAufIos(g: Geraet): boolean {
  return istIosGeraet(g) && /Version\/[\d.]+.*Safari\//.test(g.userAgent) && !ANDERE_BROWSER.test(g.userAgent)
}

export function diesesGeraet(): Geraet {
  try {
    return { userAgent: navigator.userAgent ?? '', maxTouchPoints: navigator.maxTouchPoints ?? 0 }
  } catch {
    return { userAgent: '', maxTouchPoints: 0 }
  }
}
