import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

/** Kein Grund nach aussen: Welche Pruefung scheiterte, hilft nur dem Angreifer. */
export class TokenUngueltig extends Error {}

export interface GeprueftesToken {
  konto: string;
  /** Herkunft, fuer die Clerk das Token ausgestellt hat. Token der App haben keine. */
  azp?: string;
}

export type Tokenpruefer = (token: string) => Promise<GeprueftesToken>;

/**
 * Prueft Clerks Sitzungstoken (Spec 2026-12-28). `jose` holt und merkt sich
 * die Schluessel; ein Token mit unbekannter `kid` laesst sie hoechstens alle
 * 30 s neu holen, sonst wuerde jede Faelschung eine Anfrage an Clerk ausloesen.
 */
export function erzeugeTokenpruefer(
  aussteller: string,
  schluessel: JWTVerifyGetKey = createRemoteJWKSet(new URL('/.well-known/jwks.json', aussteller), { cooldownDuration: 30_000, timeoutDuration: 5000 }),
): Tokenpruefer {
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, schluessel, {
        issuer: aussteller,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp', 'nbf'],
        clockTolerance: 5,
      });
      if (payload.role !== 'authenticated' || payload.sts === 'pending' || !payload.sub) throw new TokenUngueltig();
      return { konto: payload.sub, ...(typeof payload.azp === 'string' && { azp: payload.azp }) };
    } catch {
      throw new TokenUngueltig('Token ungueltig');
    }
  };
}
