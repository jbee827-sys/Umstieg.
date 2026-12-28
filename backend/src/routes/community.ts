import type { FastifyInstance, FastifyReply } from 'fastify';
import { LRUCache } from 'lru-cache';
import type { CommunityClient, RpcAntwort } from '../clients/community.js';
import type { Tokenpruefer } from '../core/clerkToken.js';

/**
 * Schreibweg der Website (Spec 2026-12-28). Die App schreibt direkt an
 * Supabase; im Browser gibt es kein App Attest, deshalb geht es hier durch.
 *
 * `immer`: geht auch, wenn der Notschalter das Schreiben abstellt - wer etwas
 * loeschen oder widersprechen will, muss das koennen. Moderation und Verwaltung
 * fehlen mit Absicht: Die gibt es nur in der App.
 */
const FUNKTIONEN = new Map<string, { immer: boolean }>([
  ...['profil_anlegen', 'benutzername_aendern', 'favorit_setzen', 'einstellungen_speichern', 'blockieren', 'beitrag_anlegen',
    'beitrag_aendern', 'hinweis_geben', 'hinweis_erledigt', 'reagieren', 'beitrag_melden'].map((n) => [n, { immer: false }] as const),
  ...['mein_profil', 'meine_favoriten', 'meine_beitraege', 'beitrag_loeschen', 'meine_mitteilungen', 'mitteilung_gelesen',
    'widersprechen'].map((n) => [n, { immer: true }] as const),
]);

const JE_KONTO_UND_MINUTE = 20;
const SCHALTER_MS = 60_000;

export interface CommunityRoutenOptionen {
  community: CommunityClient;
  pruefeToken: Tokenpruefer;
  /** Nur Websites - `capacitor://localhost` gehoert nicht hierher. */
  herkuenfte: string[];
}

/** Codes der Datenbank, die etwas anderes sind als eine falsche Eingabe. */
const STATUS: Record<string, number> = { anmeldung_noetig: 401, recht_fehlt: 403, konto_gesperrt: 403, tagesgrenze: 429, abgeschaltet: 503, nicht_gefunden: 404 };

function sendeFehler(reply: FastifyReply, { status, daten }: RpcAntwort) {
  const f = (daten ?? {}) as { code?: string; message?: string; details?: string; hint?: string };
  // Nur eigene Meldungen (P0001) gehen weiter; Interna der Datenbank nie.
  if (f.code === 'P0001' && f.message) {
    return reply.code(STATUS[f.message] ?? 400).send({ fehler: f.message, detail: f.details, ...(f.hint && { feld: f.hint }) });
  }
  if (status === 401) return reply.code(401).send({ fehler: 'anmeldung-ungueltig' });
  if (status >= 400 && status < 500) return reply.code(400).send({ fehler: 'anfrage-ungueltig' });
  return reply.code(502).send({ fehler: 'community-nicht-erreichbar' });
}

export function registriereCommunityRouten(app: FastifyInstance, o: CommunityRoutenOptionen): void {
  const zaehler = new LRUCache<string, number>({ max: 5000, ttl: 60_000, noUpdateTTL: true });
  let schalter: { an: boolean; bis: number } | null = null;

  async function schreibenAktiv(): Promise<boolean> {
    if (schalter && schalter.bis > Date.now()) return schalter.an;
    let an = false;
    try {
      const { status, daten } = await o.community.rufe('community_schalter', {});
      const s = daten as { community_aktiv?: unknown; web_schreiben_aktiv?: unknown } | null;
      an = status === 200 && s?.community_aktiv === true && s.web_schreiben_aktiv === true;
    } catch {
      // Nicht lesbar heisst aus - kurz gemerkt, damit ein Ausfall nicht jede Anfrage aufhaelt.
      schalter = { an: false, bis: Date.now() + 5000 };
      return false;
    }
    schalter = { an, bis: Date.now() + SCHALTER_MS };
    return an;
  }

  app.post<{ Params: { funktion: string }; Body: Record<string, unknown> | null }>(
    '/api/community/:funktion',
    { bodyLimit: 16 * 1024 },
    async (req, reply) => {
      reply.header('cache-control', 'no-store');
      const funktion = FUNKTIONEN.get(req.params.funktion);
      if (!funktion) return reply.code(404).send({ fehler: 'nicht-gefunden' });
      const herkunft = req.headers.origin;
      if (!herkunft || !o.herkuenfte.includes(herkunft)) return reply.code(403).send({ fehler: 'herkunft-ungueltig' });
      const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.authorization ?? '')?.[1];
      if (!token) return reply.code(401).send({ fehler: 'anmeldung-noetig' });
      let konto: string;
      try {
        const t = await o.pruefeToken(token);
        if (t.azp !== herkunft) return await reply.code(401).send({ fehler: 'anmeldung-ungueltig' });
        konto = t.konto;
      } catch {
        return reply.code(401).send({ fehler: 'anmeldung-ungueltig' });
      }
      const n = (zaehler.get(konto) ?? 0) + 1;
      zaehler.set(konto, n);
      if (n > JE_KONTO_UND_MINUTE) return reply.code(429).send({ fehler: 'zu-viele-anfragen', detail: 'Zu viele Anfragen in kurzer Zeit. Bitte einen Moment warten.' });
      const args = req.body ?? {};
      if (typeof args !== 'object' || Array.isArray(args)) return reply.code(400).send({ fehler: 'anfrage-ungueltig' });
      if (!funktion.immer && !(await schreibenAktiv())) {
        return reply.code(503).send({ fehler: 'abgeschaltet', detail: 'Beiträge sind auf der Website gerade nicht möglich.' });
      }
      try {
        const antwort = await o.community.rufe(req.params.funktion, args, token);
        return antwort.status < 300 ? await reply.send({ daten: antwort.daten }) : sendeFehler(reply, antwort);
      } catch {
        return reply.code(502).send({ fehler: 'community-nicht-erreichbar' });
      }
    },
  );
}
