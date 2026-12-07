/**
 * Sicherheitsköpfe für jede Antwort des Backends (Sicherheitskonzept V2.0.0,
 * Lücke L2, 07.12.2026).
 *
 * Das Backend liefert nur JSON und den Live-Strom - nichts, was ein Browser
 * als Seite darstellen oder einbetten soll. Deshalb die strengste Form:
 * CSP `default-src 'none'`, kein Einrahmen, kein Raten des Inhaltstyps, kein
 * Referrer. HSTS gilt für umstieg-backend.fly.dev, das ohnehin nur über HTTPS
 * erreichbar ist.
 *
 * Gesetzt in `app.ts` über einen `onSend`-Haken - und von Hand im Live-Strom
 * (`routes/live.ts`), der seine Köpfe nach `reply.hijack()` selbst schreibt.
 * `Cross-Origin-Resource-Policy` bewusst nicht: Fotos (Version 2.0) werden von
 * der Website aus eingebunden; das kommt mit `/api/foto`.
 */
export const SICHERHEITSKOEPFE: Readonly<Record<string, string>> = Object.freeze({
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
});

export type PfadKlasse = 'konfiguration' | 'skript' | 'verwaltung' | 'sonstiges';

/**
 * Wonach ein unbekannter Aufruf sucht - grob, für das Sicherheitsprotokoll.
 *
 * Gemeldet wird nur die Klasse, nie der Pfad: Er ist Eingabe des Aufrufers
 * und kann alles enthalten, auch Koordinaten oder Namen.
 */
export function klasseUnbekannterPfad(url: string): PfadKlasse {
  const pfad = url.split('?')[0].toLowerCase();
  const abschnitte = pfad.split('/').filter(Boolean);
  if (abschnitte.some((a) => a.startsWith('.'))) return 'konfiguration';
  if (/\.(php\d?|aspx?|jsp|cgi|pl)$/.test(pfad)) return 'skript';
  if (/\/(admin|administrator|wp-admin|wp-login|phpmyadmin|pma|server-status|console|actuator|manager)(\/|$|\.)/.test(pfad)) {
    return 'verwaltung';
  }
  if (/\.(json|ya?ml|ini|conf|config|env|bak|old|sql|zip|tar|gz|7z|rar|log|key|pem)$/.test(pfad)) return 'konfiguration';
  return 'sonstiges';
}
