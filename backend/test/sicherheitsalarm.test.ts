import { describe, expect, it, vi } from 'vitest';
import { Alarmwaechter } from '../src/core/sicherheitsalarm.js';
import { Sicherheitsprotokoll } from '../src/core/sicherheitsprotokoll.js';
import { buildApp } from '../src/app.js';
import type { MailInhalt } from '../src/core/meldung.js';

/**
 * Sicherheitskonzept V2.0.0, Lücke L4 (07.12.2026): Sicherheitsereignisse
 * standen nur im Fly-Protokoll - ein Angriff fiel erst auf, wenn jemand
 * zufällig hineinsah.
 *
 * Der Alarmwächter zählt je Stunde und schickt Julian EINE zusammengefasste
 * Mail, sobald eine Ereignisart ihre Schwelle überschreitet - höchstens eine
 * je Stunde, damit der Alarm selbst kein Angriffsweg auf das Postfach wird.
 * Die Mail trägt nur Zahlen je Ereignis und Klasse: keine Adresse, keinen Pfad.
 */
const STUNDE = 60 * 60 * 1000;

function waechter(schwellen: Record<string, number>, start = 0) {
  let jetzt = start;
  const mails: MailInhalt[] = [];
  const w = new Alarmwaechter(async (m) => void mails.push(m), schwellen, () => jetzt);
  return { w, mails, stelle: (ms: number) => (jetzt += ms) };
}

describe('Alarmwächter', () => {
  it('schweigt unterhalb der Schwelle', () => {
    const { w, mails } = waechter({ 'unbekannter-pfad': 3 });
    w.zaehle('unbekannter-pfad', 'konfiguration');
    w.zaehle('unbekannter-pfad', 'konfiguration');
    expect(mails).toHaveLength(0);
  });

  it('schickt beim Erreichen der Schwelle genau eine Mail', () => {
    const { w, mails } = waechter({ 'unbekannter-pfad': 3 });
    for (let i = 0; i < 50; i++) w.zaehle('unbekannter-pfad', 'konfiguration');
    expect(mails).toHaveLength(1);
    expect(mails[0].betreff).toContain('Sicherheitsalarm');
  });

  it('fasst Ereignisse und Klassen mit Zahlen zusammen', () => {
    const { w, mails } = waechter({ 'unbekannter-pfad': 3, ratelimit: 100 });
    w.zaehle('ratelimit', '/api/route');
    w.zaehle('unbekannter-pfad', 'verwaltung');
    w.zaehle('unbekannter-pfad', 'konfiguration');
    w.zaehle('unbekannter-pfad', 'konfiguration');
    expect(mails[0].text).toContain('unbekannter-pfad');
    expect(mails[0].text).toMatch(/konfiguration\D+2/);
    expect(mails[0].text).toMatch(/verwaltung\D+1/);
    expect(mails[0].text).toMatch(/\/api\/route\D+1/);
  });

  it('schickt höchstens eine Mail je Stunde', () => {
    const { w, mails, stelle } = waechter({ ratelimit: 2 });
    w.zaehle('ratelimit', '/api/route');
    w.zaehle('ratelimit', '/api/route'); // Mail 1
    stelle(30 * 60 * 1000);
    for (let i = 0; i < 10; i++) w.zaehle('ratelimit', '/api/route');
    expect(mails).toHaveLength(1);
    stelle(STUNDE);
    w.zaehle('ratelimit', '/api/route');
    w.zaehle('ratelimit', '/api/route'); // neue Stunde, wieder über der Schwelle
    expect(mails).toHaveLength(2);
  });

  it('zählt nach einer Stunde neu', () => {
    const { w, mails, stelle } = waechter({ ratelimit: 3 });
    w.zaehle('ratelimit', '/api/route');
    w.zaehle('ratelimit', '/api/route');
    stelle(STUNDE + 1);
    w.zaehle('ratelimit', '/api/route');
    expect(mails).toHaveLength(0);
  });

  it('lässt einen fehlgeschlagenen Versand nicht durchschlagen', async () => {
    const versand = vi.fn(async () => {
      throw new Error('SMTP weg');
    });
    const w = new Alarmwaechter(versand, { ratelimit: 1 }, () => 0);
    expect(() => w.zaehle('ratelimit', '/api/route')).not.toThrow();
    await Promise.resolve();
    expect(versand).toHaveBeenCalledTimes(1);
  });
});

describe('Sicherheitsprotokoll mit Alarm', () => {
  it('gibt jede Meldung an den Alarmwächter weiter, auch innerhalb des Protokollfensters', () => {
    const zaehle = vi.fn();
    const sp = new Sicherheitsprotokoll({ warn: () => undefined }, 60_000, () => 1_000, { zaehle } as never);
    for (let i = 0; i < 5; i++) sp.melde('unbekannter-pfad', 'skript');
    expect(zaehle).toHaveBeenCalledTimes(5);
    expect(zaehle).toHaveBeenCalledWith('unbekannter-pfad', 'skript');
  });
});

describe('Alarm im Backend', () => {
  it('schickt nach gehäuften Aufrufen unbekannter Pfade eine Mail - ohne Pfad und Adresse', async () => {
    const mails: MailInhalt[] = [];
    const app = buildApp(
      { mailversand: async (m: MailInhalt) => void mails.push(m) } as never,
      { alarmSchwellen: { 'unbekannter-pfad': 3 } } as never,
    );
    for (const url of ['/.env', '/wp-login.php?x=52.52', '/admin']) {
      await app.inject({ method: 'GET', url, headers: { 'x-forwarded-for': '203.0.113.9' } });
    }
    expect(mails).toHaveLength(1);
    const alles = JSON.stringify(mails);
    expect(alles).not.toContain('.env');
    expect(alles).not.toContain('wp-login');
    expect(alles).not.toContain('203.0.113');
    expect(alles).not.toContain('52.52');
  });
});
