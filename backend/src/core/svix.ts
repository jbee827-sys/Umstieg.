import { createHmac, timingSafeEqual } from 'node:crypto';

/** Aelter oder juenger wird verworfen - sonst liesse sich ein Mitschnitt spaeter abspielen. */
export const HOECHSTALTER_S = 300;

/**
 * Prueft die Signatur eines Clerk-Ereignisses (Svix): HMAC-SHA256 ueber
 * `id.zeit.text`. Der Text muss der ROHE Anfragetext sein.
 */
export function pruefeSvix(
  geheimnis: string,
  koepfe: Record<string, string | string[] | undefined>,
  text: string,
  jetztMs: number = Date.now(),
): boolean {
  const [id, zeit, signaturen] = ['svix-id', 'svix-timestamp', 'svix-signature'].map((k) => koepfe[k]);
  if (typeof id !== 'string' || typeof zeit !== 'string' || typeof signaturen !== 'string') return false;
  if (!/^\d{1,12}$/.test(zeit) || Math.abs(jetztMs / 1000 - Number(zeit)) > HOECHSTALTER_S) return false;
  const schluessel = Buffer.from(geheimnis.replace(/^whsec_/, ''), 'base64');
  if (schluessel.length < 16) return false;
  const soll = createHmac('sha256', schluessel).update(`${id}.${zeit}.${text}`).digest();
  return signaturen.split(' ').some((s) => {
    const [fassung, wert] = s.split(',');
    if (fassung !== 'v1' || !wert) return false;
    const ist = Buffer.from(wert, 'base64');
    return ist.length === soll.length && timingSafeEqual(ist, soll);
  });
}
