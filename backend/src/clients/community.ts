/**
 * Zugang zur Community-Datenbank (Supabase) - nur ueber ihre Funktionen.
 * Austauschbar gehalten (Konzept V2.0.0/04, Abschnitt 4).
 */
export interface RpcAntwort {
  status: number;
  daten: unknown;
}

export interface CommunityClient {
  /** `token`: Sitzungstoken des Kontos; ohne liest ein Gast. */
  rufe(funktion: string, args: Record<string, unknown>, token?: string): Promise<RpcAntwort>;
}

export function erzeugeCommunityClient(basisUrl: string, schluessel: string, holen: typeof fetch = fetch): CommunityClient {
  return {
    async rufe(funktion, args, token) {
      const antwort = await holen(new URL(`/rest/v1/rpc/${encodeURIComponent(funktion)}`, basisUrl), {
        method: 'POST',
        headers: { apikey: schluessel, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(8000),
      });
      const text = await antwort.text();
      return { status: antwort.status, daten: text ? (JSON.parse(text) as unknown) : null };
    },
  };
}
