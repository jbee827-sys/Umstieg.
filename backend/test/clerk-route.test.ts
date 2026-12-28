import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';

const WEB = 'https://www.umstieg.online';
afterEach(() => vi.unstubAllEnvs());

describe('Clerk-Proxy', () => {
  function baue(antwort: () => Response = () => new Response('{}', { headers: { 'content-type': 'application/json' } })) {
    vi.stubEnv('CORS_ORIGIN', `${WEB},capacitor://localhost`);
    vi.stubEnv('CLERK_PROXY_URL', 'https://api.umstieg.online/__clerk');
    vi.stubEnv('CLERK_SECRET_KEY', 'sk_test_geheim');
    vi.stubEnv('FLY_APP_NAME', 'test');
    const holen = vi.fn<typeof fetch>(async () => antwort());
    return { app: buildApp({ mailversand: null, clerkHolen: holen }), holen };
  }

  it('leitet Pfad, Abfrage, Text und Cookies unveraendert an Clerk', async () => {
    const { app, holen } = baue();
    await app.inject({
      method: 'POST', url: '/__clerk/v1/client/sign_ins?_method=PATCH&a=1', payload: 'identifier=a%40b.de&x=%20',
      headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: '__client=abc', origin: WEB, 'fly-client-ip': '198.51.100.7' },
    });
    const [url, init] = holen.mock.calls[0]!;
    expect(String(url)).toBe('https://frontend-api.clerk.dev/v1/client/sign_ins?_method=PATCH&a=1');
    expect(Buffer.from(init!.body as Uint8Array).toString()).toBe('identifier=a%40b.de&x=%20');
    const k = init!.headers as Headers;
    expect(Object.fromEntries(['cookie', 'origin', 'clerk-proxy-url', 'clerk-secret-key', 'x-forwarded-for'].map((n) => [n, k.get(n)]))).toEqual({
      cookie: '__client=abc', origin: WEB, 'clerk-proxy-url': 'https://api.umstieg.online/__clerk', 'clerk-secret-key': 'sk_test_geheim', 'x-forwarded-for': '198.51.100.7',
    });
    expect(init!.redirect).toBe('manual');
  });

  it('verwirft untergeschobene Koepfe', async () => {
    const { app, holen } = baue();
    await app.inject({ url: '/__clerk/v1/client', headers: { 'clerk-secret-key': 'falsch', 'clerk-proxy-url': 'https://boese.example', 'x-forwarded-for': '203.0.113.9', 'fly-client-ip': '198.51.100.7' } });
    const k = holen.mock.calls[0]![1]!.headers as Headers;
    expect([k.get('clerk-secret-key'), k.get('clerk-proxy-url'), k.get('x-forwarded-for')]).toEqual(['sk_test_geheim', 'https://api.umstieg.online/__clerk', '198.51.100.7']);
  });

  it.each(['/__clerk/v2/x', '/__clerk/', '/__clerk/v1/../npm/x', '/__clerk/v1/%2e%2e/%2e%2e/geheim', '/__clerk//boese.example/v1/x', '/__clerk/https://boese.example/v1/x'])(
    'fragt nur Clerks /v1/: %s', async (url) => {
      const { app, holen } = baue();
      expect((await app.inject({ url })).statusCode).toBe(404);
      expect(holen).not.toHaveBeenCalled();
    });

  it('gibt Cookies einzeln zurueck und schreibt Weiterleitungen um', async () => {
    const { app } = baue(() => {
      const h = new Headers({ location: 'https://frontend-api.clerk.dev/v1/oauth_callback?x=1', 'access-control-allow-origin': '*' });
      h.append('set-cookie', '__client=a; HttpOnly; Secure'); h.append('set-cookie', '__client_uat=1');
      return new Response(null, { status: 303, headers: h });
    });
    const r = await app.inject({ url: '/__clerk/v1/client', headers: { origin: WEB } });
    expect(r.statusCode).toBe(303);
    expect(r.headers.location).toBe('https://api.umstieg.online/__clerk/v1/oauth_callback?x=1');
    expect(r.headers['set-cookie']).toEqual(['__client=a; HttpOnly; Secure', '__client_uat=1']);
    expect(r.headers['access-control-allow-origin']).toBe(WEB);
    expect(r.headers['access-control-allow-credentials']).toBe('true');
  });

  it('erlaubt Cookies nur hier und nur den Websites', async () => {
    const { app } = baue();
    const kopf = async (url: string, origin: string) => (await app.inject({ url, headers: { origin } })).headers;
    expect((await kopf('/__clerk/v1/client', 'https://boese.example'))['access-control-allow-origin']).toBeUndefined();
    expect((await kopf('/__clerk/v1/client', 'capacitor://localhost'))['access-control-allow-origin']).toBeUndefined();
    expect((await kopf('/api/health', WEB))['access-control-allow-credentials']).toBeUndefined();
  });

  it('meldet einen Ausfall ohne Interna', async () => {
    const { app } = baue(() => { throw new Error('ENOTFOUND sk_test_geheim'); });
    const r = await app.inject({ url: '/__clerk/v1/client' });
    expect([r.statusCode, r.body]).toEqual([502, '{"fehler":"anmeldung-nicht-erreichbar"}']);
  });
});

describe('Clerk-Ereignisse', () => {
  const GEHEIMNIS = `whsec_${Buffer.alloc(24, 7).toString('base64')}`;
  function baue(status = 200) {
    vi.stubEnv('CLERK_WEBHOOK_SECRET', GEHEIMNIS);
    const rufe = vi.fn(async () => ({ status, daten: true }));
    return { app: buildApp({ mailversand: null, communityDienst: { rufe } }), rufe };
  }
  function ereignis(daten: unknown, id = 'msg_1', geheimnis = GEHEIMNIS) {
    const text = JSON.stringify(daten);
    const zeit = String(Math.floor(Date.now() / 1000));
    const s = createHmac('sha256', Buffer.from(geheimnis.slice(6), 'base64')).update(`${id}.${zeit}.${text}`).digest('base64');
    return { method: 'POST' as const, url: '/api/clerk/ereignis', payload: text, headers: { 'content-type': 'application/json', 'svix-id': id, 'svix-timestamp': zeit, 'svix-signature': `v1,${s}` } };
  }
  const geloescht = { type: 'user.deleted', data: { id: 'user_1', deleted: true } };

  it('entfernt das Profil genau einmal', async () => {
    const { app, rufe } = baue();
    const e = ereignis(geloescht);
    expect((await app.inject(e)).statusCode).toBe(204);
    expect((await app.inject(e)).statusCode).toBe(204);
    expect(rufe.mock.calls).toEqual([['konto_entfernen', { p_konto: 'user_1' }]]);
  });
  it('weist falsch unterschriebene ab', async () => {
    const { app, rufe } = baue();
    expect((await app.inject(ereignis(geloescht, 'msg_1', `whsec_${Buffer.alloc(24, 8).toString('base64')}`))).statusCode).toBe(401);
    expect(rufe).not.toHaveBeenCalled();
  });
  it('nimmt andere Ereignisse an, ohne etwas zu tun', async () => {
    const { app, rufe } = baue();
    expect((await app.inject(ereignis({ type: 'user.created', data: { id: 'user_1' } }))).statusCode).toBe(204);
    expect(rufe).not.toHaveBeenCalled();
  });
  it('antwortet bei einem Ausfall 500 und nimmt die Wiederholung an', async () => {
    const { app, rufe } = baue(503);
    const e = ereignis(geloescht);
    expect((await app.inject(e)).statusCode).toBe(500);
    await app.inject(e);
    expect(rufe).toHaveBeenCalledTimes(2);
  });
});
