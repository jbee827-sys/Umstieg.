import type { FastifyInstance } from 'fastify';
import { LRUCache } from 'lru-cache';
import type { CommunityClient } from '../clients/community.js';
import { adresseVon } from '../core/aufrufer.js';
import { HOECHSTALTER_S, pruefeSvix } from '../core/svix.js';

const ZIEL = 'https://frontend-api.clerk.dev';

/** Gelten nur fuer eine Verbindung oder werden hier selbst gesetzt. */
const NICHT_WEITER = new Set([
  'host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'proxy-authorization', 'proxy-connection', 'content-length',
  'accept-encoding', 'expect', 'clerk-proxy-url', 'clerk-secret-key', 'x-forwarded-for', 'x-real-ip', 'forwarded', 'fly-client-ip',
]);
/** `fetch` hat schon entpackt; CORS setzt diese App selbst. */
const NICHT_ZURUECK = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-encoding', 'content-length', 'set-cookie', 'location', 'vary']);

export interface ProxyOptionen {
  /** Eigene Adresse samt Pfad, z. B. `https://api.umstieg.online/__clerk`. */
  proxyUrl: string;
  geheimnis: string;
  holen?: typeof fetch;
}

/**
 * Clerks Schnittstelle unter der eigenen Domain (Spec 2026-12-28): So sind
 * Clerks Cookies eigene Cookies, und die CSP der Website bleibt beim Backend.
 */
export function registriereClerkProxy(app: FastifyInstance, { proxyUrl, geheimnis, holen = fetch }: ProxyOptionen): void {
  const eigene = proxyUrl.replace(/\/+$/, '');
  void app.register(async (instanz) => {
    // Rohe Bytes: Clerk verlangt den Text unveraendert.
    instanz.removeAllContentTypeParsers();
    instanz.addContentTypeParser('*', { parseAs: 'buffer', bodyLimit: 256 * 1024 }, (_req, koerper, fertig) => fertig(null, koerper));
    instanz.route({
      method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      url: '/__clerk/v1/*',
      handler: async (req, reply) => {
        const ziel = new URL(req.raw.url!.slice('/__clerk'.length), ZIEL);
        // `new URL` loest `..` auf: Danach muss es noch dieselbe Schnittstelle sein.
        if (ziel.origin !== ZIEL || !ziel.pathname.startsWith('/v1/')) return reply.code(404).send({ fehler: 'nicht-gefunden' });
        const koepfe = new Headers();
        for (const [name, wert] of Object.entries(req.headers)) {
          if (wert !== undefined && !NICHT_WEITER.has(name)) koepfe.set(name, Array.isArray(wert) ? wert.join(', ') : wert);
        }
        koepfe.set('clerk-proxy-url', eigene);
        koepfe.set('clerk-secret-key', geheimnis);
        koepfe.set('x-forwarded-for', adresseVon(req));
        let antwort: Response;
        try {
          antwort = await holen(ziel, {
            method: req.method,
            headers: koepfe,
            redirect: 'manual',
            signal: AbortSignal.timeout(15_000),
            ...(Buffer.isBuffer(req.body) && req.body.length > 0 && { body: new Uint8Array(req.body) }),
          });
        } catch {
          return reply.code(502).send({ fehler: 'anmeldung-nicht-erreichbar' });
        }
        reply.code(antwort.status);
        antwort.headers.forEach((wert, name) => {
          if (!NICHT_ZURUECK.has(name) && !name.startsWith('access-control-')) reply.header(name, wert);
        });
        for (const keks of antwort.headers.getSetCookie()) reply.header('set-cookie', keks);
        const weiter = antwort.headers.get('location');
        if (weiter) reply.header('location', weiter.startsWith(`${ZIEL}/`) ? eigene + weiter.slice(ZIEL.length) : weiter);
        reply.header('cache-control', 'no-store');
        return reply.send(Buffer.from(await antwort.arrayBuffer()));
      },
    });
  });
}

export interface EreignisOptionen {
  geheimnis: string;
  /** Mit Dienstschluessel - nur fuer `konto_entfernen`. */
  dienst: CommunityClient;
}

export function registriereClerkEreignis(app: FastifyInstance, { geheimnis, dienst }: EreignisOptionen): void {
  // Doppelt so lang wie das Hoechstalter: Danach weist die Zeitpruefung ab.
  const gesehen = new LRUCache<string, true>({ max: 5000, ttl: HOECHSTALTER_S * 2 * 1000 });
  void app.register(async (instanz) => {
    instanz.removeAllContentTypeParsers();
    instanz.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: 128 * 1024 }, (_req, text, fertig) => fertig(null, text));
    instanz.post('/api/clerk/ereignis', async (req, reply) => {
      const text = typeof req.body === 'string' ? req.body : '';
      if (!pruefeSvix(geheimnis, req.headers, text)) return reply.code(401).send({ fehler: 'signatur-ungueltig' });
      const id = String(req.headers['svix-id']);
      if (gesehen.has(id)) return reply.code(204).send();
      const ereignis = JSON.parse(text) as { type?: string; data?: { id?: unknown } };
      if (ereignis.type === 'user.deleted' && typeof ereignis.data?.id === 'string') {
        // Scheitert das, wirft es: 500, und Clerk schickt das Ereignis noch einmal.
        const { status } = await dienst.rufe('konto_entfernen', { p_konto: ereignis.data.id });
        if (status !== 200) throw new Error(`konto_entfernen: ${status}`);
      }
      gesehen.set(id, true);
      return reply.code(204).send();
    });
  });
}
