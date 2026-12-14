/**
 * Gemeinsame Angaben des Hinweises auf die App - für die Eingabe
 * (Gluehbirne.tsx), die Übersicht (AppHinweisReise.tsx) und die
 * Bahnhofsseiten (GluehbirneStatisch.tsx mit gluehbirne-seiten.js).
 * gluehbirne-seiten.js ist reines JavaScript und kann nichts importieren; es
 * nennt Schlüssel und Wert deshalb selbst, der Test gluehbirne-seiten.test.ts
 * hält beide gleich.
 *
 * Seit 14.12.2026 (Spec 2026-12-14, Weg C): nur für iPhone und iPad, Schließen
 * gilt für die Sitzung (`sessionStorage`), der Link steht sichtbar unter dem
 * Satz.
 */

/** `sessionStorage`: „geschlossen“, sobald die Glühbirne geschlossen wurde. Bis 13.12.2026 `localStorage` „gesehen“. */
export const SCHLUESSEL = 'umstieg.appHinweis'
/** `sessionStorage`: „geschlossen“, sobald der Hinweis auf der Übersicht geschlossen wurde. */
export const SCHLUESSEL_REISE = 'umstieg.appHinweisReise'
export const GESCHLOSSEN = 'geschlossen'

export const KNOPF_NAME = 'Neu: Umstieg als App'
export const SCHLIESSEN_NAME = 'Hinweis schließen'

export const HINWEIS = 'Umstieg gibt es jetzt auch als App im App Store.'
export const LINK_TEXT = 'Im App Store ansehen'

export const REISE_TITEL = 'Unterwegs Bescheid bekommen'
export const REISE_TEXT = 'Die App meldet Verspätung, Gleiswechsel und Ausfall auf dem Sperrbildschirm.'
export const REISE_LINK_TEXT = 'Kostenlos im App Store laden'

/** Eintrag der App im deutschen App Store (Julian, 10.12.2026). */
export const APP_STORE_URL = 'https://apps.apple.com/de/app/umstieg/id6829508658'
const APP_ID = '6829508658'

/**
 * Anbieter-Token (`pt`) aus App Store Connect - steht in jedem dort erzeugten
 * Kampagnenlink, ist nicht geheim. Leer = Links ohne Kampagnencode.
 */
export const ANBIETER_TOKEN = ''

/** Wo der Link steht - wird in App Store Connect als Kampagne (`ct`) gezählt. */
export type Stelle = 'gluehbirne' | 'uebersicht'

export function appStoreLink(stelle: Stelle, token: string = ANBIETER_TOKEN): string {
  if (!token) return APP_STORE_URL
  const url = new URL(APP_STORE_URL)
  url.searchParams.set('pt', token)
  url.searchParams.set('ct', stelle)
  url.searchParams.set('mt', '8')
  return url.toString()
}

/** Inhalt der Meta-Zeile `apple-itunes-app` (Apples Banner in Safari). */
export function bannerInhalt(token: string = ANBIETER_TOKEN): string {
  return token ? `app-id=${APP_ID}, affiliate-data=pt=${token}&ct=banner` : `app-id=${APP_ID}`
}
