import { Writable } from 'node:stream';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { Ueberwachung } from '../src/core/ueberwachung.js';
import { klasseUnbekannterPfad } from '../src/core/sicherheitskoepfe.js';

/**
 * Sicherheitskonzept V2.0.0, Lücke L2 (07.12.2026): Das Backend antwortete
 * richtig mit 404 auf `/.env`, sendete aber keinen einzigen Sicherheitskopf.
 * Heute harmlos (reines JSON), wichtig sobald Fotos und Anmeldung dazukommen.
 *
 * Und L4-Vorstufe: Aufrufe unbekannter Pfade werden als Sicherheitsereignis
 * gezählt - nach KLASSE (Konfigurationsdatei, Skript, Verwaltung, sonstiges),
 * nie mit Pfad oder Adresse (Zusage der Datenschutzerklärung,
 * `core/sicherheitsprotokoll.ts`).
 */
const KOEPFE: Record<string, string> = {
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
};

function clients() {
  return {
    overpass: vi.fn(async () => ({ elements: [] })),
    stations: {
      holeStationsInfo: vi.fn(async () => ({ eva: '8000001', evas: ['8000001'], name: 'X', gleise: [] })),
      sucheBahnhoefe: vi.fn(async () => []),
      sucheBahnhoefeNahebei: vi.fn(async () => []),
      ermittleGruppe: vi.fn(async (eva: string) => [eva]),
    },
    tafel: vi.fn(async () => []),
    wagenposition: vi.fn(async () => null),
    fasta: vi.fn(async () => []),
  };
}

function sammelLogger() {
  const zeilen: Record<string, unknown>[] = [];
  const roh: string[] = [];
  const strom = new Writable({
    write(stueck, _kodierung, fertig) {
      for (const zeile of String(stueck).split('\n')) {
        if (!zeile.trim()) continue;
        roh.push(zeile);
        zeilen.push(JSON.parse(zeile) as Record<string, unknown>);
      }
      fertig();
    },
  });
  return { zeilen, roh, optionen: { logger: { level: 'info', stream: strom } } };
}

describe('Sicherheitsköpfe des Backends (Sicherheitskonzept L2)', () => {
  it.each(Object.entries(KOEPFE))('setzt %s auf einer normalen Antwort', async (name, wert) => {
    const app = buildApp(clients() as never);
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.headers[name]).toBe(wert);
  });

  it('setzt sie auch auf der 404-Antwort für /.env', async () => {
    const app = buildApp(clients() as never);
    const res = await app.inject({ method: 'GET', url: '/.env' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ fehler: 'nicht-gefunden' });
    for (const [name, wert] of Object.entries(KOEPFE)) expect(res.headers[name], name).toBe(wert);
  });

  it('setzt sie auch auf einer abgewiesenen Anfrage (400)', async () => {
    const app = buildApp(clients() as never);
    const res = await app.inject({ method: 'GET', url: '/api/stations?q=a&q=b' });
    expect(res.statusCode).toBe(400);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  // Der Live-Strom schreibt seine Köpfe selbst (`reply.hijack()`): Was ein
  // Haken an die Fastify-Antwort hängt, kommt dort nie an - wie 2026-09-03 bei
  // CORS (`test/cors.test.ts`). Deshalb über einen echten Socket.
  it('setzt sie auch auf dem Live-Strom', async () => {
    const app = buildApp({ ueberwachung: new Ueberwachung(async () => []) });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const { port } = app.server.address() as AddressInfo;
    const steuerung = new AbortController();
    try {
      const antwort = await fetch(`http://127.0.0.1:${port}/api/live/8011160`, { signal: steuerung.signal });
      for (const [name, wert] of Object.entries(KOEPFE)) expect(antwort.headers.get(name), name).toBe(wert);
    } finally {
      steuerung.abort();
      await app.close();
    }
  });
});

describe('Unbekannte Pfade (Sicherheitskonzept L2/L4)', () => {
  it.each([
    ['/.env', 'konfiguration'],
    ['/.git/config', 'konfiguration'],
    ['/api/.env.local', 'konfiguration'],
    ['/config.json', 'konfiguration'],
    ['/backup.zip', 'konfiguration'],
    ['/wp-login.php', 'skript'],
    ['/index.asp', 'skript'],
    ['/cgi-bin/test.cgi', 'skript'],
    ['/admin', 'verwaltung'],
    ['/wp-admin/', 'verwaltung'],
    ['/phpmyadmin', 'verwaltung'],
    ['/server-status', 'verwaltung'],
    ['/actuator/health', 'verwaltung'],
    ['/api/gibtsnicht', 'sonstiges'],
    ['/irgendwas?x=1', 'sonstiges'],
  ])('ordnet %s der Klasse %s zu', (pfad, klasse) => {
    expect(klasseUnbekannterPfad(pfad)).toBe(klasse);
  });

  it('meldet den Aufruf als Sicherheitsereignis - mit Klasse, ohne Pfad und Adresse', async () => {
    const log = sammelLogger();
    const app = buildApp(clients() as never, log.optionen as never);
    await app.inject({ method: 'GET', url: '/.env?geheim=52.52', headers: { 'x-forwarded-for': '203.0.113.7' } });

    const ereignis = log.zeilen.find((z) => z.ereignis === 'unbekannter-pfad');
    expect(ereignis).toMatchObject({ ereignis: 'unbekannter-pfad', route: 'konfiguration', treffer: 1 });
    const alles = log.roh.join('\n');
    expect(alles).not.toContain('.env');
    expect(alles).not.toContain('203.0.113');
    expect(alles).not.toContain('52.52');
  });
});
