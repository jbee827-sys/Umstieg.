// Datenbanktests ohne Docker: spielt supabase/migrations in ein frisches
// PGlite und fuehrt supabase/tests aus. Massgeblich bleibt das CI mit der
// echten lokalen Supabase (`supabase test db`); hier fehlen pg_cron und die
// Datenschnittstelle.
//   npm run test:db            alle
//   npm run test:db -- 030     nur Dateien, deren Name das enthaelt
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgtap } from '@electric-sql/pglite-pgtap'

const wurzel = new URL('../../supabase/', import.meta.url)
const lies = (pfad) => readFileSync(new URL(pfad, wurzel), 'utf8')
const dateien = (ordner) => readdirSync(new URL(ordner, wurzel)).filter((d) => d.endsWith('.sql')).toSorted()
const filter = process.argv[2] ?? ''

const db = new PGlite({ extensions: { pgtap } })
// Was Supabase mitbringt: Rollen, auth.jwt() und die weiten Vorgaben fuer public.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema extensions;
  grant usage on schema auth, extensions, public to anon, authenticated, service_role;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`)
let schlecht = 0
let gesamt = 0
for (const d of dateien('migrations/')) {
  try {
    await db.exec(lies(`migrations/${d}`))
  } catch (e) {
    console.error(`MIGRATION ${d}: ${e.message}\n  ${e.detail ?? ''} ${e.where ?? ''} Position ${e.position ?? '?'}`)
    process.exit(1)
  }
}
for (const d of dateien('tests/')) {
  if (!d.startsWith('000') && !d.includes(filter)) continue
  let zeilen = []
  try {
    const ergebnisse = await db.exec(lies(`tests/${d}`))
    zeilen = ergebnisse.flatMap((r) => r.rows.flatMap((z) => Object.values(z))).filter((w) => typeof w === 'string').flatMap((w) => w.split('\n'))
  } catch (e) {
    schlecht++
    console.error(`${d}: ABBRUCH ${e.message} ${e.where ?? ''}`)
    await db.exec('rollback')
  }
  // pg_prove oeffnet je Datei eine neue Verbindung.
  await db.exec('discard all')
  const plan = Number(/^1\.\.(\d+)$/.exec(zeilen.find((z) => /^1\.\.\d+$/.test(z)) ?? '')?.[1] ?? 0)
  const lief = zeilen.filter((z) => /^(not )?ok \d+/.test(z))
  const rot = lief.filter((z) => z.startsWith('not ok')).length
  gesamt += lief.length
  if (rot > 0 || (!d.startsWith('000') && lief.length !== plan)) {
    schlecht++
    console.log(zeilen.filter((z) => /^not ok|^#/.test(z)).join('\n'))
  }
  if (!d.startsWith('000')) console.log(`${d}: ${lief.length - rot}/${plan}`)
}
console.log(schlecht ? `FEHLER in ${schlecht} Datei(en)` : `alles gruen, ${gesamt} Pruefungen`)
process.exit(schlecht ? 1 : 0)
