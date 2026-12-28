# Neue App-Struktur (D3) – Umsetzungsplan

Spec: [`2026-12-27-app-struktur-design.md`](../specs/2026-12-27-app-struktur-design.md) · Zweig `community/app-struktur` · je Schritt Test zuerst

- [x] 1. `neueStruktur()` mit Test: App ja, Website nein, `?ansicht=app` nur in der Test-Umgebung
- [x] 2. Gehtempo als gemerkte Einstellung (`einstellungen/gehtempo.ts`), Einstellungen als eigenes Bauteil, von Eingabe und Menü benutzt
- [x] 3. `Navileiste` mit Plus; heutige Leiste für die Website unverändert
- [x] 4. `Kopfmenue` (Blatt, Fokus, Escape, reduzierte Bewegung) und Platz im `Seitenrahmen`
- [x] 5. Eingabe in der App entschlacken, Rechtsseiten und Tour aus dem Menü
- [x] 6. Tourtexte und Tourziele für die App
- [x] 7. Gerätematrix um die App-Ansicht erweitern (Leiste, ☰ überall an derselben Stelle, 44 px, hell und dunkel)
- [x] 8. Bilder in Hell und Dunkel durchsehen, `DESIGN.md` nachziehen, CI, `feat/community`
- [ ] 9. Julian: `test.umstieg.online/?ansicht=app`, danach TestFlight-Testbau
