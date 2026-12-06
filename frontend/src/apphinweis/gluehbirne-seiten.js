// Glühbirne auf den vorgerenderten Bahnhofsseiten (Julian, 06.12.2026).
//
// Das Markup steht fertig im HTML (GluehbirneStatisch.tsx); dieses Skript
// macht es antippbar - dasselbe Verhalten wie Gluehbirne.tsx in der Eingabe:
// Antippen öffnet die Sprechblase, erneutes Antippen schließt sie; danach
// ist die Birne 20 % kleiner und leuchtet nicht mehr, auch beim nächsten
// Besuch (localStorage `umstieg.appHinweis` = „gesehen“, erst nach dem
// Schließen - derselbe Eintrag wie in der Eingabe, siehe apphinweis/texte.ts).
//
// Als eigene Datei unter /assets/, weil die CSP kein Inline-Skript erlaubt
// (script-src 'self'). Kein Inline-Stil: Aussehen in gluehbirne.css.
;(() => {
  const SCHLUESSEL = 'umstieg.appHinweis'
  const knopf = document.querySelector('.gluehbirne-knopf')
  if (!knopf) return
  const blase = document.getElementById(knopf.getAttribute('aria-controls') || '')
  if (!blase) return

  try {
    if (localStorage.getItem(SCHLUESSEL) === 'gesehen') knopf.dataset.zustand = 'gesehen'
  } catch {
    // Speicher gesperrt (privates Fenster): Sie leuchtet eben.
  }

  knopf.addEventListener('click', () => {
    const offen = !blase.hidden
    blase.hidden = offen
    knopf.setAttribute('aria-expanded', String(!offen))
    if (offen && knopf.dataset.zustand !== 'gesehen') {
      knopf.dataset.zustand = 'gesehen'
      try {
        localStorage.setItem(SCHLUESSEL, 'gesehen')
      } catch {
        // gesperrt: beim nächsten Besuch leuchtet sie wieder
      }
    }
  })
})()
