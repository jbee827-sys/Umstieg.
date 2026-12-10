/**
 * Gemeinsame Angaben der Glühbirne (Hinweis auf die App) - für die Eingabe
 * (Gluehbirne.tsx) und die Bahnhofsseiten (GluehbirneStatisch.tsx mit
 * gluehbirne-seiten.js). gluehbirne-seiten.js ist reines JavaScript und kann
 * nichts importieren; es nennt Schlüssel und Wert deshalb selbst, der Test
 * gluehbirne-seiten.test.ts hält beide gleich.
 */
export const SCHLUESSEL = 'umstieg.appHinweis'
export const KNOPF_NAME = 'Neu: Umstieg als App'

/** Eintrag der App im deutschen App Store (Julian, 10.12.2026). */
export const APP_STORE_URL = 'https://apps.apple.com/de/app/umstieg/id6829508658'

/** Das Wort, in dem der Link zum App Store steckt, und der Rest des Satzes. */
export const LINK_WORT = 'Umstieg'
export const HINWEIS_REST = ' gibt es jetzt auch als App im AppStore'
export const HINWEIS = LINK_WORT + HINWEIS_REST
