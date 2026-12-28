import { useState } from 'react'
import { setzeEinwilligung, useEinwilligung } from '../analytik/einwilligung'
import type { Gehprofil } from '../api/typen'
import { neueStruktur } from '../plattform/neueStruktur'
import { istApp } from '../plattform/istApp'
import { ladeDarstellung, waehleDarstellung, type Darstellung } from './darstellung'

const PROFILE: { wert: Gehprofil; label: string }[] = [
  { wert: 'zuegig', label: 'Zügig' },
  { wert: 'normal', label: 'Normal' },
  { wert: 'langsam', label: 'Langsam / Gepäck' },
]

const DARSTELLUNGEN: { wert: Darstellung; label: string }[] = [
  { wert: 'system', label: 'System' },
  { wert: 'hell', label: 'Hell' },
  { wert: 'dunkel', label: 'Dunkel' },
]

interface EinstellungenProps {
  profil: Gehprofil
  onProfil: (p: Gehprofil) => void
}

/**
 * Die Einstellungen selbst - auf der Website im Aufklapper der Eingabe, in
 * der App im Menü (Spec 2026-12-27).
 */
export function Einstellungen({ profil, onProfil }: EinstellungenProps) {
  // Keine Reiseangabe, sondern eine Geraeteeinstellung: Sie steht nicht im
  // Entwurf, sondern im eigenen Speicher (einstellungen/darstellung.ts).
  const [darstellung, setDarstellung] = useState<Darstellung>(ladeDarstellung)
  const einwilligung = useEinwilligung()
  return (
    <>
      <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="feld">
        <label>Gehtempo</label>
        <div className="wahl-gruppe" role="group" aria-label="Gehtempo">
          {PROFILE.map((p) => (
            <button key={p.wert} type="button" className="wahl-knopf" aria-pressed={profil === p.wert} onClick={() => onProfil(p.wert)}>
              {p.label}
            </button>
          ))}
        </div>
        {neueStruktur() && <p className="feld-hilfe">Gilt ab dem nächsten Umstieg, den du startest.</p>}
      </fieldset>
      <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="feld">
        <label>Darstellung</label>
        <div className="wahl-gruppe" role="group" aria-label="Darstellung">
          {DARSTELLUNGEN.map((d) => (
            <button
              key={d.wert}
              type="button"
              className="wahl-knopf"
              aria-pressed={darstellung === d.wert}
              onClick={() => {
                waehleDarstellung(d.wert)
                setDarstellung(d.wert)
              }}
            >
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>
      {/* Widerruf der Nutzungszaehlung - nur in der App, wo sie gefragt
          wird (analytik/einwilligung.ts). */}
      {istApp() && (
        <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="feld">
          <label>Anonyme Nutzungszählung</label>
          <div className="wahl-gruppe" role="group" aria-label="Anonyme Nutzungszählung">
            {(['ja', 'nein'] as const).map((wert) => (
              <button key={wert} type="button" className="wahl-knopf" aria-pressed={einwilligung === wert} onClick={() => setzeEinwilligung(wert)}>
                {wert === 'ja' ? 'Erlaubt' : 'Aus'}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </>
  )
}
