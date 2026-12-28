import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { adresseVon } from '../src/core/aufrufer.js';

afterEach(() => vi.unstubAllEnvs());

describe('adresseVon', () => {
  it('nimmt auf Fly die Adresse, die Fly selbst setzt', () => {
    expect(adresseVon({ ip: '203.0.113.1', headers: { 'fly-client-ip': '198.51.100.7' } }, true)).toBe('198.51.100.7');
  });
  it('glaubt dem Kopf ausserhalb von Fly nicht', () => {
    expect(adresseVon({ ip: '203.0.113.1', headers: { 'fly-client-ip': '198.51.100.7' } }, false)).toBe('203.0.113.1');
  });
  it('faellt ohne Kopf auf req.ip zurueck', () => {
    expect(adresseVon({ ip: '203.0.113.1', headers: {} }, true)).toBe('203.0.113.1');
  });
});

describe('Ratenbegrenzung auf Fly', () => {
  it('laesst sich nicht mit wechselndem X-Forwarded-For umgehen', async () => {
    vi.stubEnv('FLY_APP_NAME', 'test');
    const app = buildApp({ mailversand: null });
    const status: number[] = [];
    for (let i = 1; i <= 3; i++) {
      const r = await app.inject({
        method: 'POST', url: '/api/meldung', payload: {},
        headers: { 'x-forwarded-for': `203.0.113.${i}`, 'fly-client-ip': '198.51.100.7' },
      });
      status.push(r.statusCode);
    }
    expect(status[2]).toBe(429);
    await app.close();
  });
});
