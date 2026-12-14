// Glühbirne auf den vorgerenderten Bahnhofsseiten (Julian, 06.12.2026;
// seit 14.12.2026 Spec 2026-12-14, Weg C).
//
// Das Markup steht fertig und versteckt im HTML (GluehbirneStatisch.tsx);
// dieses Skript zeigt es nur auf iPhone und iPad außerhalb von Safari (dort
// steht Apples eigenes Banner) und macht es bedienbar - dasselbe Verhalten
// wie Gluehbirne.tsx in der Eingabe:
// - die Blase klappt beim Laden auf;
// - × , Esc oder Tippen auf die offene Birne lassen beides für die Sitzung
//   verschwinden (sessionStorage `umstieg.appHinweis` = „geschlossen“,
//   derselbe Eintrag wie in der Eingabe, siehe apphinweis/texte.ts);
// - den alten localStorage-Eintrag „gesehen“ löscht es.
// Die Geräteregeln wiederholen apphinweis/zielgeraet.ts; der Test
// gluehbirne-seiten.test.ts prüft beide gegen dieselben Geräte.
//
// Als eigene Datei unter /assets/, weil die CSP kein Inline-Skript erlaubt
// (script-src 'self'). Kein Inline-Stil: Aussehen in gluehbirne.css.
;(() => {
  const SCHLUESSEL = 'umstieg.appHinweis'
  const GESCHLOSSEN = 'geschlossen'

  try {
    localStorage.removeItem(SCHLUESSEL)
  } catch {
    // gesperrt - dann liegt dort auch nichts
  }

  const knopf = document.querySelector('.gluehbirne-knopf')
  if (!knopf) return
  const blase = document.getElementById(knopf.getAttribute('aria-controls') || '')
  if (!blase) return

  const ua = navigator.userAgent || ''
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1)
  if (!ios) return
  // In Safari steht Apples Banner - dort keine Glühbirne (Julian, 14.12.2026).
  const safari =
    /Version\/[\d.]+.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\//.test(ua)
  if (safari) return

  try {
    if (sessionStorage.getItem(SCHLUESSEL) === GESCHLOSSEN) return
  } catch {
    // gesperrt: Sie erscheint eben.
  }

  const zeige = (offen) => {
    blase.hidden = !offen
    knopf.setAttribute('aria-expanded', String(offen))
  }

  const taste = (e) => {
    if (e.key === 'Escape' && !blase.hidden) schliesse()
  }

  function schliesse() {
    knopf.hidden = true
    blase.hidden = true
    document.removeEventListener('keydown', taste)
    try {
      sessionStorage.setItem(SCHLUESSEL, GESCHLOSSEN)
    } catch {
      // gesperrt: beim nächsten Laden kommt sie wieder
    }
  }

  knopf.hidden = false
  knopf.addEventListener('click', () => (blase.hidden ? zeige(true) : schliesse()))
  const zu = blase.querySelector('.gluehbirne-zu')
  if (zu) zu.addEventListener('click', schliesse)
  document.addEventListener('keydown', taste)
  zeige(true)
})()
