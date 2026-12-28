import type { FastifyRequest } from 'fastify';

/**
 * Die Adresse des Aufrufers fuer Ratenbegrenzung und Obergrenzen.
 *
 * `req.ip` taugt dafuer nicht: Mit `trustProxy: true` ist es der ERSTE
 * Eintrag von `X-Forwarded-For`, und den schreibt, wer die Anfrage stellt -
 * Fly haengt die echte Adresse nur hinten an. Mit wechselndem Kopf griff
 * keine Grenze (gemessen am 28.12.2026).
 *
 * `Fly-Client-IP` setzt Flys Proxy selbst. Nur auf Fly gilt er (dort gibt es
 * `FLY_APP_NAME`); ueberall sonst waere er genauso erfunden.
 */
export function adresseVon(req: Pick<FastifyRequest, 'ip' | 'headers'>, aufFly = Boolean(process.env.FLY_APP_NAME)): string {
  const vonFly = req.headers['fly-client-ip'];
  return aufFly && typeof vonFly === 'string' && vonFly ? vonFly : req.ip;
}
