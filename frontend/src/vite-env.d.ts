/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Basis-URL des Backends. Leer/ungesetzt = relativ (Vite-Proxy in der Entwicklung). */
  readonly VITE_API_BASE?: string;
  /** „test“ in der Test-Umgebung (Testadresse, TestFlight-Testbau): zeigt das Testband. */
  readonly VITE_UMGEBUNG?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
