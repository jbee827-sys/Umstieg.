import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Mails der Test-Umgebung tragen „[Test]“ im Betreff (11.12.2026): Test- und
 * Produktions-Backend schreiben in dasselbe Postfach, und ein Sicherheitsalarm
 * muss auf einen Blick zeigen, woher er kommt.
 */
const gesendet: Array<{ subject: string }> = [];

vi.mock('nodemailer', () => ({
  default: {
    createTransport: () => ({
      sendMail: async (mail: { subject: string }) => {
        gesendet.push(mail);
      },
    }),
  },
}));

const { erzeugeMailversand, betreffFuerUmgebung } = await import('../src/clients/mailversand.js');

const voll = {
  SMTP_HOST: 'smtp.web.de',
  SMTP_PORT: '587',
  SMTP_USER: 'absender@beispiel.de',
  SMTP_PASS: 'geheim',
  MELDUNG_AN: 'empfaenger@beispiel.de',
};

describe('betreffFuerUmgebung', () => {
  it('setzt „[Test]“ vor den Betreff, wenn UMGEBUNG=test', () => {
    expect(betreffFuerUmgebung('Umstieg: Sicherheitsalarm', { UMGEBUNG: 'test' })).toBe(
      '[Test] Umstieg: Sicherheitsalarm',
    );
  });

  it('erkennt den Wert ohne Rücksicht auf Groß-/Kleinschreibung und Leerzeichen', () => {
    expect(betreffFuerUmgebung('Meldung', { UMGEBUNG: ' Test ' })).toBe('[Test] Meldung');
  });

  it('lässt den Betreff ohne UMGEBUNG und in der Produktion unverändert', () => {
    expect(betreffFuerUmgebung('Meldung', {})).toBe('Meldung');
    expect(betreffFuerUmgebung('Meldung', { UMGEBUNG: 'produktion' })).toBe('Meldung');
  });

  it('setzt die Marke nicht doppelt', () => {
    expect(betreffFuerUmgebung('[Test] Meldung', { UMGEBUNG: 'test' })).toBe('[Test] Meldung');
  });
});

describe('erzeugeMailversand mit UMGEBUNG', () => {
  beforeEach(() => {
    gesendet.length = 0;
  });

  it('schickt in der Test-Umgebung mit „[Test]“ im Betreff', async () => {
    const versand = erzeugeMailversand({ ...voll, UMGEBUNG: 'test' });
    await versand!({ betreff: 'Umstieg: Sicherheitsalarm', text: 'x' });
    expect(gesendet.map((m) => m.subject)).toEqual(['[Test] Umstieg: Sicherheitsalarm']);
  });

  it('schickt ohne UMGEBUNG den Betreff unverändert', async () => {
    const versand = erzeugeMailversand(voll);
    await versand!({ betreff: 'Meldung aus Umstieg.', text: 'x' });
    expect(gesendet.map((m) => m.subject)).toEqual(['Meldung aus Umstieg.']);
  });
});
