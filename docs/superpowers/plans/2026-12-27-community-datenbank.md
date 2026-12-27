# Community-Datenbank (D1) – Umsetzungsplan

Spec: [`2026-12-27-community-datenbank-design.md`](../specs/2026-12-27-community-datenbank-design.md) · Zweig `community/datenbank`

- [x] 1. Testaufbau: `supabase/tests/000-hilfen.sql`, `backend/scripts/test-db.mjs`, CI-Auftrag „Datenbank“
- [x] 2. Grundlage: Schema `intern`, Einstellwerte, Profile, Schreibprüfung, Wortfilter (`010`)
- [x] 3. Beiträge: anlegen, ändern, löschen, lesen, Reihenfolge, Vermerke (`020`)
- [x] 4. Hinweise und Reaktionen: alle Fälle aus `07` Abschnitt 8 (`030`)
- [x] 5. Melden, Moderation, Mitteilungen, Zeitlauf (`040`)
- [x] 6. Rechte-Matrix (`090`)
- [ ] 7. `db push` nach `umstieg-test`, Startliste, Beispieldaten, Gegenprobe mit echtem Clerk-Token
- [ ] 8. CI grün, Übernahme in `feat/community`, Protokoll
