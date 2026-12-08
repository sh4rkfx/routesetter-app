# Setline — Entwicklungs-Briefing (PRD + Technische Spec)

**Version:** 1.0 · **Status:** Bereit für Umsetzung · **Autor:** Johannes (Product Owner)
**Zielsystem:** Claude Code
**Startpunkt:** Es existiert ein lauffähiger v1-Prototyp (siehe [§10 Aktueller Stand](#10-aktueller-stand)). Dieses Dokument beschreibt das Zielprodukt, meine Requirements und alle bisher getroffenen Entscheidungen.

> **Für Claude Code:** Lies zuerst [§13 Arbeitsanweisungen](#13-arbeitsanweisungen-fur-claude-code). Der bestehende Prototyp (`index.html`) ist die Referenz-Implementierung des Kern-Renderings — dieses Verhalten und die visuelle Sprache müssen erhalten bleiben. Baue nicht neu, was schon funktioniert; refaktoriere es in eine wartbare Struktur.

---

## 1. Kurzbeschreibung

**Setline** ist eine offline-fähige App für **Routensetzer in Boulderhallen**. Der Setzer fotografiert eine echte Wand, legt Griffe und Tritte darüber, plant die Bewegungsabfolge (Beta) und exportiert ein sauberes Topo als Bild. Optional schlägt die App eine Route vor — offline regelbasiert, online (später) per KI in Setzer-Qualität.

Das Produkt ist aus einem Chat-Ergebnis entstanden: einem interaktiven Wand-Topo für die Beispielroute „Feingewicht" (Font 6a, Vertikale, statisch, crimplastig). Dieses Rendering ist das gestalterische Herzstück und der Ausgangspunkt der App.

---

## 2. Problem & Kontext

Routensetzer planen Boulder heute meist auf Papier, im Kopf oder in generischen Zeichen-Apps. Es fehlt ein Werkzeug, das (a) auf der **echten Wand** arbeitet, (b) **Setzer-Logik** kennt (Grade, Griff­typen, Beta, Morpho), (c) **in der Halle ohne Netz** läuft und (d) ein teilbares, professionelles **Topo** ausgibt.

**Nutzungskontext:** Der Setzer steht vor der Wand, hat das Handy in der Hand, oft ohne stabiles Netz. Er will schnell Griffpositionen festhalten, die Beta durchdenken und das Ergebnis mit dem Team teilen.

---

## 3. Zielnutzer

| Persona | Beschreibung | Kernbedürfnis |
|---|---|---|
| **Hallen-Setzer (primär)** | Setzt regelmäßig Routen, kennt Grade & Griffmaterial | Schnell auf echter Wand planen, Beta prüfen, Topo teilen |
| **Hobby-Setzer / Spraywall-Nutzer** | Baut Boulder an Home- oder Spraywall | Eigene Wand fotografieren, Boulder dokumentieren & wiederfinden |
| **Trainer / Guide** | Erklärt Beta an Athleten | Bewegungsabfolge visualisieren, exportieren |

---

## 4. Getroffene Entscheidungen

Diese Punkte sind im Vorgespräch **bereits entschieden** und gelten als gesetzt:

| # | Frage | Entscheidung | Konsequenz |
|---|---|---|---|
| E1 | Kern-Modus v1 | **Editor + Generator kombiniert** | Manuelles Setzen UND Vorschlagsfunktion |
| E2 | Griff-Platzierung | **Foto der echten Wand hochladen & überlagern** | Foto-Handling, Kompression, Overlay-Koordinaten |
| E3 | Plattform | **Installierbar & offline (PWA, in der Halle)** | Keine Laufzeit-Abhängigkeit von Netz/CDN |

### 4.1 Zentraler Architektur-Konflikt (bewusst aufgelöst)

**Offline ⇄ KI-Generierung schließen sich aus.** Ein echter KI-Setter braucht ein Sprachmodell (Netz). „Offline in der Halle" heißt: kein Server. Auflösung:

| Wann | Netz | Funktion |
|---|---|---|
| Zuhause / Planung | online | **KI-Setter** (v2) schlägt Route in Setzer-Qualität vor |
| In der Halle | offline | Editor, Foto-Overlay, Beta, Speichern, Export, **regelbasierter Seed-Generator** |

Der Offline-Seed-Generator ist die Brücke: Er läuft ohne Netz und liefert eine editierbare Griff-Leiter. Der KI-Setter ist ein reines Online-/Planungs-Feature; sein Ergebnis wird gespeichert und danach offline weiterbearbeitet.

---

## 5. Ziele & Nicht-Ziele

### 5.1 Ziele
1. Ein Setzer kann in **unter 3 Minuten** ein vollständiges Topo (Foto + Griffe + Beta) erstellen und als Bild exportieren.
2. Die App ist **vollständig offline** nutzbar, nachdem sie einmal geladen wurde (inkl. gespeicherter Routen).
3. Das exportierte Topo ist **eindeutig lesbar** (Griff-Typ, Rolle, Beta-Reihenfolge, Hand) und teilbar.
4. Der Offline-Seed-Generator liefert einen **plausiblen Grad-abhängigen** Startpunkt, den der Setzer nur noch feinjustiert.
5. Routen sind **lokal persistent** und ohne Cloud/Account wiederauffindbar.

### 5.2 Nicht-Ziele (v1)
1. **Kein Account, keine Cloud-Sync** — Daten bleiben lokal auf dem Gerät. (Multi-Device später.)
2. **Kein Multi-User / keine Kollaboration in Echtzeit.**
3. **Keine 3D-/AR-Wanderkennung.** Foto ist ein flaches 2D-Overlay.
4. **Kein KI-Setter in v1** — bewusst nach v2 verschoben (Offline-Konflikt, siehe §4.1).
5. **Keine automatische Grad-Bewertung** eines gesetzten Boulders (v2-Kandidat).
6. **Keine Hardware-/Wandanbindung** (LED-Spraywalls o. Ä.).

---

## 6. User Stories

Priorisiert, gruppiert nach Fähigkeit. Format: *Als [Nutzer] will ich [Fähigkeit], damit [Nutzen].*

**Wand & Foto**
- Als Setzer will ich ein Foto meiner Wand aufnehmen oder hochladen, damit ich auf der echten Wand plane.
- Als Setzer will ich auch ohne Foto auf einem Raster-Schema setzen, damit ich sofort loslegen kann.

**Griffe setzen**
- Als Setzer will ich per Tipp einen Griff/Tritt platzieren, damit das Setzen schnell geht.
- Als Setzer will ich Griffe ziehen, in Form/Größe/Rolle ändern und löschen, damit ich frei iteriere.
- Als Setzer will ich zwischen realistischen Griff-Typen wählen (Incut, Sidepull, Jug, Sloper, Pinch, Kante …), damit das Topo den echten Griff abbildet.

**Beta**
- Als Setzer will ich pro Griff Hand (LH/RH) und Reihenfolge festlegen, damit die Bewegungsabfolge sichtbar wird.
- Als Setzer will ich die Beta-Linie ein-/ausblenden, damit das Topo je nach Zweck übersichtlich bleibt.

**Generieren**
- Als Setzer will ich mir nach Grad/Winkel/Stil eine Route offline vorschlagen lassen, damit ich einen Startpunkt habe.
- *(v2)* Als Setzer will ich zuhause eine Route per KI in Setzer-Qualität generieren lassen, damit ich Inspiration/Varianten bekomme.

**Verwalten & Teilen**
- Als Setzer will ich Routen lokal speichern, laden und duplizieren, damit ich meine Sets wiederfinde.
- Als Setzer will ich ein Topo als Bild exportieren, damit ich es mit dem Team teilen kann.

**Edge-/Leerzustände**
- Als neuer Nutzer will ich auf einem leeren Board klare Hinweise sehen, damit ich weiß, wo ich anfange.
- Als Setzer will ich bei blockiertem Speicher (z. B. Sandbox) eine verständliche Meldung + Export-Alternative sehen.

---

## 7. Funktionale Requirements

**Priorisierung:** P0 = Muss (v1 nicht auslieferbar ohne), P1 = Soll (Fast-Follow), P2 = Zukunft (Architektur darf es nicht verbauen). „Status" = im Prototyp bereits vorhanden.

### 7.1 Wand & Foto
| ID | Prio | Requirement | Status |
|---|---|---|---|
| FR-WALL-01 | P0 | Foto aufnehmen/hochladen (`accept="image/*"`, inkl. Kamera am Handy) | ✅ |
| FR-WALL-02 | P0 | Foto clientseitig komprimieren (max. Kante ~1400 px, JPEG ~0.82) vor Speicherung | ✅ |
| FR-WALL-03 | P0 | Foto als Overlay-Hintergrund; Griffe liegen darüber, Seitenverhältnis korrekt | ✅ |
| FR-WALL-04 | P0 | Ohne Foto: T-Nut-Raster-Schema als Fallback-Hintergrund | ✅ |
| FR-WALL-05 | P1 | Foto entfernen/ersetzen ohne Griffverlust (Positionen sind normalisiert) | ✅ |
| FR-WALL-06 | P2 | **Zwei-Punkt-Kalibrierung**: zwei Punkte am Foto = bekannter Abstand → echte cm-Skala | ⬜ |

**Akzeptanzkriterien FR-WALL-02:** Given ein 12-MP-Foto, When es geladen wird, Then wird es auf ≤1400 px längste Kante skaliert und als JPEG gespeichert; die App bleibt flüssig (kein UI-Freeze > 500 ms).

### 7.2 Griff- & Tritt-Editor
| ID | Prio | Requirement | Status |
|---|---|---|---|
| FR-EDIT-01 | P0 | Tippen auf leere Fläche platziert Griff/Tritt des aktiven Werkzeugs | ✅ |
| FR-EDIT-02 | P0 | Griff per Drag verschieben; Positionen normalisiert (0–1) gespeichert | ✅ |
| FR-EDIT-03 | P0 | Griff auswählen → Panel: Typ (Hand/Fuß), Form, Größe, Rolle/Notiz, Löschen | ✅ |
| FR-EDIT-04 | P0 | Griff-Formen Hand: Incut, Flat, Sidepull, Kante, Jug, Pinch, Sloper | ✅ |
| FR-EDIT-05 | P0 | Tritt-Formen: Kante, Smear, Chip | ✅ |
| FR-EDIT-06 | P0 | Auto-Nummerierung: Hände H1..Hn, Tritte F1..Fn (nach Erstell-Reihenfolge) | ✅ |
| FR-EDIT-07 | P0 | 8 wählbare Grad-Farben; Umfärben aller Griffe live | ✅ |
| FR-EDIT-08 | P1 | Sidepull zeigt Zugrichtung; Richtung drehbar | ⬜ (Richtung fix) |
| FR-EDIT-09 | P1 | Undo/Redo (mind. 20 Schritte) | ⬜ |
| FR-EDIT-10 | P2 | Zoom/Pan auf großem Foto | ✅ |

### 7.3 Beta
| ID | Prio | Requirement | Status |
|---|---|---|---|
| FR-BETA-01 | P0 | Pro Griff Hand (LH/RH/keine) + Reihenfolge zuweisen | ✅ |
| FR-BETA-02 | P0 | Beta-Linie: getrennte Ketten je Hand (blau=LH, rot=RH) mit Richtungspfeilen | ✅ |
| FR-BETA-03 | P0 | Beta ein-/ausblendbar; Reihenfolge-Badge am Griff | ✅ |
| FR-BETA-04 | P1 | **Beta-Modus als Werkzeug**: Griffe in Reihenfolge antippen statt einzeln im Panel | ⬜ |
| FR-BETA-05 | P2 | Match/Cross/Foot-swap als eigene Beta-Marker | ⬜ |

### 7.4 Generator
| ID | Prio | Requirement | Status |
|---|---|---|---|
| FR-GEN-01 | P0 | **Offline-Seed-Generator**: nach Grad/Winkel/Stil eine editierbare Griff-Leiter erzeugen | ✅ |
| FR-GEN-02 | P0 | Regeln: höherer Grad → kleinere Griffe, größere Abstände, mehr Züge (siehe §9) | ✅ |
| FR-GEN-03 | P0 | Generierte Route ist voll editierbar (kein Read-only) | ✅ |
| FR-GEN-04 | P1 | Seed reproduzierbar über optionalen Seed-Wert (gleiche Eingabe → gleiche Route) | ⬜ |
| FR-GEN-05 | P2 | **KI-Setter (online, v2)** — siehe §11 | ⬜ |

### 7.5 Persistenz, Export, PWA
| ID | Prio | Requirement | Status |
|---|---|---|---|
| FR-DATA-01 | P0 | Routen lokal speichern/laden/löschen (IndexedDB) | ✅ |
| FR-DATA-02 | P0 | Neue Route / Route duplizieren | ✅ (dupl. teilweise) |
| FR-DATA-03 | P0 | „Ungespeicherte Änderungen"-Schutz vor Verlassen/Neu | ✅ |
| FR-DATA-04 | P1 | Route als JSON exportieren/importieren (Backup/Transfer) | ⬜ |
| FR-EXP-01 | P0 | Topo als PNG exportieren (Foto + Overlay + Titelzeile), 2× Auflösung | ✅ |
| FR-EXP-02 | P1 | Griffliste als Text/CSV exportieren (Typ, Position, Rolle) | ⬜ |
| FR-PWA-01 | P0 | Installierbar (Manifest) + offline lauffähig (Service Worker, cache-first) | ✅ |
| FR-PWA-02 | P0 | Keine externen Laufzeit-Ressourcen (Fonts/Skripte lokal/inline) | ✅ |
| FR-PWA-03 | P1 | Update-Hinweis bei neuer App-Version (SW-Update) | ⬜ |

---

## 8. Nicht-funktionale Requirements

| ID | Kategorie | Requirement |
|---|---|---|
| NFR-01 | Offline-First | Nach erstem Laden voll funktionsfähig ohne Netz; **kein** Runtime-Call zu CDNs/Fonts/Analytics |
| NFR-02 | Performance | Interaktion (Setzen/Ziehen) < 16 ms/Frame auf Mittelklasse-Handy; App-Start < 2 s |
| NFR-03 | Mobile-First | Primär Hochformat-Handy; Touch-Targets ≥ 42 px; Safe-Area-Insets respektiert |
| NFR-04 | Barrierefreiheit | Sichtbarer Keyboard-Fokus, `prefers-reduced-motion` respektiert, ausreichende Kontraste |
| NFR-05 | Datenschutz | Alle Daten lokal; keine Übertragung ohne explizite Nutzeraktion (nur v2-KI-Call, opt-in) |
| NFR-06 | Robustheit | Blockierter Storage (Sandbox/Private Mode) → klare Meldung + Export-Fallback, kein Absturz |
| NFR-07 | Wartbarkeit | Klare Modulgrenzen; Rendering-Engine isoliert und testbar |
| NFR-08 | Portabilität | Läuft in aktuellen Chrome/Safari/Firefox (Mobile & Desktop) |

---

## 9. Datenmodell

Aktuell im Prototyp implementiert. Positionen sind **normalisiert (0–1)** relativ zur Board-Fläche, damit sie unabhängig von Fotogröße/Bildschirm skalieren.

```ts
type HandKind = "hand" | "foot";
type HandSide = "L" | "R" | "";        // Beta-Hand, "" = keiner Hand zugeordnet
type HandShape =
  | "incut" | "flat" | "sidepull" | "edge" | "jug" | "pinch" | "sloper"  // hand
  | "chip" | "smear";                                                     // foot

interface Hold {
  id: string;
  kind: HandKind;
  shape: HandShape;
  nx: number;          // 0..1, horizontal
  ny: number;          // 0..1, vertikal (0 = oben)
  size: number;        // ~8..30, relative Griffgröße
  role: string;        // freie Notiz, z. B. "Crux-Zielgriff"
  beta: number | null; // Reihenfolge im Zug, 1-basiert; null = nicht in Beta
  hand: HandSide;
}

interface Route {
  id: string;
  name: string;
  grade: string;       // Font-Skala, z. B. "6a", "6b+"
  style: string;       // "statisch" | "dynamisch" | "technisch" | ...
  angle: string;       // Wandwinkel in Grad als String, "-5" = Platte
  color: number;       // Index in COLORS-Palette
  image: string | null;// komprimiertes JPEG als dataURL, oder null
  imgAspect: number;   // Höhe/Breite des Bildes (für viewBox)
  holds: Hold[];
  created: number;     // epoch ms
  updated: number;     // epoch ms
}
```

**Beta-Ableitung:** Die Beta-Linie entsteht, indem pro Hand (`L`/`R`) alle Griffe mit `beta != null` nach `beta` sortiert und verbunden werden. So bleiben zwei Startgriffe (Match) und Hand-Wechsel korrekt darstellbar.

**Konstanten (Palette / Defaults):** `GRADES`, `COLORS` (8 Farben mit `{n, hi, c, lo}` für Highlight/Basis/Schatten), `SHAPES` (pro `kind`), `SHDEF` (Default-Größe pro Form). Siehe Prototyp.

---

## 10. Aktueller Stand

Ein **lauffähiger v1-Prototyp** existiert als self-contained Web-App (Vanilla JS, keine externen Abhängigkeiten):

| Datei | Inhalt |
|---|---|
| `index.html` | Komplette App (HTML+CSS+JS) — Editor, Foto-Overlay, Beta, Generator, IndexedDB, PNG-Export |
| `manifest.webmanifest` | PWA-Manifest |
| `sw.js` | Service Worker, cache-first |
| `icon-192.png`, `icon-512.png` | Platzhalter-Icons |
| `README.md` | Test-/Hosting-/Install-Anleitung |

**Was funktioniert:** alle mit ✅ markierten Requirements in §7.

**Bekannte Grenzen / offene Punkte im Prototyp:**
- Beta-Zuweisung nur über Griff-Panel (kein dedizierter Beta-Modus, FR-BETA-04).
- Sidepull-Richtung fix (FR-EDIT-08).
- Kein Undo/Redo (FR-EDIT-09).
- Seed-Generator ist eine erste Heuristik — funktional, aber nicht „schön" gesetzt.
- Icons sind Platzhalter.
- „Duplizieren" nur teilweise; JSON-Export fehlt.
- Storage kann in eingebetteten Sandboxes blockiert sein (Meldung + Export-Fallback vorhanden).

**Aufgabe für Claude Code:** Diesen Prototyp als Grundlage nehmen, in eine wartbare Projektstruktur überführen (siehe §12) und die offenen Requirements umsetzen — **ohne** das bestehende Rendering/Verhalten zu verschlechtern.

---

## 11. Rendering-Engine (Signatur — muss erhalten bleiben)

Das visuelle Herzstück. Nicht durch generische Shapes ersetzen.

- **Griffe als organische „Blobs":** geschlossener Catmull-Rom-Pfad mit seed-basiertem Radius-Jitter (deterministisch pro `id`), sodass jeder Griff leicht unterschiedlich aussieht.
- **3D-Anmutung:** radialer Verlauf pro Griff aus `COLORS[color]` — `hi` (Highlight oben-links), `c` (Basis), `lo` (Schatten). Zusätzlich weiche Schlagschatten-Ellipse.
- **Form-Charakter über Skalierung/Jitter:** flat = breit/flach, sidepull = hoch + Richtungspfeil, edge/chip = kantiger (weniger Jitter), smear = flach/transparent, pinch = schmal-hoch, sloper = rund.
- **Grip-Kante:** bei incut/jug/edge eine helle Bogenlinie oben (Incut-Lippe).
- **Tritte:** kleiner, mit gestricheltem Ring in Grad-Farbe, gedämpftes Highlight.
- **Labels:** H1..Hn / F1..Fn mit dunkler Kontur (`paint-order:stroke`) für Lesbarkeit auf Foto.
- **Beta:** gestrichelte Linien je Hand (LH `#6fa8ff`, RH `#ff556e`), Pfeilspitze mittig, Reihenfolge-Badge am Griff (Hand-farbig).
- **Koordinaten:** SVG-`viewBox` = `0 0 1000 {1000*imgAspect}`; Griffe bei `nx*1000`, `ny*viewBoxHeight`.
- **Export:** SVG-Overlay serialisieren, über das (ggf. vorhandene) Foto auf ein Canvas zeichnen (2× Scale), Titelzeile unten, als PNG.

> **Kritisch für PNG-Export:** Im Overlay **keine CSS-Variablen** in SVG-Attributen verwenden — beim Rastern werden sie nicht aufgelöst. Farben als konkrete Hex-Werte setzen (JS berechnet sie aus der Palette).

---

## 12. Offline-Seed-Generator (Regeln)

Deterministisch-heuristisch, läuft offline. Eingabe: `grade`, `angle`, `style`. Aktuelle Regeln (Prototyp) als Basis, in v-nächstes verfeinern:

| Parameter | Regel |
|---|---|
| Anzahl Züge | `clamp(4 + round(gradeIndex*0.7), 4, 10)` |
| Griffgröße | sinkt mit Grad: `clamp(20 - gradeIndex*1.1, 9, 20)` |
| Horizontale Streuung | steigt mit Grad: `clamp(0.10 + gradeIndex*0.012, 0.10, 0.24)` |
| Vertikaler Schritt | `0.82 / (züge+1)` |
| Form-Wahl | höherer Grad → mehr Flat/kleine Crimps; Überhang (>15°) + hoher Grad → Sloper einstreuen |
| Start | zweiter Startgriff (Match) links versetzt |
| Tritte | ~70 % der Zugzahl, kleine Kanten/Smears unter den Handzügen |
| Beta | automatisch alternierend LH/RH, Reihenfolge gesetzt |

**Verbesserungs-Backlog:** Stil berücksichtigen (dynamisch = größere vertikale Schritte, koordinativ = seitliche Volumen-Positionen), Grad-Konsistenz-Check, echte Reach-Grenzen sobald Kalibrierung (FR-WALL-06) existiert.

---

## 13. KI-Setter (v2, online)

Reines Online-/Planungs-Feature. Ergebnis wird in eine `Route` geschrieben und danach offline weiterbearbeitet.

- **Eingabe:** Grad, Stil, Wandwinkel, optional Foto/Wandmaße, optional verfügbares Griff-Inventar.
- **Verarbeitung:** Aufruf eines Sprachmodells (Claude API), Prompt gibt Setzer-Regeln + gewünschtes **striktes JSON-Schema** vor, das exakt dem `Hold[]`-Format entspricht (nx/ny/kind/shape/size/role/beta/hand). Antwort parsen, validieren, in aktuelle Route laden.
- **Fehlerfälle:** kein Netz → Feature deaktiviert mit Hinweis auf Seed-Generator; ungültiges JSON → Retry/Meldung.
- **Datenschutz:** opt-in, klar kommuniziert (einziger Fall, in dem Daten das Gerät verlassen — NFR-05).
- **Schlüssel/Backend:** API-Key **nicht** im Client. Falls online, kleiner Proxy/Serverless-Endpoint nötig — bewusst getrennt von der Offline-App halten.

---

## 14. Architektur & Tech-Stack

### 14.1 Empfehlung
Aktuell ist v1 eine einzelne HTML-Datei (Vanilla). Für nachhaltige Entwicklung in Claude Code empfehle ich den Umstieg auf ein **build-basiertes Projekt, dessen Output vollständig statisch & offline** ist:

| Option | Für | Gegen | Empfehlung |
|---|---|---|---|
| **A: Vanilla single-file (Status quo)** | Null Build, maximal simpel offline | schlecht wartbar/testbar bei Wachstum | nur wenn App klein bleiben soll |
| **B: Vite + TypeScript, Vanilla/kein Framework** | leichtgewichtig, typsicher, testbar, PWA-Plugin | etwas Setup | ✅ **empfohlen für v1→v2** |
| **C: Vite + TS + React/Preact** | komfortabel bei komplexer UI | Bundle größer, Overkill für Canvas-lastige App | erst wenn UI-Komplexität stark steigt |

**Harte Randbedingung für jede Option:** Der **Build-Output darf keine Laufzeit-Requests** stellen (Fonts, Skripte, Analytics inline/lokal). PWA via `vite-plugin-pwa` (Workbox) für Precache & Update-Handling.

### 14.2 Vorgeschlagene Modulstruktur (Option B)
```
src/
  model/        route.ts, hold.ts, palette.ts        // Typen, Konstanten, Validierung
  render/       engine.ts (Blob/Shading/Beta), export.ts (PNG)
  editor/       pointer.ts (add/move/select), tools.ts, sheet.ts
  generator/    seed.ts (offline-Regeln)             // §12
  ai/           setter.ts (v2, online, Claude API)   // §13, klar getrennt
  storage/      db.ts (IndexedDB), backup.ts (JSON)
  ui/           app.ts, meta.ts, library.ts, toast.ts
  pwa/          registerSW.ts
tests/          engine.test.ts, seed.test.ts, storage.test.ts
public/         manifest.webmanifest, icons, index.html
```

### 14.3 Persistenz
- **IndexedDB** (Store `routes`, keyPath `id`) — verkraftet komprimierte Fotos.
- Kein localStorage (Größenlimit; in Sandboxes blockiert).
- Optionaler **JSON-Export/-Import** als geräteübergreifendes Backup (FR-DATA-04).

---

## 15. Meilensteine (Phasing für Claude Code)

| Phase | Inhalt | Requirements |
|---|---|---|
| **M0 – Refactor** | Prototyp in Projektstruktur (Option B) überführen; Rendering-Engine isolieren; Tests für Engine & Modell | §14, NFR-07 |
| **M1 – Editor-Feinschliff** | Beta-Modus als Werkzeug, Undo/Redo, Sidepull-Richtung, Route duplizieren, JSON-Backup | FR-BETA-04, FR-EDIT-08/09, FR-DATA-02/04 |
| **M2 – Kalibrierung & Grad-Check** | Zwei-Punkt-Kalibrierung, cm-Skala, Reach-/Morpho-Warnung, Grad-Konsistenz-Check | FR-WALL-06, §12-Backlog |
| **M3 – PWA-Politur** | SW-Update-Hinweis, echte Icons, Install-Flow, Griffliste-Export (CSV) | FR-PWA-03, FR-EXP-02 |
| **M4 – KI-Setter (online)** | Claude-API-Anbindung, JSON-Schema-Prompt, Proxy, opt-in-Flow | FR-GEN-05, §13 |

---

## 16. Akzeptanzkriterien (Auswahl, Given/When/Then)

- **Offline-Betrieb:** Given die App wurde einmal über HTTPS geladen, When das Gerät offline geht, Then bleiben Setzen, Beta, Speichern, Laden und Export voll funktionsfähig.
- **Positions-Stabilität:** Given eine Route mit Griffen, When das Foto entfernt/ersetzt wird, Then behalten alle Griffe ihre relative Position (normalisiert).
- **Export-Treue:** Given ein Topo mit Foto + Beta, When exportiert wird, Then enthält das PNG Foto, alle Griffe in korrekter Farbe/Position, Beta-Linien und Titelzeile, ohne fehlende Farben.
- **Seed-Plausibilität:** Given Grad „7a", When ich seede, Then sind die Griffe im Schnitt kleiner und weiter auseinander als bei „5a", und die Route ist voll editierbar.
- **Robuster Storage:** Given Storage ist blockiert, When ich speichern will, Then erhalte ich eine klare Meldung und die Export-Alternative, ohne Absturz.

---

## 17. Offene Fragen

| # | Frage | Wer entscheidet | Blockierend? |
|---|---|---|---|
| Q1 | Stack A vs. B vs. C (§14.1) — endgültige Wahl | Johannes | für M0 |
| Q2 | KI-Setter: Backend/Proxy-Weg für den API-Key (§13) | Johannes/Eng | für M4 |
| Q3 | Griff-Inventar (eigene Marken/Sets) — Umfang & Datenquelle | Johannes | für M2+ |
| Q4 | Reicht Font-Skala, oder auch V-Scale/Farbkreis-Grade der Halle abbilden? | Johannes | nein |
| Q5 | Braucht es Mehrsprachigkeit (DE/EN) im UI? | Johannes | nein |

---

## 18. Arbeitsanweisungen für Claude Code

1. **Bestehenden Prototyp respektieren.** `index.html` ist die funktionale & visuelle Referenz. Refaktoriere in die Struktur aus §14.2, aber verschlechtere Rendering/UX nicht. Bei Zweifel: Verhalten des Prototyps ist maßgeblich.
2. **Offline-First ist nicht verhandelbar (NFR-01).** Kein Runtime-Fetch zu CDNs, Google Fonts, Analytics. Alles inline/lokal/gebundlet.
3. **Rendering-Engine isoliert & getestet.** Blob-Erzeugung ist deterministisch pro `id` — Snapshot-/Unit-Tests dafür.
4. **PNG-Export-Falle beachten (§11):** keine CSS-Variablen in SVG-Attributen; Farben konkret setzen.
5. **KI-Code strikt getrennt (`src/ai/`).** Die Offline-App darf ohne dieses Modul voll funktionieren. Kein API-Key im Client.
6. **Klein & testbar committen**, entlang der Meilensteine (§15). Pro PR: Zweck, betroffene Requirement-IDs, Testnachweis.
7. **Barrierefreiheit & reduced-motion** von Anfang an mitführen (NFR-04).
8. **Datenmodell §9 ist die Wahrheit.** Änderungen nur mit Migrationspfad für gespeicherte Routen.

---

## Anhang A — Glossar (Setzer-Begriffe)

| Begriff | Bedeutung |
|---|---|
| **Beta** | Die Bewegungsabfolge, wie ein Boulder geklettert wird |
| **Crux** | Der schwerste Einzelzug/-abschnitt |
| **Zone** | Wertungspunkt etwa auf halber Höhe (Wettkampf) |
| **T-Nut** | Einschlaggewinde-Raster in der Wand zum Verschrauben von Griffen |
| **Font-Skala** | Fontainebleau-Grade (4, 5a … 7b …), im Bouldern üblich |
| **Morpho** | Zug, der stark von Körpergröße/Reichweite abhängt (zu vermeiden bei fairem Setzen) |
| **Sidepull / Pinch / Sloper / Jug / Incut / Crimp** | Griff-Typen nach Nutzung/Form |
| **Match** | Beide Hände am selben Griff |
| **Smear** | Reibungstritt ohne Kante |

## Anhang B — Referenz-Route als Fixture („Feingewicht", Font 6a)

Als Beispiel-/Test-Datensatz nutzen (Vertikale, statisch, crimplastig; 6 Handzüge, Crux = statischer Eindrehzug über hohem Außenfuß). Griffe H1–H7, Tritte F1–F5, Beta-Ketten LH: H1→H4→H6, RH: H2→H3→H5→H7. Dient als Golden-Sample für Rendering- und Export-Tests.
