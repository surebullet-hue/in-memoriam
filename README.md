# In Memoriam

Visualisierung ziviler Opfer bewaffneter Konflikte. Jeder Punkt ist ein Mensch. Eine Wolke pro Konflikt, Form aus den Orten der Ereignisse, Tiefe aus der Zeit (jüngste vorne), Opfer eines Ereignisses stehen beieinander. three.js mit WebGPU (Fallback WebGL 2), optimiert für Desktop.

Die Daten werden **nicht im Browser** abgefragt, sondern regelmäßig von einer GitHub Action geholt, aufbereitet und als fertige Dateien zusammen mit der Seite veröffentlicht. Besucher:innen müssen nichts tun, die Seite lädt sofort die aktuellen Wolken. Zugangsdaten zu den APIs bleiben geheim.

## Aufbau

```
index.html                 die Seite
src/layout-core.js         Anordnung der Punkte (gemeinsam für Browser und Build)
src/worker.js              Web Worker für den Testmodus und eigene Dateien
fonts/                     Satoshi (Fontshare, Indian Type Foundry)
scripts/build-data.mjs     holt die Daten und berechnet alles vorab
.github/workflows/deploy.yml   baut die Daten und veröffentlicht auf GitHub Pages
```

Beim Build entsteht `data/` mit `meta.json`, `pos.bin`, `time.bin`, `idx.bin`. Fehlt dieser Ordner, startet die Seite im Testmodus mit Platzhaltern.

## Einrichten auf GitHub (einmalig, ca. 10 Minuten)

1. **UCDP-Token beantragen** (kostenlos): Anleitung unter https://ucdp.uu.se/apidocs/. Das Token wird im Header `x-ucdp-access-token` mitgeschickt, Kontingent 5.000 Anfragen pro Tag. Ein Build braucht nur ein paar hundert.
2. **Repository anlegen** auf github.com, z. B. `in-memoriam`. Für kostenloses GitHub Pages muss es **öffentlich** sein (privat geht mit einem bezahlten Plan).
3. **Dateien hochladen**: im Repo „Add file → Upload files“, den Inhalt dieses Ordners hineinziehen (inklusive des versteckten Ordners `.github`; am Mac im Finder mit `Cmd + Shift + .` sichtbar machen), „Commit changes“.
   Falls der Ordner `.github` beim Hochladen fehlt: „Add file → Create new file“, als Dateiname `.github/workflows/deploy.yml` eintippen und den Inhalt der Datei aus diesem Paket hineinkopieren.
4. **Token als Secret hinterlegen**: Repo → Settings → Secrets and variables → Actions → „New repository secret“, Name `UCDP_TOKEN`, Wert = dein Token.
5. **GitHub Pages aktivieren**: Repo → Settings → Pages → bei „Source“ **GitHub Actions** wählen.
6. **Ersten Lauf starten**: Repo → Actions → „Daten aktualisieren und veröffentlichen“ → „Run workflow“. Nach ein paar Minuten steht die Adresse der Seite im Lauf (meist `https://<benutzername>.github.io/in-memoriam/`).

Danach aktualisiert sich alles automatisch **jeden Montag** und bei jeder Änderung am Repo.

### Optionale Einstellungen

Unter Settings → Secrets and variables → Actions → Tab **Variables**:

| Variable | Wirkung | Beispiel |
|---|---|---|
| `FROM_YEAR` | nur Ereignisse ab diesem Jahr (Standard 2020, alle Jahre: `1989`) | `2010` |
| `CAP` | Höchstzahl Punkte (älteste fallen weg) | `1500000` |
| `UCDP_GED_VERSION` | feste GED-Version statt automatischer Erkennung | `25.1` |

Das Skript erkennt die neueste GED-Version automatisch und ergänzt die monatlichen, vorläufigen **Candidate**-Datensätze für die Zeit danach.

## Geschichten (Memorial)

Weiße Ringe in der Wolke markieren Menschen, deren Geschichte auf [Memorial](https://memorial.everycasualty.org/) von Every Casualty Counts dokumentiert ist. Ein Klick fliegt die Kamera zum Punkt, dunkelt den Rest ab und zeigt Name, Ort, Datum, eine Kurzfassung und den Link zur ganzen Geschichte. Pfeiltasten wechseln zur nächsten Geschichte, Esc führt zurück.

Die Auswahl liegt in `stories/stories.json` und wird von Hand gepflegt:

- `text` ist eine eigene, kurze Zusammenfassung, nicht der Originaltext. Die vollständige Geschichte bleibt auf Memorial (`url`).
- `match` enthält Ländernamen, über die der Punkt in der passenden Wolke gesucht wird (UCDP schreibt z. B. „Myanmar (Burma)“, „DR Congo (Zaire)“, Gaza unter „Israel“). Gewählt wird das Ereignis im selben Land mit dem nächstliegenden Datum. Im Testmodus werden die Ringe reihum auf die Wolken verteilt.
- `photo` ist derzeit die Bild-URL auf Memorial, das Foto wird von dort geladen (mit Quellenangabe und Link). Nach einer Freigabe durch Every Casualty Counts besser eine lokale Kopie nach `stories/photos/` legen und den Pfad eintragen. `photoPos` legt den Ausschnitt im Kreis fest, `photoZoom` zoomt bei Ganzkörperfotos auf das Gesicht. Ohne Foto erscheint ein Kreis mit Punkt. Fotos werden schwarzweiß gezeigt.
- In der Vorschau in Claude erscheinen die Fotos nicht, weil dort keine externen Bilder geladen werden dürfen. Auf GitHub Pages funktionieren sie.
- Wird eine Geschichte auf Memorial geändert oder entfernt, hier ebenso anpassen oder löschen.

## Lokal testen

Voraussetzung: Node.js 20 oder neuer.

```bash
# mit einer heruntergeladenen UCDP-GED-CSV (https://ucdp.uu.se/downloads/)
node scripts/build-data.mjs --csv GEDEvent_v25_1.csv

# oder direkt über die API
UCDP_TOKEN=dein-token node scripts/build-data.mjs

# Seite starten und http://localhost:8080 öffnen
python3 -m http.server 8080
```

Die Seite muss über einen Webserver laufen, ein Doppelklick auf `index.html` funktioniert nicht (Browser blockieren dann Worker und Datenabruf).

## Andere Hosting-Anbieter

Netlify, Cloudflare Pages oder Vercel funktionieren genauso:

- Build-Befehl: `mkdir -p site && cp -r index.html fonts src stories site/ && node scripts/build-data.mjs --out site/data`
- Ausgabeordner: `site`
- Umgebungsvariable: `UCDP_TOKEN`

## ACLED (experimentell)

```bash
ACLED_EMAIL=… ACLED_PASSWORD=… node scripts/build-data.mjs --source acled
```

Bei ACLED wird nach Land gebündelt, da es keinen Konfliktnamen gibt. Bitte vor einer Veröffentlichung die Nutzungsbedingungen von ACLED prüfen bzw. ACLED kontaktieren: Sekundärprodukte und Rohdaten-Weitergabe sind eingeschränkt. Die Seite bietet keine Rohdaten zum Download an.

## Quellenangabe

Bei Veröffentlichung UCDP zitieren, z. B.:
Sundberg, Ralph and Erik Melander (2013) Introducing the UCDP Georeferenced Event Dataset. Journal of Peace Research 50(4).
Für die Candidate-Daten: Hegre, Håvard, Mihai Croicu, Kristine Eck and Stina Högbladh (2020) Introducing the UCDP Candidate Events Dataset. Research & Politics 7(3).

## Schrift

Satoshi von Indian Type Foundry über Fontshare, ITF Free Font License.
