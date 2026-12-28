import { SignJWT, UnsecuredJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import type { CommunityClient } from '../src/clients/community.js';
import { erzeugeTokenpruefer, type Tokenpruefer } from '../src/core/clerkToken.js';

const WEB = 'https://www.umstieg.online';
const AUSSTELLER = 'https://clerk.example';
let schluessel: CryptoKey;
let fremd: CryptoKey;
let pruefeToken: Tokenpruefer;

beforeAll(async () => {
  const paar = await generateKeyPair('RS256');
  schluessel = paar.privateKey;
  fremd = (await generateKeyPair('RS256')).privateKey;
  pruefeToken = erzeugeTokenpruefer(AUSSTELLER, createLocalJWKSet({ keys: [{ ...(await exportJWK(paar.publicKey)), kid: 'k1', alg: 'RS256' }] }));
});
afterEach(() => vi.unstubAllEnvs());

type Felder = Record<string, unknown>;
const jetzt = () => Math.floor(Date.now() / 1000);
const felder = (f: Felder = {}): Felder => ({ iss: AUSSTELLER, sub: 'user_1', role: 'authenticated', azp: WEB, iat: jetzt(), nbf: jetzt() - 5, exp: jetzt() + 60, ...f });
const token = (f: Felder = {}, mit = schluessel) => new SignJWT(felder(f)).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).sign(mit);

function baue(antwort: { status: number; daten: unknown } = { status: 200, daten: 'neu' }, schalter: Felder = { community_aktiv: true, web_schreiben_aktiv: true }) {
  vi.stubEnv('CORS_ORIGIN', `${WEB},capacitor://localhost`);
  const rufe = vi.fn<CommunityClient['rufe']>(async (f) => (f === 'community_schalter' ? { status: 200, daten: schalter } : antwort));
  const app = buildApp({ mailversand: null, community: { rufe }, pruefeToken });
  const ruf = async (funktion = 'beitrag_anlegen', o: { t?: string; origin?: string | null; body?: unknown } = {}) =>
    app.inject({
      method: 'POST', url: `/api/community/${funktion}`, payload: JSON.stringify(o.body ?? { p_daten: {} }),
      headers: { 'content-type': 'application/json', ...(o.origin !== null && { origin: o.origin ?? WEB }), authorization: `Bearer ${o.t ?? (await token())}` },
    });
  return { app, rufe, ruf };
}

describe('Schreibweg der Website', () => {
  it('reicht das Token des Kontos weiter - nie einen Dienstschluessel', async () => {
    const { ruf, rufe } = baue();
    const t = await token();
    const r = await ruf('beitrag_anlegen', { t, body: { p_daten: { titel: 'x' } } });
    expect([r.statusCode, r.json()]).toEqual([200, { daten: 'neu' }]);
    expect(rufe).toHaveBeenLastCalledWith('beitrag_anlegen', { p_daten: { titel: 'x' } }, t);
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it.each([
    ['abgelaufen', () => token({ exp: jetzt() - 60 })],
    ['noch nicht gueltig', () => token({ nbf: jetzt() + 60 })],
    ['fremd unterschrieben', () => token({}, fremd)],
    ['falscher Aussteller', () => token({ iss: 'https://boese.example' })],
    ['andere Herkunft (azp)', () => token({ azp: 'https://boese.example' })],
    ['ohne azp (Token der App)', () => token({ azp: undefined })],
    ['ohne Konto', () => token({ sub: undefined })],
    ['falsche Rolle', () => token({ role: 'service_role' })],
    ['Sitzung noch offen', () => token({ sts: 'pending' })],
    ['ohne Ablauf', () => token({ exp: undefined })],
    ['ohne Unterschrift', async () => new UnsecuredJWT(felder()).encode()],
    ['Unsinn', async () => 'a.b.c'],
  ])('weist ab: %s', async (_n, t) => {
    const { ruf, rufe } = baue();
    expect((await ruf('beitrag_anlegen', { t: await t() })).statusCode).toBe(401);
    expect(rufe).not.toHaveBeenCalled();
  });

  it.each([['fremde Seite', 'https://boese.example'], ['ohne Herkunft', null], ['die App', 'capacitor://localhost']])('weist die Herkunft ab: %s', async (_n, origin) => {
    const { ruf, rufe } = baue();
    expect((await ruf('beitrag_anlegen', { origin })).statusCode).toBe(403);
    expect(rufe).not.toHaveBeenCalled();
  });

  it.each(['konto_sperren', 'beitrag_entscheiden', 'moderation_liste', 'moderator_setzen', 'einstellwert_setzen', 'gast_melden', 'konto_entfernen', 'gibtsnicht', '__proto__'])(
    'kennt %s im Web nicht', async (f) => {
      const { ruf, rufe } = baue();
      expect((await ruf(f)).statusCode).toBe(404);
      expect(rufe).not.toHaveBeenCalled();
    });

  it('Notschalter: Schreiben aus, Loeschen und Widersprechen gehen', async () => {
    const { ruf } = baue(undefined, { community_aktiv: true, web_schreiben_aktiv: false });
    expect((await ruf('beitrag_anlegen')).statusCode).toBe(503);
    expect((await ruf('beitrag_loeschen')).statusCode).toBe(200);
    expect((await ruf('widersprechen')).statusCode).toBe(200);
  });

  it('nicht lesbarer Schalter heisst aus', async () => {
    const { ruf, rufe } = baue();
    rufe.mockRejectedValue(new Error('weg'));
    expect((await ruf('beitrag_anlegen')).statusCode).toBe(503);
  });

  it('uebersetzt Fehler der Datenbank und verraet keine Interna', async () => {
    const eigene = baue({ status: 400, daten: { code: 'P0001', message: 'treppe_barrierefrei', details: 'Satz', hint: 'barrierefrei' } });
    const r = await eigene.ruf();
    expect([r.statusCode, r.json()]).toEqual([400, { fehler: 'treppe_barrierefrei', detail: 'Satz', feld: 'barrierefrei' }]);
    const gesperrt = await baue({ status: 400, daten: { code: 'P0001', message: 'konto_gesperrt', details: 'Satz', hint: '' } }).ruf();
    expect(gesperrt.statusCode).toBe(403);
    const intern = await baue({ status: 404, daten: { code: 'PGRST202', message: 'function intern.geheim', details: 'x' } }).ruf();
    expect([intern.statusCode, intern.json()]).toEqual([400, { fehler: 'anfrage-ungueltig' }]);
    expect((await baue({ status: 500, daten: { message: 'pg kaputt' } }).ruf()).json()).toEqual({ fehler: 'community-nicht-erreichbar' });
  });

  it('begrenzt je Konto, auch ueber mehrere Adressen', async () => {
    const { app } = baue();
    const t = await token();
    const status: number[] = [];
    for (let i = 0; i < 21; i++) {
      const r = await app.inject({ method: 'POST', url: '/api/community/mein_profil', payload: {}, headers: { origin: WEB, authorization: `Bearer ${t}`, 'x-forwarded-for': `203.0.113.${i}` } });
      status.push(r.statusCode);
    }
    expect(status.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(status[20]).toBe(429);
  });

  it('gibt es ohne Einrichtung nicht', async () => {
    const app = buildApp({ mailversand: null });
    for (const url of ['/api/community/mein_profil', '/api/clerk/ereignis', '/__clerk/v1/client']) {
      expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode, url).toBe(404);
    }
  });
});
