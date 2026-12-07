import type { MailInhalt } from './meldung.js';
import type { Sicherheitsereignis } from './sicherheitsprotokoll.js';

/**
 * Alarm per E-Mail bei gehäuften Sicherheitsereignissen (Sicherheitskonzept
 * V2.0.0, Lücke L4, 07.12.2026).
 *
 * Bis dahin standen Ereignisse nur im Fly-Protokoll - ein Angriff fiel erst
 * auf, wenn jemand zufällig hineinsah. Der Wächter zählt je Stunde und
 * schickt EINE zusammengefasste Mail an Julian (`MELDUNG_AN`, derselbe
 * Versand wie „Etwas melden“), sobald eine Ereignisart ihre Schwelle
 * erreicht.
 *
 * Drei Regeln, damit der Alarm nicht selbst zum Problem wird:
 *   1. Höchstens eine Mail je Stunde - sonst füllte ein Angreifer das Postfach.
 *   2. Nur Zahlen je Ereignis und Klasse bzw. Routen-Muster - keine Adresse,
 *      kein Pfad (Zusage der Datenschutzerklärung, `sicherheitsprotokoll.ts`).
 *   3. Ein fehlgeschlagener Versand wird geschluckt - der Alarm darf keine
 *      Anfrage scheitern lassen.
 */
export type Alarmversand = (inhalt: MailInhalt) => Promise<void>;

/** Startwerte je Stunde; Tests und Konfiguration können sie überschreiben. */
export const STANDARD_SCHWELLEN: Readonly<Partial<Record<Sicherheitsereignis, number>>> = Object.freeze({
  'unbekannter-pfad': 200,
  ratelimit: 300,
  'sse-verbindungen': 50,
  'sse-bahnhoefe': 50,
});

const STUNDE_MS = 60 * 60 * 1000;

export class Alarmwaechter {
  private fensterBeginn: number | null = null;
  private readonly zaehler = new Map<string, Map<string, number>>();
  private letzteMail = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly versand: Alarmversand,
    private readonly schwellen: Readonly<Partial<Record<string, number>>> = STANDARD_SCHWELLEN,
    private readonly jetzt: () => number = () => Date.now(),
  ) {}

  zaehle(ereignis: Sicherheitsereignis | string, wo: string): void {
    const nun = this.jetzt();
    if (this.fensterBeginn === null || nun - this.fensterBeginn >= STUNDE_MS) {
      this.fensterBeginn = nun;
      this.zaehler.clear();
    }
    const jeOrt = this.zaehler.get(ereignis) ?? new Map<string, number>();
    jeOrt.set(wo, (jeOrt.get(wo) ?? 0) + 1);
    this.zaehler.set(ereignis, jeOrt);

    const schwelle = this.schwellen[ereignis];
    if (schwelle === undefined || summe(jeOrt) < schwelle) return;
    if (nun - this.letzteMail < STUNDE_MS) return;
    this.letzteMail = nun;
    this.versand(this.zusammenfassung(ereignis)).catch(() => undefined);
  }

  private zusammenfassung(ausloeser: string): MailInhalt {
    const zeilen: string[] = [];
    for (const [ereignis, jeOrt] of this.zaehler) {
      zeilen.push(`${ereignis}: ${summe(jeOrt)}`);
      for (const [wo, n] of [...jeOrt].sort((a, b) => b[1] - a[1])) zeilen.push(`  ${wo}: ${n}`);
    }
    const anzahl = summe(this.zaehler.get(ausloeser)!);
    return {
      betreff: `Umstieg: Sicherheitsalarm – ${anzahl}× ${ausloeser} in der letzten Stunde`,
      text: [
        `Das Backend hat in der laufenden Stunde ungewöhnlich viele Sicherheitsereignisse gezählt.`,
        `Ausgelöst durch: ${ausloeser} (Schwelle ${this.schwellen[ausloeser]} je Stunde).`,
        '',
        ...zeilen,
        '',
        'Gezählt werden nur Ereignis und Klasse bzw. Routen-Muster - keine Adressen, keine Pfade.',
        'Höchstens eine solche Mail je Stunde. Einzelheiten im Fly-Protokoll („Sicherheitsgrenze gegriffen“).',
      ].join('\n'),
    };
  }
}

function summe(jeOrt: Map<string, number>): number {
  let s = 0;
  for (const n of jeOrt.values()) s += n;
  return s;
}
