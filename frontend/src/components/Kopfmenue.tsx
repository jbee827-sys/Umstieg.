import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Einstellungen } from '../einstellungen/Einstellungen'
import { useGehtempo, waehleGehtempo } from '../einstellungen/gehtempo'
import { oeffneRechtsseite, type Rechtsseite } from '../navigation/rechtsseiten'
import { istTestumgebung } from '../plattform/neueStruktur'
import { EtwasMelden } from './EtwasMelden'
import './kopfmenue.css'

interface KopfmenueProps {
  /** Startet die Einfuehrungstour; das Blatt ist dann schon zu. */
  onEinfuehrung: () => void
}

type Ansicht = 'menue' | 'einstellungen' | { inArbeit: string }

/**
 * Das Menü der App (Spec 2026-12-27, Konzept V2.0.0/05 Abschnitt 4): ☰ oben
 * rechts, Blatt von rechts.
 *
 * Eintraege, deren Seite es noch nicht gibt, stehen NUR in der Test-Umgebung
 * da (Julian, 27.12.2026) und sagen, dass sie in Arbeit sind. Wird einer
 * fertig, verliert er sein `inArbeit`.
 */
export function Kopfmenue({ onEinfuehrung }: KopfmenueProps) {
  const [offen, setOffen] = useState(false)
  const [ansicht, setAnsicht] = useState<Ansicht>('menue')
  const [meldenOffen, setMeldenOffen] = useState(false)
  const blatt = useRef<HTMLDialogElement>(null)
  const knopf = useRef<HTMLButtonElement>(null)
  const gehtempo = useGehtempo()
  const zeigeKuenftiges = istTestumgebung()

  useEffect(() => {
    const d = blatt.current
    if (offen && d && !d.open) d.showModal()
  }, [offen])

  function schliesse(danach?: () => void) {
    blatt.current?.close()
    setOffen(false)
    setAnsicht('menue')
    if (danach) danach()
    else knopf.current?.focus()
  }

  const inArbeit = (name: string) => () => setAnsicht({ inArbeit: name })
  const rechtsseite = (seite: Rechtsseite) => () => schliesse(() => oeffneRechtsseite(seite))
  const titel = ansicht === 'menue' ? 'Menü' : ansicht === 'einstellungen' ? 'Einstellungen' : ansicht.inArbeit

  return (
    <div className="kopfmenue-platz">
      <button ref={knopf} type="button" className="kopfmenue-knopf" aria-label="Menü öffnen" aria-haspopup="dialog" onClick={() => setOffen(true)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {offen &&
        createPortal(
          <dialog
            ref={blatt}
            className="kopfmenue"
            aria-labelledby="kopfmenue-titel"
            onCancel={(e) => {
              e.preventDefault()
              schliesse()
            }}
            // Nur der Grund selbst ist das <dialog>-Element; der Inhalt liegt darin.
            onClick={(e) => e.target === e.currentTarget && schliesse()}
          >
            <div className="kopfmenue-inhalt">
              <div className="kopfmenue-kopf">
                {ansicht !== 'menue' && (
                  <button type="button" className="kopfmenue-zeichen" aria-label="Zurück zum Menü" onClick={() => setAnsicht('menue')}>
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M15 5l-7 7 7 7" />
                    </svg>
                  </button>
                )}
                <h2 id="kopfmenue-titel">{titel}</h2>
                <button type="button" className="kopfmenue-zeichen" aria-label="Menü schließen" onClick={() => schliesse()}>
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {ansicht === 'einstellungen' ? (
                <Einstellungen profil={gehtempo} onProfil={waehleGehtempo} />
              ) : ansicht !== 'menue' ? (
                <p className="kopfmenue-arbeit">Noch in Arbeit. „{ansicht.inArbeit}“ kommt mit einem der nächsten Testbauten.</p>
              ) : (
                <>
                  {zeigeKuenftiges && (
                    <>
                      <button type="button" className="kopfmenue-anmelden" onClick={inArbeit('Anmelden')}>
                        Anmelden
                      </button>
                      <button type="button" className="knopf-primaer kopfmenue-erstellen" onClick={inArbeit('Beitrag erstellen')}>
                        Beitrag erstellen
                      </button>
                    </>
                  )}
                  <ul className="kopfmenue-liste">
                    {zeigeKuenftiges && (
                      <li>
                        <button type="button" className="kopfmenue-zeile" onClick={inArbeit('Beiträge ansehen')}>
                          Beiträge ansehen
                        </button>
                      </li>
                    )}
                    <li>
                      <button type="button" className="kopfmenue-zeile" onClick={() => setAnsicht('einstellungen')}>
                        Einstellungen
                      </button>
                    </li>
                    <li>
                      <button type="button" className="kopfmenue-zeile" onClick={() => schliesse(() => setMeldenOffen(true))}>
                        Etwas melden
                      </button>
                    </li>
                    <li>
                      <button type="button" className="kopfmenue-zeile" onClick={() => schliesse(onEinfuehrung)}>
                        Einführung ansehen
                      </button>
                    </li>
                  </ul>
                  <div className="kopfmenue-fuss">
                    <button type="button" onClick={rechtsseite('datenschutz')}>
                      Datenschutz
                    </button>
                    <button type="button" onClick={rechtsseite('impressum')}>
                      Impressum
                    </button>
                    {zeigeKuenftiges && (
                      <button type="button" onClick={inArbeit('Community-Regeln')}>
                        Community-Regeln
                      </button>
                    )}
                    <button type="button" onClick={rechtsseite('daten')}>
                      Daten
                    </button>
                  </div>
                </>
              )}
            </div>
          </dialog>,
          document.body,
        )}
      {meldenOffen && (
        <EtwasMelden
          onSchliessen={() => {
            setMeldenOffen(false)
            knopf.current?.focus()
          }}
        />
      )}
    </div>
  )
}
