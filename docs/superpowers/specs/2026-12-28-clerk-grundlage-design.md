# Sicherheitsgrundlage für die Anmeldung (Paket C, Teil 1)

Stand: 28.12.2026 · Grundlage: Konzept V2.0.0 `09` (5.2, 5.12) und `02` (3.3, 3.4),
Reihenfolge laut Plan vom 26.12.2026 · Zweig `community/clerk-grundlage`

Nicht dabei: Anmeldeseiten (D2), Lese-Schnittstelle (E4), App Attest und
Angriffstest (C, Teil 2).

## Token (`core/clerkToken.ts`)

RS256 gegen Clerks JWKS, geprüft: Signatur, `iss`, `exp`, `nbf`, `sub`,
`role = authenticated`, `sts` nicht `pending`. `azp` muss auf dem Website-Weg
vorhanden und gleich dem `Origin` sein. Token der App haben kein `azp` und
kommen hier nicht durch – die App schreibt direkt an Supabase.

## Schreiben der Website (`POST /api/community/:funktion`)

- `Origin` muss eine Website aus `CORS_ORIGIN` sein (`https://…`), nicht die App.
- Nur Funktionen aus einer festen Liste, **keine Moderation und Verwaltung**
  (die gibt es nur in der App).
- Weitergereicht wird das Token des Kontos, nie der Dienstschlüssel; es gelten
  dieselben Regeln der Datenbank.
- Grenzen: 30 je Minute und Adresse, 20 je Minute und Konto, 16 kB.
- **Notschalter** `web_schreiben_aktiv` (höchstens 60 s alt gemerkt). Nicht
  lesbar heißt aus. Löschen, Widersprechen und Eigenes lesen gehen trotzdem.

## Clerk-Proxy (`/__clerk/v1/*`)

Festes Ziel, keine frei wählbare Adresse; nur `/v1/`. Setzt `Clerk-Proxy-Url`,
`Clerk-Secret-Key` und die echte Adresse; gleichnamige Köpfe des Aufrufers
werden verworfen. Weiterleitungen folgt der Proxy nicht, er schreibt sie auf
die eigene Adresse um. Clerk nutzt ihn nur in der Produktionsinstanz; hier
gegen ein nachgestelltes Ziel getestet, **die echte Probe steht in Phase F aus**.

## Ereignisse (`POST /api/clerk/ereignis`)

Svix-Signatur über den rohen Text, höchstens 5 min alt, jede Kennung einmal.
`user.deleted` entfernt das Profil; Beiträge bleiben anonym (die Wahl „löschen
oder behalten“ baut D2 davor). Scheitert das, antwortet die Route 500 und Clerk
wiederholt.

## Geteilte CSP (`vercel.json`)

`/anmelden` und `/konto`: `style-src 'unsafe-inline'`, dazu
`challenges.cloudflare.com` und `*.protect.clerk.com`. Alle übrigen Seiten
bleiben streng. Die Regeln schließen sich über den Pfad gegenseitig aus, damit
nie zwei gelten. Clerks Testinstanz läuft ohne Proxy, deshalb steht ihre Adresse
nur in der Regel der Testadresse.

## Einstellungen (Fly-Secrets; fehlt etwas, gibt es die Route nicht)

`CLERK_ISSUER`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` → Schreibweg ·
`CLERK_WEBHOOK_SECRET`, `SUPABASE_SECRET_KEY` → Ereignisse ·
`CLERK_PROXY_URL`, `CLERK_SECRET_KEY` → Proxy

## Bekannte Grenze

Wer angemeldet ist, kann mit seinem Token die Datenbankfunktionen auch direkt
aufrufen, am Backend vorbei. Dort gelten Zeilenrechte, Wortfilter und
Tagesgrenzen, aber nicht der Notschalter der Website. Das schließt App Attest
(C, Teil 2).
