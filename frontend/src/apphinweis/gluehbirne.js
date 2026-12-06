// Hinweis auf die App: eine Glühbirne oben rechts, über jeder Seite
// (Entwurf vom 06.12.2026, Design-Leinwand „Umstieg – App-Store-Glühbirne“).
//
// - Neu: Die Linien leuchten und glimmen.
// - Antippen öffnet die Sprechblase, erneutes Antippen schließt sie.
// - Nach dem Schließen ist die Birne 20 % kleiner und leuchtet nicht mehr -
//   auch beim nächsten Besuch. Dafür liegt im localStorage das Wort
//   „gesehen“ (Datenschutzerklärung, „Der Hinweis auf die App“). Vorher
//   liegt dort nichts.
//
// Reines JavaScript ohne React: Dieselbe Datei läuft in der App (main.tsx,
// nach markiereApp) und auf den vorgerenderten Bahnhofsseiten, die nur
// Skripte aus /assets/ laden dürfen (CSP: script-src 'self'). Kein
// Inline-Stil - alles Aussehen steht in gluehbirne.css.
;(() => {
  const SCHLUESSEL = 'umstieg.appHinweis'
  const SVG = 'http://www.w3.org/2000/svg'
  // Gezeichnet nach der Vorlage vom 06.12.2026, nicht übernommen.
  const STRAHLEN = [
    'M16 1.4v2.4',
    'M9.3 6.3L7.6 4.6',
    'M22.7 6.3l1.7-1.7',
    'M6.4 13H4',
    'M25.6 13H28',
    'M9.3 19.7l-1.7 1.7',
    'M22.7 19.7l1.7 1.7',
  ]
  const BIRNE = [
    'M12.6 21.2C12.6 19.6 11.9 18.2 11 17A6.4 6.4 0 1 1 21 17C20.1 18.2 19.4 19.6 19.4 21.2Z',
    'M18.3 9.5a4.3 4.3 0 0 1 2 3.1',
    'M12.8 23.4h6.4',
    'M13.3 25.5h5.4',
    'M14.2 27.5c.8 1.2 2.8 1.2 3.6 0',
  ]

  function gesehen() {
    try {
      return localStorage.getItem(SCHLUESSEL) === 'gesehen'
    } catch {
      return false
    }
  }

  function merke() {
    try {
      localStorage.setItem(SCHLUESSEL, 'gesehen')
    } catch {
      // Speicher gesperrt (privates Fenster): Dann leuchtet sie beim
      // nächsten Besuch eben wieder.
    }
  }

  function pfad(d) {
    const p = document.createElementNS(SVG, 'path')
    p.setAttribute('d', d)
    return p
  }

  function symbol() {
    const svg = document.createElementNS(SVG, 'svg')
    svg.setAttribute('viewBox', '0 0 32 32')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '2.2')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')
    const strahlen = document.createElementNS(SVG, 'g')
    strahlen.setAttribute('class', 'gluehbirne-strahlen')
    for (const d of STRAHLEN) strahlen.appendChild(pfad(d))
    svg.appendChild(strahlen)
    for (const d of BIRNE) svg.appendChild(pfad(d))
    return svg
  }

  function baue() {
    if (document.documentElement.classList.contains('ist-app')) return
    if (document.querySelector('.gluehbirne')) return

    const huelle = document.createElement('div')
    huelle.className = 'gluehbirne'
    const spalte = document.createElement('div')
    spalte.className = 'gluehbirne-spalte'

    const knopf = document.createElement('button')
    knopf.type = 'button'
    knopf.className = 'gluehbirne-knopf'
    knopf.setAttribute('aria-label', 'Neu: Umstieg als App')
    knopf.setAttribute('aria-expanded', 'false')
    knopf.setAttribute('aria-controls', 'gluehbirne-blase')
    knopf.dataset.zustand = gesehen() ? 'gesehen' : 'neu'
    knopf.appendChild(symbol())

    const blase = document.createElement('div')
    blase.className = 'gluehbirne-blase'
    blase.id = 'gluehbirne-blase'
    blase.hidden = true
    const text = document.createElement('p')
    text.textContent = 'Umstieg gibt es jetzt auch als App im AppStore'
    blase.appendChild(text)

    knopf.addEventListener('click', () => {
      const offen = !blase.hidden
      blase.hidden = offen
      knopf.setAttribute('aria-expanded', String(!offen))
      if (offen && knopf.dataset.zustand !== 'gesehen') {
        knopf.dataset.zustand = 'gesehen'
        merke()
      }
    })

    spalte.appendChild(knopf)
    spalte.appendChild(blase)
    huelle.appendChild(spalte)
    document.body.appendChild(huelle)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baue)
  else baue()
})()
