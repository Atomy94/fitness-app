# Fitness-App – Projektbeschreibung für Claude

Persönliche Fitness-, Ernährungs- und Gesundheits-App für **einen** Nutzer ohne Programmierkenntnisse.
Erkläre jeden Schritt, den der Nutzer selbst machen muss, in einfachen Worten auf Deutsch. Triff technische
Entscheidungen selbst und begründe sie kurz. Frag nur, wenn eine Entscheidung die Nutzung betrifft.

## Was die App ist

- Progressive Web App (PWA) für iPhone/Safari, zum Homescreen hinzugefügt, funktioniert offline.
- Kein eigener Server, keine Internet-Datenbank, keine kostenpflichtigen Dienste, kein Tracking, keine CDNs, **keine fremden Bibliotheken** (einzige Ausnahme auf Wunsch des Nutzers: Barcode-Erkennung in `js/fremd/`, lokal mitgeliefert).
- Daten liegen auf dem Gerät in IndexedDB. Hosting der Dateien: GitHub Pages.
- **Ausnahme auf ausdrücklichen Wunsch des Nutzers (seit 1.2):** optionale Verbindung zur eigenen Dropbox als Schnittstelle zu Claude. Dann liegen Stand, Rezepte und Sicherung zusätzlich im App-Ordner seiner Dropbox. Ohne Verbindung bleibt alles lokal.
- **Zweite Ausnahme (Auftrag vom 28.12.2026):** Für die Barcode-Suche und (seit 1.58) die Textsuche darf die App Open Food Facts abfragen: nur `world.` und `search.openfoodfacts.org`, nur beim Scannen oder auf Knopfdruck beim Suchen, ohne persönliche Daten. Alles andere bleibt lokal. Erzwungen durch die Content-Security-Policy in `index.html`.
- **Eigenes Essens-Tracking (ersetzt Yazio) wurde in 5 Punkten gebaut:** 1 Lebensmittelliste (1.34, fertig) · 2 Erfassen (1.35, fertig) · 3 Barcode (1.36, fertig; Kamera auf dem iPhone noch zu prüfen) · 4 Parallelbetrieb (1.37, fertig) · 5 Claude-Schnittstelle (1.38, fertig). Oberste Regel: ein Eintrag muss so schnell gehen wie in Yazio (häufige Mahlzeiten 2–3 Tipps); „schnell“ schlägt „vollständig“.
- Tageswerte der Ernährung kommen aus den eigenen Einträgen (seit 1.35) oder, aus Yazio über den Claude-Import, je nach „Ernährungsquelle“ (seit 1.37). Beides wird nie vermischt.
- Rezepte (seit 1.1) dienen zum Nachschlagen und lassen sich wie Lebensmittel eintragen.
- Fortschrittsfotos (seit 1.18) liegen auf dem Gerät und, wenn verbunden, im Dropbox-Ordner `fotos/`, nie im Repository.
- Noch nicht enthalten: Rezeptrechner mit Topfgewicht. Schlafphasen und HRV aus dem Xiaomi Band: App bereit, Kurzbefehl wird ergänzt, sobald das Band da ist.

## Feste Regeln

1. **Niemals persönliche Daten ins Repository.** `health-data.json`, `README-health-data.md`, Sicherungen und die Prompt-Datei stehen in `.gitignore`. Vor jedem Commit `git status` prüfen. Der Hook `.githooks/pre-commit` bricht ab, wenn solche Dateien dabei sind (aktiv über `git config core.hooksPath .githooks`). Beispiele und Tests nur mit erfundenen Werten.
2. **Ziele, Grenzwerte und Trainingsplan stehen in den Daten, nicht im Code.** Im Code stehen nur Schlüssel, Bezeichnungen und Startwerte (`js/core/ziele.js`, `js/core/state.js`).
3. **Ziele haben `gueltig_ab`.** Vergangene Tage werden mit dem damals gültigen Wert bewertet. Gilt auch für den Wochenplan (`plan.wochenplanAlt`): gesichert wird vor jeder Änderung, je Datum einmal; „gelten ab“ springt an jedem neuen Tag auf heute (seit 1.68).
4. **Drei Bereiche bleiben immer einzeln sichtbar:** Ernährung, Training, Schritte. Seit 1.9 gibt es auf Wunsch des Nutzers zusätzlich eine Tages- und Wochenwertung in Prozent; sie darf nie allein stehen, sondern wird immer zusammen mit den drei Bereichsbalken gezeigt. (Die frühere Regel „kein Gesamtwert, keine Serien“ hat der Nutzer am 16.11.2026 ausdrücklich aufgehoben.)
5. **Täglicher Eintrag höchstens 2 Minuten:** wenige Felder, Vorbelegung, nichts doppelt.
6. Oberfläche komplett Deutsch, Zahlen deutsch (`fmt`), Komma-Eingabe (`parseZahl`), Datum TT.MM.JJJJ, Woche ab Montag, Zeitzone Europe/Berlin (`heute()`).
7. Nach jedem funktionierenden Schritt: Tests laufen lassen, Commit mit verständlicher deutscher Beschreibung.
8. Bei jeder Änderung: diese Datei aktuell halten. Bei Änderungen am Import zusätzlich `IMPORT-FORMAT.md`.
9. **Bei jedem Update** `VERSION` in `js/version.js` UND `sw.js` gleich erhöhen, neue Dateien in `DATEIEN` (`sw.js`) eintragen. Ein Test prüft beides.

## Befehle

```
npm test      # alle automatischen Tests (Node, ohne Abhängigkeiten)
npm start     # Vorschau auf http://localhost:5173
npm run icons # App-Symbole neu erzeugen
npm run mini  # Vorschaubilder der Übungen neu erzeugen (vorher: npm install --no-save --no-package-lock sharp, nur auf dem Computer)
```

Auf `localhost` ist der Service Worker aus (Änderungen sofort sichtbar). Offline-Test: `http://localhost:5173/?offline=1`.

## Aufbau

Reines HTML/CSS/JavaScript (ES-Module), kein Build-Schritt. Die Dateien im Ordner sind die App.

```
index.html              Grundgerüst, untere Navigation
manifest.webmanifest    PWA-Angaben
sw.js                   Service Worker (Offline-Cache, Version)
css/app.css             gesamtes Aussehen; oben der Variablen-Block des Design-Systems (nur dunkel)
bilder/uebungen/        Übungsbilder (WebP): eigene/ = eigene Illustrationen (900 × 600), mini/ = Vorschaubilder daraus
icons/                  App-Symbole und Startbilder (erzeugt von tools/make-icons.mjs)
js/app.js               Einstieg, Navigation (#heute, #essen, #training/…, #fortschritt, #kalender, #schlaf, #trends, #tag/DATUM, #fotos, #rezepte, #lebensmittel, #checkin, #cloud, #mehr/… inkl. #mehr/modus)
js/store.js             Datenstand im Speicher, Speichern, Wechsel echte Daten/Testdaten
js/db.js                IndexedDB-Hülle
js/cloud.js             Dropbox-Abgleich mit Schutz der Sicherung (pruefe, standHolen, standBehalten): hochladen, Eingang abholen, Fotos abgleichen, automatisch beim Öffnen/nach Änderungen
js/fotos.js             Fortschrittsfotos: verkleinern, in IndexedDB speichern, löschen, Abgleich mit Dropbox fotos/
js/scanner.js           Kamera und Barcode-Erkennung, verständliche Kamera-Fehlermeldungen
js/fremd/               unverändert: barcode-detector 3.2.6, zxing-wasm 3.1.9 (nur Reader), LIZENZEN.txt
js/version.js           Versionsnummer
js/core/                REINE LOGIK ohne Bildschirm-Code (in Node testbar)
  bearbeiten.js         Gespeicherte Krafteinheit ändern (Arbeitskopie, Prüfung, Übernehmen; Zeiten bleiben)
  ablesen.js            Wisch-Anzeige der Graphen: nächster Datenpunkt, Datumstext, Lage der Karte, Wischrichtung
  datum.js              Datum, Wochen, Berlin-Zeit
  zahl.js               deutsche Zahlen lesen/ausgeben
  state.js              Aufbau der Daten, Startzustand, Standardplan
  ziele.js              Zielschlüssel, zielWert(datum), minimalAktiv/urlaubAktiv, Wochenplan je Datum (im Urlaub null)
  lebensmittel.js       Lebensmittel: 8 Werte pro 100 g, parseMenge (Komma, Brüche), alsAuswahl/berechne (auch Rezepte), tippfehlertolerante Suche
  essen.js              Einträge je Tag und Mahlzeit, tagWerte() (gültige Tageswerte), Vorlagen, zuletzt verwendet, Favoriten, Wiederholen
  barcode.js            Prüfziffer, UPC → EAN, Open Food Facts lesen (holeProdukt, sucheOnline, fetch wird übergeben), Fehlwert-Regel, Barcodes merken
  vergleich.js          Yazio gegen App je Tag, durchschnittliche Abweichung, Anzahl und Uhrzeiten der Einträge
  ereignisse.js         Ereignisse und Phasen: phasen() (Ereignisse + Modus-Zeiträume), phasenFlaechen(), beschriftungen(), Prüfung
  uebungsinfo.js        Übungsinfos: feste Muskelliste, Zuordnung über Name/Aliase, Import übernehmen, was noch fehlt
  uebungsbilder.js      Mitgelieferte Übungsbilder: Zuordnung Übung → Dateien, Eintragen in die Übungsinfos
  muskelflaechen.js     Muskelkarte: Umriss und Flächen je Muskel (vorne/hinten), Rolle und Textbeschreibung
  trends.js             Trends: Zeitraum- und Reihen-Auswahl, 7-Tage-Schnitte, Korridor, Krafteinheiten je Woche, Werte eines Tages
  monate.js             Monatsvergleich: Werte je Kalendermonat, Pfeile (gut/schlecht), Text für Claude
  kraftfamilien.js      Startwerte des Kraft-Index: Familien, Vergleichsgruppen, Varianten- und Bandfaktoren
  kraftindex.js         Kraft-Index je Woche und Familie, nicht zugeordnete Übungen, Sätze ohne Band
  tempo.js              Tempo (Regression 4 Wochen), Prognose (4 und 8 Wochen), Ausschluss von Phasen, Vergleich mit dem Zielpfad
  modus.js              Modus je Zeitraum (normal/minimal/urlaub): modusAm, modusEintragen (schneidet Überschneidungen aus), modusBeenden
  urlaub.js             Urlaubsmodus: Studio-Zähler, Referenzgewicht, Halten, Vorschlag A/B, Rückkehr, Check-in-Einordnung, Vorlage Gym A/B/Band-Zirkel
  bewertung.js          alle Farbregeln, Wochenwertung, 7-Tage-Schnitt, Zielpfad
  import.js             Claude-Import (prüfen, Vorschau, anwenden)
  erstimport.js         health-data.json → App-Stand
  checkin.js            Wochenwerte und Text für Claude
  tagestext.js          Tagesstand als kurzer Text („An Claude schicken“ auf „Heute“)
  dropbox.js            Dropbox-API (OAuth mit PKCE ohne Weiterleitung, Dateien), fetch wird übergeben
  tastatur.js           Freier Bereich über der iPhone-Tastatur (für sheet())
  schutz.js             Schutz der Dropbox-Sicherung: Umfang, deutlichKleiner, Geräteerkennung, datierte Sicherungen, Auto-Importe nachtragen
  eingang.js            Eingang verarbeiten: Auto-Importe je Datum auf die neueste Datei eindampfen, konfliktfrei nach erledigt/ verschieben, optional ohne Vorschau übernehmen
  claude-dateien.js     Inhalte für Claude: stand.md, rezepte.md, lebensmittel.md, uebungen.md, LIESMICH-fuer-Claude.md, Sicherung, Export
  rezepte.js            Kategorien, Nährwertfelder, Übernahme aus dem Archiv, Portion aus 100-g-Werten
  wertung.js            Tages- und Wochenwertung in Prozent (Gewichte und Grenzen aus den Zielen)
  vorschlag.js          Abend-Vorschläge „Für heute noch“ (rein rechnerisch), Startwerte der Snack-Liste
  satzzeit.js           Satz- und Pausenzeiten: Satzbeginn/-ende auf der Trainingsuhr, gemessene Pausen, Speichern, Auswertung
  check.js              Check vor dem Training: Stufe aus drei Antworten, Vorschlag auf die Übungsliste anwenden
  fotos.js              Fotos: Dateinamen, Termine, Vorher/Nachher-Auswahl, Messwerte zum Termin, Abgleichplan, Tageszeit, Erinnerungen (fällig, vor dem Urlaub)
  schlaf.js             Schlaf je Nacht, Phasenanteile, Wochenschnitt, Verlauf, Vorbelegung des Checks (schlafNote), Abend-Hinweis (schlafHinweis)
  halten.js             Halte-Timer: Vorlauf, Stand, je Seite, Ergebnis
  signal.js             Zeitplan der Töne am Pausenende
  wach.js               Bildschirm anlassen während des Trainings (Screen Wake Lock, still ohne Unterstützung)
  band.js               Widerstandsbänder: Reihenfolge (einstellungen.baender), nächstes Band, bandSteigerung, Vorbelegung, bandVerlauf (Stufen)
  volumen.js            Kennzahl „Bewegtes Gewicht“ je Krafteinheit und Vergleich mit der letzten gleichen Namens
  cardio.js             Cardio: kmText ("ca." bei geschätzt), pulsText, cardioStatistik (km nur gemessen, geschätzt getrennt, längste Strecke), pulsVerlauf (Fußball)
  kraft.js              Verlauf je Übung (Gewicht × Wdh.), Kennzahlen, Vergleich zur Vorgänger-Einheit
  navigation.js         5 Reiter, Heimat-Reiter je Bildschirm, „Zurück“ zur Herkunft
  gewicht.js            gewichtKurz(): 7-Tage-Schnitt, Vorwoche, 4 Wochen Verlauf für die Karte auf „Heute“
  lage.js               laufendeFarbe()/laufendeBereiche()/naehrZiel()/kcalRest() für den laufenden Tag, Lage des laufenden Tages (Auf Kurs/Knapp/Drüber) für Status-Pille und Lichtschein
  demo.js               Testdaten (3 Wochen, erfunden)
js/ui/                  Bildschirme, je ein Modul
  dom.js                Grundlagen: h(), karte(), Felder, Punkte, Diagramm (eigenes SVG)
  bausteine.js          Bausteine des Design-Systems: halbring, kennzahl, statusPille, listenZeile, plusKnopf, sheet, bestaetige, melde, umschalter, funke (kleine Verlaufslinie), setzeSchein
  ablesen.js            Wisch-Anzeige: ablesbar() (Linie, Punkt, Glaskarte), vorleseListe() für VoiceOver
  trends.js (#trends, kombiGraph())  tempo.js (tempoKarte())  kraftindex.js (kraftIndexKarte(), #mehr/kraftindex)  monate.js (monatsKarte())
  ereignisse.js (ereignisKarte(), #mehr/ereignisse)
  heute.js  essen.js (#essen, #essen/DATUM, essenEintragen())  kalender.js  tag.js  training.js  schlaf.js  fortschritt.js  mehr.js  lebensmittel.js (#lebensmittel; mengenRechner(), lebensmittelFormular())  scannen.js (scannen(), bestaetigung())  online.js (onlineSuchen())  vergleich.js (#mehr/vergleich, quelleKarte())  rezepte.js (#rezepte)  fotos.js (#fotos)  checkin.js (#checkin)  bildschirme.js (SCREENS: Adresse → Funktion)  bearbeiten.js (#training/bearbeiten/ID)  darstellung.js (#mehr/darstellung)  uebungsbild.js (uebungsBilder(), bildVollbild())  muskelkarte.js (muskelKarte())  ausfuehrung.js (ausfuehrungKnopf(), ausfuehrungInhalt())  schicken.js (schickenKnopf(), anClaude(): kopieren + Teilen-Menü)
  symbole.js (eigene SVG-Symbole; uebungsArt(name) ordnet Übungen/Sportarten Symbol und Farbgruppe zu; kachel())
  wertung.js (Anzeige der Wertung: große Zahl + drei Bereichsbalken)
  cloud.js (#cloud, Claude-Verbindung)  vorschau.js (Import-Vorschau, von Einfüge-Import und Dropbox-Eingang benutzt)
tests/                  node:test – speichern (getrennte Datenbank-Verbindung, Meldung, kein falscher Erfolg), tastatur (Maße, sheet() folgt der Tastatur, Suchfelder ohne Kontakt-Leiste), schutz (echter Abgleich mit nachgebauter Dropbox und zwei Geräten, Moduswechsel an jeder Stelle), schlafeingabe (Stunden/Minuten, Herkunft, Schreibweise), salz (Grenzen, Vorschau, Protokoll, Handwert), onlinesuche (Anfrage, Reihenfolge, 429, ohne Netz, Limit, Fehlwert-Regel), volumen (je Seite, je Hand, Halteübungen, Vergleich), lauf (Zeitfeld, Tempo, Uhrwerte bei Kraft, Import, Schmerz-Check, Steigerungshinweis), uebungsinfo (Import, Aliase, uebungen.md, Bilder, Umstieg auf eigene Illustrationen, Vollbild, Fenster „Ausführung“), muskelkarte (Flächen vollständig, Ansicht, Einfärbung, Beschreibung), thema (Dunkel, Hell, Wie iPhone), schicken (Tagestext, Kopieren/Teilen/Abbruch), bearbeiten (Sätze ändern, Zeiten bleiben, Neuberechnung, Oberfläche), erreichbar (folgt allen Links ab der Leiste, ruft jede Funktion auf), ablesen (Punktfindung, Ränder, Wischen/Scrollen, Vorlesen; finger() in dom-nachbau.mjs), monate (Schnitte, laufender Monat, Pfeile, Phasentage, Text), kraftindex (Varianten, Band, Halten, Basis, neue Geräte, wenig Daten), tempo (Regression, Prognose, Ausschluss, zu wenig Daten, falsche Richtung), trends (Zeitraum, Reihen, Korridor, Antippen, Kombi-Graph), ereignisse (Phasen, Import, Flächen, bestehende Graphen unverändert; dom-nachbau.mjs = kleiner DOM-Nachbau, graph-beispiele.mjs), mahlzeit (Import mahlzeit gültig/ungültig, Mahlzeiten in stand.md), vergleich (Quelle je Tag, Umstellen, Abweichung, Uhrzeiten), barcode (Prüfziffer, UPC, Open Food Facts nachgebaut, kJ, ohne Netz, Merkliste, Paket unverändert), essen (Tageswerte aus Einträgen, „mind.“, getrennt von Yazio, Vorlagen, Wiederholen, zuletzt verwendet), lebensmittel (Mengen, Portionen, Topf-Anteile, Suche, Import, Sicherheitsregel), funktionen (alle Funktionen von vor dem Umbau vorhanden, Startbilder), halten (Halte-Timer, keine Systemmeldungen), heute (kcal übrig, Gewichtskarte, laufende Bereiche), navigation (Reiter, Zurück, alle Bereiche verlinkt, Farben auf „Essen“), design (Kontraste, keine festen Werte, Tageslage), band (Reihenfolge, Steigerung, Verlauf, Import), cardio (Felder, ca., Summen, Puls), naehrwerte (8 Werte, Farben, Check-in), urlaub (Modus, Urlaubsziele, Zähler, Import modus, Check-in), bewertung, import, rezepte-kraft, cloud (mit nachgebautem fetch), eingang (mit nachgebauter Dropbox), varianten, samstag (Auswahl am Plantag, Übungsnamen, plantag-Import), vorschlag (Abend-Vorschläge), wertung (Tages- und Wochenwertung, Wochendiagramm), streak (Streak mit Joker), sonntag (Sonntags-Hinweis), schlaf (Schlaf, Import der Messwerte), schlafhinweis (Abend-Hinweis ab 21:30), fotos (Dateinamen, Termine, Abgleichplan, Datum ändern), fotozeit (Tageszeit, Vergleichshinweis, Erinnerungen), satzzeit (komplettes Training mit Supersatz, Pause aus, Anhalten, Export, Import), gewicht (Rundung), check (Check vor dem Training), weitere (Datum, Zahlen, Erstbefüllung, Check-in, Offline-Liste)
tools/                  server.mjs (Vorschau), make-icons.mjs, make-mini.mjs (Vorschaubilder, braucht sharp)
```

**Neuen Bildschirm ergänzen** (z. B. Rezeptrechner): Modul in `js/ui/` anlegen, das `{ titel, zurueck, knoten }` zurückgibt, in `SCREENS` (`js/ui/bildschirme.js`) und `HEIMAT` (`js/core/navigation.js`) eintragen, Datei in `sw.js` aufnehmen. Rechenlogik gehört nach `js/core/` mit Tests. Rohdaten für später (Rezepte, Standardmahlzeiten, Regeln) liegen bereits in `einstellungen.archiv`.

## Datenmodell

IndexedDB-Datenbank `fitness-app` (echte Daten) bzw. `fitness-app-demo` (Testdaten), ein Speicher `daten`, je Sammlung ein Eintrag:

| Sammlung | Inhalt |
|---|---|
| `tage` | Objekt je Datum: `kcal, eiweiss_g, kh_g, fett_g, ballaststoffe_g, ges_fett_g, zucker_g, salz_g, schritte, gewicht_kg, schlaf_h, schlaf_qualitaet (alt), schlaf_tief_min, schlaf_rem_min, schlaf_leicht_min, schlaf_wach_min, einschlafen, aufwachen, ruhepuls, hrv_ms, stress, kreatin, fussball, notiz, ungenau, ernaehrung_quelle ('app'/'import', nur wenn für diesen Tag festgelegt), herkunft{Feld: 'manuell'/'auto'} (seit 1.38.2)` (Schlaf = Nacht, die am Morgen des Tages endet) |
| `trainings` | Liste. Kraft: `{ id, typ:'kraft', datum, einheit, start, ende, dauer_min, verkuerzt, ersetzt, check_muskelkater, check_schlaf, check_energie, check_regionen, check_vorschlag, check_angenommen, uebungen:[{ name, pause_geplant_sek, saetze:[{ wdh, kg, sek, start, dauer_sek, pause_sek, band }], notiz }], notiz }` (Zeitfelder seit 1.19, nur bei live aufgezeichneten Einheiten; `band` seit 1.26) · Cardio: `{ id, typ:'cardio', datum, art, dauer_min, km, km_geschaetzt, quelle, puls_schnitt, puls_max, kcal_aktiv, notiz, zeit_sek, tempo_min_km, schmerz }` (fünf Felder seit 1.25, die letzten drei seit 1.56 nur bei Laufen/Laufband; alle optional). `puls_schnitt, puls_max, kcal_aktiv` seit 1.56 auch bei Kraft |
| `messungen` | Liste, ein Eintrag je Datum+Quelle: `bauch_cm, koerperfett_pct, gewicht_kg, muskelmasse_kg, …, liegestuetze_max, kniebeugen_max, quelle, ungueltig, grund` |
| `blutwerte` | Liste: `{ id, datum, name, wert, wert_text, einheit, norm_min, norm_max }` |
| `ziele` | Liste: `{ id, schluessel, gueltig_ab, wert }` – Schlüssel siehe `ZIEL_INFO` / IMPORT-FORMAT.md |
| `einstellungen` | `start, profil, phasen, modi[{ art: 'minimal'|'urlaub', von, bis|null, name, referenz_kg }] (bis 1.21: minimal.zeitraeume, wird von ergaenze() übernommen), minimalKraft, urlaubEinheiten, urlaubVorlage, plan{maxMinuten, wochenplan{1..7: { typ, einheit, minuten, text, kurz (seit 1.43.2, optional), wahl:[{ text, einheit }] }}, wochenplanAlt[{bis, wochenplan}], einheitHinweise{Name: Text}, baender[stärkste Hilfe … 'ohne'], einheiten{Name:[{ name, saetze, wdh, kg, kg_text, sek, pause_sek, notiz, band, schwer:{ name, wdh, kg, sek, saetze, pause_sek, notiz } }]}, progression}, zielpfad{von,bis}, pauseSek, snacks:[{ id, name, kcal, eiweiss_g, fett_g, hinweis }], vorschlagAbStunde, fotoIntervallTage, autoImportOhneVorschau, supplements, ernaehrungsquelle[{ gueltig_ab, wahl: 'auto'|'import'|'app' }], vergleichAb (seit 1.37), offKontakt, gemerkteBarcodes[Nummern] (beide seit 1.36), kraftIndex{ familien[], uebungen:[{ name, familie (null = zählt nicht), gruppe, faktor, doppelt, band }], bandFaktoren{Band: Zahl} } (seit 1.42), trends{ zeitraum: '1m'|'3m'|'6m'|'alles', reihen[] } (seit 1.40), letzteSicherung, eingerichtet, archiv` |
| `checkins` | Objekt je Montag: `{ verdauung, besonderheiten }` |
| `rezepte` | Liste: `{ id, name, kategorie (Frühstück/Mittagessen/Abendessen/Snacks), bezug:'portion'|'100g', portion, zutaten:[{ name, menge }], kcal, eiweiss_g, kh_g, fett_g, ges_fett_g, zucker_g, ballaststoffe_g, salz_g, notiz, portion_g, topf_g }` (Gewichte seit 1.34, optional). Fehlt die Sammlung (Stand aus 1.0), baut `ergaenze()` sie aus `einstellungen.archiv`. |
| `lebensmittel` | Liste (seit 1.34): `{ id, name, marke, barcode, quelle ('eigen'/'Open Food Facts'/'Claude'), kcal, fett_g, ges_fett_g, kh_g, zucker_g, ballaststoffe_g, eiweiss_g, salz_g (pro 100 g), portionen:[{ name, gramm }], unvollstaendig, favorit }` (`favorit` auch bei Rezepten, seit 1.35) |
| `essen` | Objekt je Datum (seit 1.35): Liste `{ id, mahlzeit, art ('lebensmittel'/'rezept'), ref, name, marke, menge, einheit, gramm (oder null), werte (nur bekannte der 8), erstellt (Ortszeit Berlin), quelle ('Claude', nur bei Import) }` |
| `vorlagen` | Liste (seit 1.35): `{ id, name, mahlzeit, eintraege (wie oben ohne id/mahlzeit/erstellt), zuletzt }` |
| `ereignisse` | Liste (seit 1.39): `{ id, von, bis, art (urlaub/minimal/feiertage/krank/verletzung/sonstiges), name, farbe (tuerkis/violett/orange/rosa/blau/grau, freiwillig) }`. Dazu `einstellungen.phasenAnzeigen` (false = in allen Graphen ausgeblendet) |
| `uebungsinfos` | Liste (seit 1.49): `{ id, name, aliase[], bilder[] (Pfade in der App), muskeln_haupt[], muskeln_hilf[], tipps[], fehler, quelle_bild }`, unabhängig von den Einheiten |
| `fotos` | Metadaten der Fortschrittsfotos `[{ id, datum, ansicht (vorne/seite/hinten), hochgeladen, erstellt, uhrzeit }]` (`uhrzeit` seit 1.27); Bilder einzeln unter `foto:<id>` als `{ typ, daten, mini }` (Bytes), dazu `fotos-geloescht` (Dateinamen, die beim Abgleich in der Dropbox gelöscht werden). **Nicht** im Datenstand, nicht in Sicherung, Export oder stand.md. |
| `entwurf` | laufendes Training (nicht Teil der Sicherung): Übungen mit Sätzen, `startMs`, `angehaltenSeit`, `angehaltenMs` (angehaltene Zeit zählt nicht zur Dauer), `pauseBis` (Satzpause) |

**Speichern (seit 1.67):** Alles läuft über `vorgang()` in `js/db.js`: Hat iOS die Verbindung zur Datenbank getrennt, wird sie neu geöffnet und der Vorgang einmal wiederholt. Scheitert auch das, geben `speichern()` und `speichereEntwurf()` `false` zurück und melden es; `setzeState()` behält den alten Stand und wirft einen Fehler, damit nie ein Erfolg gemeldet wird.

Sicherungsdatei: `{ "format": "fitness-sicherung", "version": 1, "erstellt", "daten": { alle Sammlungen } }`, Name `fitness-sicherung-JJJJ-MM-TT.json`.

## Bewertungsregeln (Umsetzung: `js/core/bewertung.js`)

Status: `gruen` geschafft · `gelb` knapp · `rot` verfehlt · `grau` trifft nicht zu · `leer` keine Daten · `offen` heute geplant, noch nicht erledigt.

- **Kalorien** sind ein Korridor (zu wenig ist nicht grün). Varianten: Mo–Sa, Fußballtag mit Fußball, Minimalversion. Der Ring zeigt das Tagesziel, der grüne Bereich beginnt 100 kcal darunter.
- **Ernährung:** grün = Kalorien UND Eiweiß grün · rot = eines rot · sonst gelb. Ballaststoffe, gesättigte Fette, Fett, Salz, Kreatin und die Eiweiß-Obergrenze haben eigene Farben, beeinflussen den Bereich NICHT.
- **Alle 8 Nährwerte (seit 1.24, `naehrwerte()` in `js/core/bewertung.js`):** Heute (Fenster „Nährwerte heute“, öffnet beim Antippen der Hauptkarte) und Tagesansicht zeigen immer kcal, Fett, gesättigte Fette, Kohlenhydrate, Zucker, Ballaststoffe, Eiweiß, Salz in dieser Reihenfolge, fehlende als „–“. Farben: Fett grün `fett_min`–`fett_max`, sonst gelb; Salz grün bis `salz_max`, gelb bis `salz_gelb_max`, sonst rot; Eiweiß über `eiweiss_max` gelb mit „über Obergrenze“ (der Bereich bleibt grün); Kohlenhydrate und Zucker ohne Ziel. Check-in: Ø aller 8 Werte (Text und JSON `…_schnitt_g`).
- **Schritte:** grün ab Ziel, gelb ab 90 %, sonst rot. Ziel = Phasenwert (`schritte_ziel` mit Datum) oder `schritte_minimal`.
- **Training** (nur an Plantagen, sonst grau; vor `einstellungen.start` und in der Zukunft leer):
  - `kraft` (Mo/Do): erledigt grün, verkürzt gelb, ausgefallen rot. Jede Krafteinheit an dem Tag zählt.
  - `laufband` (Di/Fr; „Laufband“ oder „Laufen“, `istLauf()`): Minuten des Tages zusammengezählt, ab 25 grün, ab 15 gelb, sonst rot. In der Minimalversion grau.
  - `bonus` (Sa): Krafteinheit grün, durch Bewegung ersetzt (`ersetzt`) gelb, sonst grau.
  - `fussball` (So): gespielt grün; ausgefallen + Spaziergang ab 45 Min. grün; sonst rot.
  - Training ohne Wertung wird als Zusatz mit Stern gezeigt.
- **Fußball und Kalorien:** Schalter `tag.fussball`. Ohne Schalter: Fußball-Einheit eingetragen = gespielt; heute/Zukunft = laut Plan gespielt; vergangener Tag = nicht gespielt (dann gilt das Mo–Sa-Ziel).
- **Wochenwertung:** Ernährung x/7, Training x/y Plantage (y = Tage mit Wertung), Schritte x/7, dazu Schritte-Schnitt und Kalorien-Wochenschnitt mit eigener Bewertung (zwischen „grün bis“ und „gelb bis“ ist gelb).
- **Minimalversion** (Modus `minimal`, Zeiträume unter Mehr → Modus): Schritte 6.000, Kalorien 2.100–2.500 grün, Kraft an Pflichttagen 20 Min./erste 3 Übungen, Laufband ohne Wertung. „Gewicht und Bauchumfang halten“ gilt als Erfolg und wird so angezeigt.
- **Fußball ersetzt Schritte (seit 1.20, `schritteDurchFussball()`):** Cardio-Einträge mit Fußball in der Art (z. B. „Hallenfußball“) mit zusammen mindestens `fussball_ersetzt_schritte_min` Minuten (Ziel, Startwert 45) → Schritte grün und Tageswertung Schritte 100 %, egal wie viele Schritte. Zählt bei „Schritte x/7“; der Schrittdurchschnitt bleibt nur aus echten Schritten. Gilt rückwirkend (wird berechnet, nicht gespeichert). Tagesansicht: Hinweis „Fußball ersetzt Schritte“; stand.md/Export: `schritte_ersetzt_durch_fussball: true` am Tag.
- **Regel 15 Uhr:** ab 15:00 und Schritte unter `schritte_pflicht_grenze` → „Laufband heute Abend: Pflicht“.
- **Gewicht** wird immer mit höchstens einer Nachkommastelle gespeichert (seit 1.16.1: Import, Eingabefeld und beim Laden vorhandener Daten gerundet). Hauptlinie ist der 7-Tage-Schnitt (`gleitSchnitt`). **Bauchumfang** ist die Hauptkennzahl, mit linearem Zielpfad.
- Schlaf, Ruhepuls, HRV und Stress werden angezeigt, nicht bewertet (siehe „Schlaf“).
- **Sonntagstext im Plan:** steht in den Daten (`plan.wochenplan[7].text`); beim Nutzer seit 20.12.2026 per `plantag`-Import mit `gueltig_ab` „Hallenfußball 1 Std. (fällt aus → Spaziergang ab 45 Min.) + Check-in“ (Startwert im Code gleichlautend).
- **Sonntags-Hinweis (seit 1.15):** Sonntags zeigt „Heute“ „Bauchumfang messen und Fotos machen“ (Knöpfe zur Tagesansicht mit dem Feld Bauchumfang und, seit 1.18, zu den Fotos), bis für diesen Sonntag ein gültiger Bauchumfang eingetragen ist (`sonntagsMessungOffen()` in `js/core/bewertung.js`, Messung mit beliebiger Quelle).

## Modus und Urlaubsmodus (seit 1.22, `js/core/modus.js`, `js/core/urlaub.js`)

- **Modus je Zeitraum:** normal (kein Eintrag), `minimal` (Minimalversion) oder `urlaub`. Gespeichert in `einstellungen.modi` (von/bis inklusive, Urlaub mit Pflicht-Enddatum, optional `name`). Zeiträume überschneiden sich nie: `modusEintragen()` schneidet vorhandene an der Stelle aus (eine offene Minimalversion läuft nach dem Urlaub weiter). Nach dem Enddatum gilt automatisch normal. Einstellbar unter Mehr → Modus (`#mehr/modus`) und per Import `modus`.
- **Banner auf „Heute“ (seit 1.23):** Bei aktivem Modus (Urlaub oder Minimalversion) ein antippbares Banner mit Zeitraum → `#mehr/modus/heute` (Zurück führt zu Heute). „Heute beenden“ klappt die Auswahl aus `beendenOptionen()` auf: „Gestern war der letzte Tag“ oder „Heute ist der letzte Tag“ (beginnt der Zeitraum heute: „Ganz entfernen“; Zukunft: entfernen), jeweils mit Rückfrage.
- **Migration:** `ergaenze()` übernimmt `minimal.zeitraeume` aus älteren Ständen/Sicherungen als `modi` und entfernt `minimal`. Der Export behält `minimalversion_heute`/`minimalversion_zeitraeume` (abgeleitet).
- **Urlaub, Ziele:** Schlüssel `urlaub_…` (Gruppe „Urlaubsmodus“), Kalorien an allen Urlaubstagen gleich (auch Fußball-Sonntag), Eiweiß grün/gelb aus den Urlaubsschlüsseln, Ring-Ziel bleibt `eiweiss_ziel`, Schritte `urlaub_schritte_ziel`. `tagesZiele()` liefert `urlaub: true`, `kcal.art: 'urlaub'`.
- **Urlaub, Training:** `planTag()` liefert im Urlaub `null`. `trainingStatus`: erledigte Krafteinheit (nicht `ersetzt`) grün, sonst grau (nie rot). Zähler „Studio x von y (Bonus z)“ (`studioTage()`, Tage mit Krafteinheit im ganzen Urlaub) auf Heute, im Kalender („Diese Woche“) und im Check-in. Training bietet zuerst `einstellungen.urlaubEinheiten` an (Start: Gym A, Gym B, Band-Zirkel); `urlaubVorschlag()`: die ersten beiden wechseln sich ab, vorgeschlagen wird die zuletzt nicht gemachte. Hinweis „Gestern Studio – heute lieber Spaziergang.“ (nicht blockierend).
- **Vorlage:** `ergaenze()` legt Gym A, Gym B und Band-Zirkel einmalig (`urlaubVorlage`-Flag) als Plan-Einheiten in den DATEN an, nur wenn der Name fehlt; Hinweise über der Einheit in `plan.einheitHinweise` (Aufwärmen, Ablauf Zirkel). kg = Startgewicht (Kurzhanteln je Hand), Ziel in der Notiz; bei Urlaubs-Einheiten zeigt das Training den Notiz-Teil „Ziel …“ als „Ziel bis Einheit 3–4: …“. Bandstärke bei Klimmzügen im Feld `band` (seit 1.26).
- **Steigerung** (`steigerungHinweis()` in `js/core/kraft.js`): alle Sätze an der oberen Wiederholungszahl → Kurzhantel („je Hand“/Kurzhantel) +2 kg je Hand, Maschine (Maschine/Beinpresse/Latzug/Kabel) +5 kg, sonst 1–2 kg.
- **Halten:** Referenz = Ø Gewicht der 7 Tage vor Urlaubsbeginn, wird ab Beginn in `referenz_kg` festgeschrieben (`referenzenFestschreiben()` in `ergaenze()`). Heute-Karte „Ziel: halten“: Ø der Urlaubstage gegen Referenz, grün innerhalb ±`urlaub_halten_kg`, gelb bis doppelt, sonst rot; Bauchumfang gegen die letzte Messung vor Beginn (±`urlaub_halten_cm`).
- **Anzeige:** Heute-Banner „Urlaubsmodus Name · Tag x von y · Ziel: halten“, Karte „Training“ mit Studio-Zähler und Vorschlag statt Wochenplan (weitere Einheiten unter „Andere …“), keine 15-Uhr-Laufband-Regel. Kalender: Koffer-Symbol oben links an Urlaubstagen. Tagesansicht: Hinweis.
- **Check-in:** Urlaubswoche vereinfacht (Gewicht Ø vs. Referenz, Studio, Schritte Ø, Kalorien Ø, Schlaf Ø). Wochen mit Urlaubstagen und die Woche direkt danach: `entscheidungsregeln_anwenden: false` mit Grund (JSON und Text; die Regeln selbst wendet Claude an, siehe LIESMICH).
- **Rückkehr:** am ersten Tag nach dem Urlaub Karte „Willkommen zurück“ (Gewicht Referenz → jetzt, Studio, Ø Schritte, Ø Kalorien, „Morgen früh Bauch messen und Fortschrittsfotos machen“, Wasser-Hinweis).
- **stand.md:** Kopfzeile „Modus heute: …“, JSON `modus_heute`, `modus_zeitraeume`, `urlaub_referenz_gewicht_kg`, im Urlaub `urlaub_fortschritt`; Wochen mit `urlaub_tage`/`nach_urlaub`.

## Tages- und Wochenwertung in Prozent (seit 1.9, Umsetzung: `js/core/wertung.js`)

Zusätzlich zu den Farbstatus der drei Bereiche. Pro Tag 0–100 %, nie mehr.

- **Ernährung 50 %:** Kalorien 30 % (100 % im grünen Korridor des Tages; außerhalb linear fallend bis 0 % bei 500 kcal Abstand, zu wenig UND zu viel) + Eiweiß 20 % (`min(Eiweiß / eiweiss_min, 1)`).
- **Training 25 %:** nur an Plantagen, abgeleitet vom Farbstatus: grün 100 %, gelb (verkürzt bzw. Laufband 15–24 Min.) 50 %, rot 0 %, heute noch offen 0 %. Grau/leer (kein Plantag, Bonus ausgefallen) wird nicht gewertet.
- **Schritte 25 %:** `min(Schritte / Tagesziel, 1)`.
- **Nicht gewertete Bereiche** (kein Plantag, keine Schritte eingetragen) geben ihr Gewicht anteilig an die übrigen ab. Fehlt nur der Eiweiß- oder nur der Kalorienwert, zählt innerhalb der Ernährung der vorhandene.
- **Ohne Ernährungsdaten** ist der Tag nicht gewertet (grau), ebenso Tage in der Zukunft.
- **Heute ist „vorläufig“**, bis der Tag vorbei ist. **Wochenwertung** = Durchschnitt der gewerteten Tage; die laufende Woche ist „vorläufig“.
- **Guter Tag** = mindestens `wertung_guter_tag` (Startwert 80 %).
- Gewichte und Grenzen stehen als Ziele mit `gueltig_ab` in den Daten: `wertung_kcal_pct`, `wertung_eiweiss_pct`, `wertung_training_pct`, `wertung_schritte_pct`, `wertung_kcal_null_abstand`, `wertung_guter_tag` (Mehr → Ziele → Tageswertung).
- **Anzeige** (`wertungBlock()` in `js/ui/wertung.js`): groß die Prozentzahl, darunter immer die drei Bereiche als Balken. Auf „Heute“ und in der Tagesansicht zeigt der Punkt vor dem Balken den Farbstatus des Bereichs, der Balken selbst ist neutral. Im Kalender: Zahl je Tag im Monatsraster (`*` = vorläufig), Wochenwertung in „Diese Woche“ und in der Wochentabelle. Auch im Check-in und im Export (`wertung_pct`).

### Streak mit Joker (seit 1.11, `streak()` in `js/core/wertung.js`)

- **Streak** = gute Tage in Folge (guter Tag: Tageswertung ab `wertung_guter_tag`). Gezählt wird ab `einstellungen.start`. Der längste Streak wird jedes Mal aus dem Verlauf berechnet, nicht gespeichert.
- **Joker:** Pro Kalenderwoche (Mo–So) darf ein Tag schwach sein. Er zählt nicht mit, der Streak bleibt. Jeder weitere schwache Tag derselben Woche setzt den Streak auf 0. Der erste schwache Tag der Woche verbraucht die Ausnahme auch dann, wenn gerade kein Streak lief (im Kalender ist er dann nicht als Joker markiert).
- **Tage ohne Ernährungsdaten** sind schwache Tage.
- **Heute** kann den Streak erst beenden, wenn der Tag vorbei ist: schon gut → zählt mit; noch schwach → bleibt außen vor und verbraucht keinen Joker.
- **Anzeige:** auf „Heute“ in der Karte „Tageswertung“ (Flamme, Anzahl, längster Streak, Stand des Jokers), im Kalender als Stern-Symbol am Joker-Tag und in „Diese Woche“, in der Tagesansicht als Hinweis, im Check-in als Zeile.

### Diagramm „Verlauf der Wochenwertungen“ (seit 1.10)

- Daten: `wochenVerlauf()` in `js/core/wertung.js`. Je Woche der Anteil grüner Tage je Bereich und die Wochenwertung (gesamt) als vierte, kräftige Linie.
- **Laufende Woche nur aus den bisherigen Tagen:** vergangene Tage zählen immer; der heutige Tag zählt je Bereich erst, wenn ein Ergebnis vorliegt (Ernährung/Schritte eingetragen, Training nicht mehr offen). Vorher wurde durch 7 geteilt, wodurch die Linien am Wochenanfang fälschlich abfielen.
- Die laufende Woche ist vorläufig: Punkt hohl, Strecke dorthin gestrichelt (`vorlaeufig` am Punkt, siehe `diagramm()` in `js/ui/dom.js`).
- X-Achse mit Kalenderwochen (`xMarken`). Die Bereichslinien unterscheiden sich zusätzlich zur Farbe durch die Punktform (Kreis, Quadrat, Raute).

## Schlaf (seit 1.17, `#schlaf`, seit 1.30 unter Fortschritt)

- **Quelle:** Xiaomi Band → Mi Fitness → Apple Health → Kurzbefehl „Fitness-Import“ → Dropbox (Auto-Import). Anleitung für den Kurzbefehl: **KURZBEFEHL-SCHLAF.md**. Die Nacht, die am Morgen des Tages D endet, steht bei D.
- **Logik:** `js/core/schlaf.js` (`nacht()`, `phasenAnteile()`, `schlafSchnitt()`, `schlafWoche()`, `schlafVerlauf()` mit 7-Tage-Schnitt, `schlafNote()`). Ohne `schlaf_h`, aber mit Phasen zählt die Summe der Schlafphasen ohne Wachzeit.
- **Bildschirm** `js/ui/schlaf.js`: letzte Nacht (Dauer, Zeiten, Ruhepuls, HRV, Phasenbalken), Diese Woche (Ø mit Vergleich zur Vorwoche), Schlafdauer 30 Tage mit Bezugslinie `schlaf_bedarf_h` (Ziel, Startwert 7,5), Ruhepuls, HRV und Stress als Verläufe (nur wenn Daten da sind), Liste der Nächte. Phasenfarben eigene Variablen (`--p-tief` …), nicht Grün/Gelb/Rot.
- **Heute:** Karte „Schlaf letzte Nacht“ (`schlafKarte()`). Die Schnelleingabe fragt Schlaf und Schlafqualität nicht mehr ab; in der Tagesansicht bleibt „Schlaf (Korrektur)“.
- **Eingabe von Hand (seit 1.60 in Stunden und Minuten):** `dauerFeld()` (`js/ui/dom.js`), zwei Felder „Std.“ (0–14) und „Min.“ (0–59), gespeichert als Dezimalstunden in `schlaf_h` (`alsStunden()`, 2 Stellen, minutengenau). Neu gezeichnet wird erst, wenn beide Felder verlassen sind (`onFertig`), sonst verschwindet beim Wechsel die Tastatur. Auf „Heute“ und unter „Schlaf“ erscheint die Eingabe nur, solange die Nacht keine Uhrzeiten oder Phasen hat (`ohneMessung()`), sonst über die Tagesansicht. Stress bleibt Selbsteingabe.
- **Herkunft an der Schlafdauer (seit 1.60, `schlafMarke()`):** „von Hand“ oder „vom Band“ aus `tag.herkunft.schlaf_h`; unbekannte Herkunft ohne Kennzeichen. „von Hand“ antippen → „Wert vom Band verwenden“: leert die Eingabe und setzt den zurückgehaltenen Messwert aus `cloud.protokoll` ein (`zurueckgehalten()`, nur bei Übernahme ohne Vorschau bekannt), sonst kommt er mit dem nächsten Kurzbefehl. „Hand schlägt Automatik“ gilt unverändert.
- **Schreibweise:** Schlaf überall „6:39 Std.“ über `dauerText()`/`dauerKurz()`, nie `fmt()`. Graphen: `diagramm({ zahlText: dauerKurz })`. Dezimal bleibt er nur in den Daten, im Import, im JSON und in stand.md.
- **Abend-Hinweis (seit 1.28, `schlafHinweis()`):** Ab 21:30 (Berlin, `minutenBerlin()`) zeigt „Heute“ „Handy um 22:00 weg – Schlaf-Ø x,x Std.“, wenn der Ø der letzten 7 Nächte (bis einschließlich letzte Nacht, mindestens 3 Nächte mit Dauer) mehr als 0,5 Std. unter `schlaf_bedarf_h` liegt. Nur Anzeige, keine Mitteilung (Push gibt es nicht).
- **Check vor dem Training:** Die Frage „Schlaf letzte Nacht“ ist aus der Messung vorbelegt (`schlafNote()`: ab Bedarf 5, je fehlender Stunde eine Stufe weniger, min. 1), mit Hinweis auf die gemessene Dauer.
- **Import:** leere Texte oder 0 bei den Messwerten = keine Messung (der Auto-Import scheitert nicht, wenn das Band noch nicht synchronisiert hat); Punkt = Dezimaltrenner.

## Fortschrittsfotos (seit 1.18, `#fotos`)

- **Aufnehmen:** Datum (Startwert heute) und je Ansicht (Vorne, Seite, Hinten) ein Knopf mit `<input type="file" accept="image/*">`: iOS bietet Kamera oder Mediathek an. `js/fotos.js` verkleinert auf längste Seite 1280 px (JPG 0,82) plus Vorschaubild 400 px. Mehrere Fotos derselben Ansicht am selben Tag sind erlaubt; gezeigt wird das zuletzt aufgenommene.
- **Tageszeit (seit 1.27):** Beim Speichern merkt sich die App die Uhrzeit (`uhrzeit` "HH:MM", Berliner Zeit), aber nur, wenn das Datum des Fotos heute ist (nachgetragene Fotos: unbekannt). Ältere Fotos: aus `erstellt`, wenn das am selben Tag war (`fotoUhrzeit()`). `tageszeit()`: vor 11 Uhr „morgens“, sonst „abends“. Der Vergleich zeigt die Tageszeit unter jedem Foto und bei verschiedener Tageszeit „Unterschiedliche Tageszeit – morgens wirkt der Bauch flacher.“ (`tageszeitHinweis()`). Die Uhrzeit steht nicht im Dateinamen in der Dropbox; nach einem Gerätewechsel ist sie bei geholten Fotos unbekannt.
- **Erinnerungen auf „Heute“ (seit 1.27):** „Fortschrittsfotos fällig (morgens, nüchtern, gleiche Stelle)“, wenn das letzte Foto mindestens `einstellungen.fotoIntervallTage` Tage (Startwert 14, Fortschritt → Fotos → Erinnerung) zurückliegt oder es keines gibt (`fotosFaellig()`); nicht im Urlaub und nicht, solange der Sonntags-Hinweis steht. Am letzten Tag vor einem Urlaubsmodus (`morgenUrlaub()`) stattdessen „Morgen beginnt …: heute Fotos und Bauchumfang“, bis beides für heute da ist; der Sonntags-Hinweis entfällt dann.
- **Vorher/Nachher:** Ansicht wählen (nur Ansichten mit mindestens zwei Terminen), zwei Termine (Startwert ältester und neuester), Nebeneinander oder Überblenden mit Schieberegler. Unter jedem Foto Gewicht des Tages und Bauchumfang (`messwerteAm()`).
- **Alle Termine:** neuester zuerst, je Termin drei Plätze; Tippen öffnet das Vollbild mit „Foto löschen“.
- **Datum ändern (seit 1.21, falsch eingetragenes Datum):** je Termin „Datum ändern (alle … Fotos)“, im Vollbild „Datum dieses Fotos ändern“ (kein Datum in der Zukunft). `fotosNeuesDatum()` (getestet) setzt `hochgeladen: false` und merkt bereits hochgeladene alte Dateinamen in `fotos-geloescht` vor: Der nächste Abgleich lädt unter dem neuen Namen hoch und löscht den alten (die id bleibt, nichts wird doppelt geholt).
- **Speicher:** eigener Eintrag in IndexedDB (siehe Datenmodell), getrennt nach echten Daten und Testdaten. „Alle Daten löschen“ löscht auch die Fotos.
- **Dropbox (Wunsch des Nutzers):** `fotosAbgleichen()` läuft im Abgleich nach der Sicherung: lädt fehlende Fotos nach `fotos/JJJJ-MM-TT_ansicht_id.jpg` hoch, löscht dort lokal gelöschte, holt Fotos, die nur in der Dropbox liegen (Gerätewechsel), höchstens 20 je Abgleich. Plan: `fotoAbgleichPlan()` (getestet). Änderungen an der Fotoliste lesen immer den aktuellen Stand, damit während des Abgleichs aufgenommene Fotos nicht verloren gehen.
- Erreichbar über den Unterreiter Fortschritt → Fotos und den Sonntags-Hinweis (Knöpfe „Bauchumfang“ und „Fotos“).

## Lebensmittel (seit 1.34, `js/core/lebensmittel.js`, `#lebensmittel`)

- **Fehlender Wert ist nicht 0** (einzige Ausnahme: Fehlwert-Regel, siehe „Online suchen“): Er bleibt ungesetzt; `berechne()` nennt ihn in `fehlt`, die Anzeige schreibt „fehlt“. `pruefeVollstaendig()` nach jeder Änderung aufrufen.
- **`alsAuswahl()`** bringt Lebensmittel und Rezepte auf dieselbe Form mit `einheiten` (Portionen, „Topf“, „g“). „Topf“ braucht `topf_g`; Rezepte pro Portion ohne bekanntes Gewicht bieten nur „Portion“ an (Gramm wäre geraten). `portionsGramm()` liest das Gewicht notfalls aus dem Text („1 Dose (400 g)“).
- **Mengen:** `parseMenge()` liest „1,5“, „1/6“, „½“, „1 1/2“. Die Zahlentastatur des iPhones hat keinen Schrägstrich, deshalb gibt es Brüche zum Antippen.
- **Suche:** Umlaute in beiden Schreibweisen (ä = a = ae), Tippfehler ab 4 Buchstaben (ab 8 zwei); Tippfehler-Treffer nur, wenn nichts genau passt.
- **Formular** arbeitet auf einer Kopie, erst „Speichern“ ändert die Liste. Name + Marke und Barcode sind eindeutig.
- **Content-Security-Policy (`index.html`):** keine eingebetteten Skripte/Stile, Verbindungen nur zu eigenen Dateien, Dropbox, `world.openfoodfacts.org` und `search.openfoodfacts.org`; `'wasm-unsafe-eval'` erlaubt nur WebAssembly (Barcode-Erkennung). `h()` setzt `style` deshalb über `cssText`. Neue Adresse: in `index.html` und im Test eintragen.

## Barcode scannen (seit 1.36, `js/ui/scannen.js`, `js/scanner.js`, `js/core/barcode.js`)

- **Ablauf:** `scannen({ onLebensmittel, code })` → Kamera (oder Nummer eintippen) → eigene Liste → Open Food Facts → Bestätigungsseite (`lebensmittelFormular` mit `fehlendeZeigen`, Fehlendes rot) → gespeichertes Lebensmittel. Beim Eintragen folgt direkt die Menge. Unbekannt: dasselbe Formular leer mit Barcode.
- **Kamera:** Aus bei erkanntem Code, beim Schließen des Fensters, beim Wechsel in den Hintergrund, auch wenn die Erlaubnis erst nach dem Schließen kommt. Ein Code zählt nach zwei gleichen Lesungen mit gültiger Prüfziffer. Taschenlampe nur, wenn das Gerät `torch` meldet.
- **Barcodes** werden als EAN-13/EAN-8 gespeichert (UPC mit führender 0); `findeBarcode()` vergleicht ohne führende Nullen.
- **Abfrage:** nur Barcode und Kennung `Fitness-App/Version (Kontakt)`. Browser lassen `User-Agent` nicht setzen, Open Food Facts erlaubt dafür `X-User-Agent` (geprüft am 28.12.2026). Kontakt ist freiwillig (Mehr → Info, Startwert leer), kein Referrer, keine Cookies.
- **Ohne Netz oder bei Störung:** Der Barcode kommt in `einstellungen.gemerkteBarcodes` (Liste im Scan-Fenster und unter „Lebensmittel“) und verschwindet beim Speichern des Produkts.
- **Paket aktualisieren:** Dateien aus npm übernehmen, `zxing_reader.wasm` muss zur Prüfsumme in `zxing-exported.js` passen (Test). Nie vom CDN laden (`locateFile`).
- **Prüfstand (28.12.2026):** Erkennung, Abfrage und Fehlerfälle im Desktop-Browser mit künstlichem Kamerabild geprüft. **Auf dem iPhone in der Homescreen-App noch nicht getestet**; das Ergebnis des Nutzers hier eintragen.

## Online suchen (seit 1.58, `js/ui/online.js`, `sucheOnline()` in `js/core/barcode.js`)

- **Ablauf:** Suche beim Eintragen (eigene Liste, offline) → Knopf „Online suchen“ → Trefferliste → `holeProdukt()` für die vollständigen Daten (scheitert das, gelten die Werte aus der Suche) → `bestaetigung()`, dieselbe Seite wie beim Scannen → Menge. Ist der Barcode schon gespeichert, geht es direkt zur Menge.
- **Nur auf Knopfdruck**, nie beim Tippen. Höchstens 10 Anfragen je Minute (`zeiten`), danach und bei 429 „Kurz warten“.
- **Adresse:** `search.openfoodfacts.org/search` mit `countries:"en:germany"` und `langs=de`; ohne Treffer einmal ohne Land. Die alte Suche `world…/cgi/search.pl` verlangt inzwischen ein Konto (503, geprüft am 29.12.2026). Marken kommen dort als `["xx:Name"]`. Treffer ohne kcal stehen am Ende.
- **Fehlwert-Regel (Wunsch des Nutzers, `fehlwertRegel()`, auch beim Scannen):** Bei tierischen Produkten und Ölen (nach den Kategorien von Open Food Facts) werden fehlende Kohlenhydrate, Zucker, Ballaststoffe und Salz 0, bei Ölen auch Eiweiß. Pflanzliches, Gemischtes und Produkte ohne Kategorie bleiben leer. Kalorien, Fett, gesättigte Fette und tierisches Eiweiß werden nie 0, ohne Kalorien gilt die Regel nicht. Die Bestätigungsseite nennt die auf 0 gesetzten Werte.

## Essen erfassen (seit 1.35, `js/core/essen.js`, `js/ui/essen.js`)

- **`tagWerte(state, datum)` ist die einzige Quelle für Nährwerte eines Tages.** Nie `state.tage[d].kcal` usw. direkt lesen (außer in den Feldern für die Yazio-Summen). `quelleAm()` entscheidet, ob alle 8 Werte aus den Einträgen (`ernaehrung_quelle: 'app'`) oder aus `state.tage` (`'import'`) kommen. Der Import schreibt weiter nur nach `state.tage` und zeigt dann einen Hinweis in der Vorschau.
- **Festgehaltene Werte:** Der Eintrag speichert seine Nährwerte. Spätere Änderungen am Lebensmittel ändern alte Tage nicht; Wiederholen, Kopieren und Vorlagen rechnen mit den heutigen Werten (gelöschte Lebensmittel: mit den festgehaltenen).
- **„mind.“:** Kennt ein Eintrag einen Wert nicht, steht das Feld in `mindestens`. Kennt ihn kein Eintrag, fehlt der Wert („–“). Die drei Kacheln der Hauptkarte auf „Heute“ zeigen es bewusst nicht (seit 1.63, sonst verrutschen die Leisten).
- **Tempo:** „+ Essen“ wählt die Mahlzeit nach Uhrzeit (`mahlzeitJetzt()`), oben Gestern wiederholen, Vorlagen, zuletzt Verwendetes, Favoriten. Vorlage = 2 Tipps, „+“ trägt mit der letzten Menge ein. Neue Schritte dürfen diese Wege nicht verlängern.
- **Eintrag antippen:** Menge und Mahlzeit ändern, auf anderen Tag kopieren, löschen.

## Ernährungsquelle und Vergleich mit Yazio (seit 1.37)

- **Einstellung** (Mehr → „Yazio und App“): Automatisch (Startwert: App, sobald der Tag einen Eintrag hat), Yazio-Import, App. Gespeichert mit `gueltig_ab`: Umstellen gilt ab heute, vergangene Tage und der Streak ändern sich nicht. Bei „App“ bleiben Tage ohne Einträge leer, bei „Yazio-Import“ Tage ohne Import.
- **Einzelner Tag:** Hat ein Tag Einträge und Yazio-Werte, lässt sich auf „Essen“ umschalten („Yazio nehmen“ / „App nehmen“). Das steht als `ernaehrung_quelle` im Tag und gilt nur, solange es Einträge gibt.
- **Vergleich** (`#mehr/vergleich`): Differenz = App minus Yazio, unabhängig von der gewählten Quelle. Durchschnitt nur aus abgeschlossenen Tagen mit beiden Werten, ohne „mind.“-Werte. Dazu Anzahl und Uhrzeiten der Einträge (`erstellt`); an einem anderen Tag Erfasstes zählt getrennt.

## Mahlzeiten und Claude (seit 1.38)

- **stand.md:** An Tagen mit Einträgen stehen im JSON `mahlzeiten`, `app_tagessumme` und, wenn die App zählt, `yazio_tageswerte` (`essenFuerClaude()`), unabhängig von der gewählten Quelle. Oben der lesbare Abschnitt „Essen heute“.
- **Import `mahlzeit`:** `findeNachName()` in `js/core/essen.js` ordnet genau zu (kein Raten, ähnliche Namen nur als Vorschlag im Fehler). Umsetzung `mahlzeitEintragen()` in `js/core/import.js`.
- **Fehler erst mit dem Stand:** Unbekannte Namen kennt `leseImport()` nicht. `verarbeite()` liefert deshalb `fehler`; ist die Liste nicht leer, bleibt `state` der alte Stand und es darf nichts übernommen werden. `vorschauKarte()` zeigt das für Einfüge-Import und Dropbox-Eingang. Wird das fehlende Lebensmittel angelegt, funktioniert dieselbe Datei beim nächsten Ansehen.
- **Nichts doppelt:** Gleiche Einträge (Lebensmittel, Menge, Mahlzeit, Tag) werden gezählt und nur ergänzt, was fehlt. Mahlzeiten laufen nach allen anderen Einträgen des Blocks.
- Von Claude importierte Einträge tragen `quelle: 'Claude'` und zählen im Vergleich mit Yazio nicht bei den Uhrzeiten.

## Abend-Vorschläge „Für heute noch“ (seit 1.8)

- Ab `einstellungen.vorschlagAbStunde` (Startwert 20 Uhr, Berliner Zeit) zeigt „Heute“ die Karte. Umsetzung: `abendVorschlag()` in `js/core/vorschlag.js`, ohne KI.
- **Fehlt:** Kalorien bis zum unteren Rand des grünen Korridors des Tages (`kcal.min`, also auch Fußballtag/Minimalversion) und Eiweiß bis `eiweiss_min`. **Frei:** Kalorien bis `kcal.max` und Fett bis `fett_max` (nur wenn für heute ein Fettwert vorliegt).
- **Auswahl:** Kandidaten sind jeder Snack einzeln und jedes Paar aus zwei verschiedenen Snacks. Kein Kandidat darf über die Obergrenze des Korridors oder die Fettgrenze führen. Fehlt Eiweiß, gewinnt, was die Eiweißlücke am besten schließt (dann Kalorienlücke, dann weniger Snacks, dann weniger Kalorien). Fehlen nur Kalorien, gewinnen die kalorienreicheren. Gezeigt werden höchstens zwei Vorschläge mit dem Stand danach.
- Zustände: keine Tageswerte, „Ziele erreicht – heute nichts mehr nötig.“, Vorschläge, oder „kein Snack passt mehr“.
- **Snack-Liste** liegt in `einstellungen.snacks`, bearbeitbar unter Mehr → Ziele. Hinweise am Snack (`hinweis`, z. B. beim Harzer) werden nur angezeigt. Die frühere automatische Quark-Grenze ist seit 1.24 entfernt (`quarkHinweisEntfernen()` löscht den alten Hinweistext in `ergaenze()`).

## Claude-Import (exakt so)

Vollständige Beschreibung: **IMPORT-FORMAT.md**. Kurzfassung:

- Textblock beginnt mit `FITNESS-IMPORT v1`, danach JSON `{ "eintraege": [ … ] }`.
- Typen: `tag`, `training`, `cardio`, `messung`, `ziel`, `blutwert`, `mahlzeit` (seit 1.38), `modus` (ohne Datum, `art`/`von`/`bis`/`name`, seit 1.22), `ereignis` (ohne Datum, `von`/`bis`/`art`/`name`/`farbe`, seit 1.39), `uebung_info` (ohne Datum, Schlüssel ist der Name, seit 1.49), `rezept` (ohne Datum, Schlüssel ist der Name), `lebensmittel` (ohne Datum, Schlüssel Name + Marke, seit 1.34), `einheit` (ohne Datum; ersetzt die Übungsliste einer Plan-Einheit oder legt eine neue an), `plantag` (ohne Datum; ändert einen Wochentag des Wochenplans, auch mit Auswahl mehrerer Einheiten).
- Pflicht nur `typ` und `datum` (plus Kennfelder: `einheit`, `art`, `name`, bei `ziel`: `gueltig_ab`, `schluessel`, `wert`).
- Nur vorhandene Felder werden übernommen; `null` = nicht ändern.
- **Leere Werte (seit 1.38.1, alle Typen):** `"schritte": ,` und `"schritte": }` gelten als `null` (`leereWerteFuellen()`, Texte in Anführungszeichen bleiben unberührt), stehen am Eintrag in `leer` und als Hinweis in der Vorschau. `ergaenzeLeere()` in `js/core/eingang.js` holt den Wert aus einer älteren Auto-Datei desselben Datums, damit die neueste Datei mit Lücken nichts verdrängt.
- Vorschau (neu / alt → neu) vor dem Speichern; gespeichert wird erst nach „Übernehmen“.
- Ein ungültiger Eintrag verwirft den ganzen Block mit verständlicher Meldung.
- Training mit gleichem Datum und gleicher Einheit ersetzt das vorhandene nach Rückfrage.
- Unbekannte Felder werden ignoriert und als Hinweis gezeigt.
- Erweiterungen: nur neue optionale Felder/Typen; sonst neue Kopfzeile `v2`, `v1` bleibt lesbar.

## Übungsinfos (seit 1.49, `js/core/uebungsinfo.js`; Auftrag in 4 Punkten, Zurück-Stand: Git-Tag `vor-uebungsinfos`)

- **Stand:** 1 Datenmodell und Import (1.49, fertig) · 2 Bilder (1.50 Fotos aus der Free Exercise DB, seit 1.51 eigene Illustrationen des Nutzers, fertig) · 3 eigene Muskelkarte als SVG (1.52, fertig) · 4 Knopf „ⓘ“ mit Fenster (1.53, fertig). Auftrag abgeschlossen.
- **Zuordnung immer über `uebungsinfo(state, name)`:** eigener Name vor Alias, verglichen mit `uebungsSchluessel()`. Nie ähnliche Namen raten.
- **Muskelnamen nur aus `MUSKELN`.** Ein Muskel steht nie gleichzeitig in Haupt und Hilf.
- **Bilder:** `bilderEintragen()` läuft in `ergaenze()` bei jedem Laden: entfernt Pfade, die es nicht mehr gibt (so wechselten die früheren Fotos von selbst), und füllt leere `bilder`; Tipps und Muskeln bleiben. Varianten mit demselben Bild werden Aliase; schon automatisch angelegte, leere Varianten gehen in der Hauptübung auf, solche mit Texten bleiben eigenständig. Per Import geleerte Bilder (`ohne_bilder: true`) kommen nicht zurück.
- **Eigene Illustration** = EIN Bild mit Start und Ende nebeneinander, Beschriftung im Bild (`quelle_bild` „eigene Illustration“, KI-Bilder, Eigentum des Nutzers). `uebungsBilder()` zeigt sie in voller Breite; Antippen öffnet `bildVollbild()` (zwei Finger oder Antippen zoomt). Mehrere Bilder ließen sich durchwischen (derzeit hat keine Übung mehrere). Ausnahme `einzeln` in `uebungsbilder.js` (Laufband): nur eine Figur in der Mitte, ohne Beschriftung; `zeigtStartUndEnde()` steuert den Bildtext, `make-mini.mjs` nimmt dann das ganze Bild.
- **Seit 1.66 nur noch eigene Illustrationen** (39), die Fotos der Free Exercise DB und ihr Quellenhinweis sind entfernt (Test).
- **Bild ergänzen:** WebP (JPG ist wegen der Fortschrittsfotos gesperrt), höchstens 900 px breit und 120 KB, nach `bilder/uebungen/eigene/`, in `uebungsbilder.js` eintragen, `npm run mini` laufen lassen, Bild und Vorschaubild in `BILDER` (`sw.js`) eintragen. Der Service Worker hält Bilder in einem eigenen Speicher `uebungsbilder`, damit Updates sie nicht neu laden, und löscht nicht mehr benutzte: Ausgetauschtes Bild = neuer Dateiname.
- **Vorschaubilder (seit 1.64, `bilder/uebungen/mini/`, 192 × 192):** in der Trainingsübersicht (`vorschauReihe()` in `js/ui/training.js`) und seit 1.65 klein (32 px) in „Steigerung je Übung“ (`steigerungKarte()`), beide über `vorschauKachel()`; sonst überall Symbole. Übersicht: höchstens 6 Kacheln, sonst 5 und „+N“ (N = alle nicht gezeigten); ohne Bild das Symbol. `vorschaubild(state, name)` nimmt die End-Pose. `tools/make-mini.mjs` trennt die End-Figur als zusammenhängende Fläche von Beschriftung und Start-Pose; liegende Übungen werden enger zugeschnitten (Ausnahmen in `AUSSCHNITT`). Nach jedem Lauf alle Vorschauen ansehen (kein „Start“/„End“, Kopf im Bild). Ausgetauschtes Vorschaubild = neuer Dateiname, sonst bleibt auf dem iPhone das alte.
- **Knopf „ⓘ“ (`ausfuehrungKnopf(name)`, `js/ui/ausfuehrung.js`):** in der Übersicht vor dem Start, im Live-Training, in der gespeicherten Einheit und im Übungsverlauf. Fenster: Bilder → Muskelkarte → „Haupt: … · Hilfs: …“ → Tipps → „Typischer Fehler“; Fehlendes entfällt, ohne alles „Noch keine Infos – Claude kann sie ergänzen“. Das Fenster ruft nie `neu()` auf und ändert den Entwurf nicht, damit Trainingszeit und Satzpause weiterlaufen (Test).
- **Muskelkarte (`muskelKarte(info)`):** selbst gezeichnet, je Ansicht nur eine Körperhälfte in `muskelflaechen.js`, die andere wird gespiegelt. Trapez, seitliche Schulter, Unterarme und Waden stehen in beiden Ansichten, alle anderen in einer. Neuer Muskel in `MUSKELN` → auch dort eine Fläche (Test). Farben `--muskel` (#F87171, Hilfsmuskeln 40 %), `--muskel-ruhig`, `--koerper`. Ohne Muskeln `null`.
- **Offline:** Bilder nur als mitgelieferte Dateien (`istBildPfad()` lehnt Internet-Adressen ab). Erlaubte Quelle: Illustrationen des Nutzers.

## Claude-Verbindung über Dropbox (seit 1.2)

- **Einrichtung durch den Nutzer:** eigene Dropbox-App (Scoped access, „App folder“, Rechte `files.metadata.read`, `files.content.read`, `files.content.write`), App key in der App eintragen, bei Dropbox anmelden, angezeigten Code einfügen. Kein Redirect, kein Client-Secret.
- **Gespeichert** wird die Verbindung unter dem Schlüssel `cloud` in der Datenbank `fitness-app` (`appKey, refreshToken, accessToken, ablauf, konto, letzterAbgleich, liesmichVersion, fehler, protokoll`, seit 1.61 `geraet, versuch, rev, umfang, sperre, aufheben, erledigen`). Sie ist nicht Teil von Sicherung und Export. Im Testdaten-Modus ist der Abgleich aus.
- **Ordner** (relativ zum App-Ordner `Apps/<Name>/`): `stand.md`, `rezepte.md`, `lebensmittel.md` (seit 1.34), `uebungen.md` (seit 1.49), `LIESMICH-fuer-Claude.md`, `sicherung/fitness-sicherung.json` (App schreibt), `eingang/` (Claude legt Import-Dateien ab), `erledigt/` (App verschiebt Verarbeitetes), `fotos/` (Fortschrittsfotos, seit 1.18; laut LIESMICH öffnet Claude sie nur auf ausdrücklichen Wunsch).
- **Abgleich** (`abgleichen()`): lädt die Dateien hoch, listet `eingang/`, lädt neue Dateien und prüft sie mit `leseImport`. Automatisch 1,5 s nach dem Start, beim Zurückkehren in die App (wenn älter als 2 Min.) und 15 s nach einer Änderung.
- **Jede Datei erscheint mit Vorschau** unter „Claude-Verbindung“ (Hinweis auf „Heute“); „Übernehmen“ oder „Verwerfen“ verschiebt sie nach `erledigt/`. Einzige Ausnahme: Auto-Importe mit eingeschalteter Einstellung (nächster Punkt).
- **Auto-Import aus dem Kurzbefehl (seit 1.6):** Ein iOS-Kurzbefehl legt bei jedem Schließen von Yazio `eingang/import-auto-JJJJ-MM-TT.txt` mit genau einem `tag`-Eintrag ab; durch die Dropbox entstehen Varianten (`-2`, „conflicted copy“, `(1)`). `verarbeiteEingang()` in `js/core/eingang.js` gruppiert alle `import-auto-`-Dateien nach dem **Datum im Inhalt**, behält je Datum die neueste (`server_modified`) und verschiebt ältere ohne Rückfrage nach `erledigt/`. Ungültige Auto-Dateien zählen nicht als neueste. Andere Dateien bleiben unberührt.
- **Einstellung `einstellungen.autoImportOhneVorschau`** (Standard aus, Schalter unter „Claude-Verbindung“): übernimmt die neueste gültige Auto-Datei je Datum direkt. Gilt nur für `tag`-Einträge aus `import-auto-`-Dateien. `js/cloud.js` wendet die Einträge am Ende des Abgleichs auf den dann aktuellen Stand an, damit Eingaben während des Abgleichs nicht verloren gehen.
- **Salz aus dem Kurzbefehl (untersucht am 29.12.2026):** Die Werte sind viel zu niedrig (0,003–4,6 g pro Tag), weil Yazio für viele Lebensmittel kein Natrium an Apple Health gibt; ein Lebensmittel mehr ändert Kalorien und Eiweiß, das Salz oft gar nicht. Ein fester Umrechnungsfaktor passt deshalb nicht: **nie in der App umrechnen**. Bestätigt am 29.12.2026 mit den Einzelwerten aus Health: Summe Natrium × 2,5 stimmt mit dem Import überein, der Kurzbefehl rechnet richtig. `salzHinweis()` (`js/core/import.js`, Grenzen `SALZ_GLAUBHAFT` 0,5–30 g) füllt `posten[].auffaellig`; Vorschau und Protokoll zeigen „bitte prüfen“, übernommen wird trotzdem. Prüfanleitung für den Nutzer: KURZBEFEHL-SCHLAF.md, „Salz prüfen“. Verlässlich ist Salz nur aus App-Einträgen.
- **Handwerte gehen vor (seit 1.38.2):** `tag.herkunft` merkt je Feld `'manuell'` oder `'auto'` (fehlt = unbekannt, z. B. vor 1.38.2 oder von Claude). Von Hand immer über `setzeVonHand()` bzw. `merkeHerkunft()` (`js/core/state.js`) schreiben, nie direkt `tag[feld] = …`. `verarbeite(…, { auto: true })` lässt `manuell` stehen und meldet abweichende Werte in `posten[].geschuetzt` (Vorschau und Protokoll). Leeren eines Felds gibt es wieder frei. Claude-Importe überschreiben nach der Vorschau alles; ein geschütztes Feld bleibt dabei geschützt, „auto“ entfällt. `tagWerte()` gibt `herkunft` nicht weiter (nicht in stand.md). Tagesansicht: Marke „auto“. Bauchumfang: Wert in `messungen` (Maßband), Herkunft am Tag.
- **Protokoll:** `cloud.protokoll` (höchstens 30 Einträge: übersprungen / übernommen mit alter → neuer Wert) wird unter „Claude-Verbindung“ angezeigt.
- **Verschieben ohne Namenskonflikt:** `erledigtName()` hängt bei vorhandenem Namen in `erledigt/` einen Zeitstempel an (`name__JJJJ-MM-TTTHHMM.txt`, Berliner Zeit); nichts wird überschrieben.
- **Reihenfolge im Abgleich (seit 1.61):** `pruefe()` → Eingang verarbeiten → bisherige Sicherung ablegen → Sicherung hochladen → Eingangsdateien nach `erledigt/` → `stand.md`, `rezepte.md`, `lebensmittel.md`, `uebungen.md` → alte Sicherungen aufräumen → Fotos. Dateien nie vor der Sicherung verschieben, sonst gehen Auto-Importe verloren.
- Der erfolgreiche Abgleich setzt `letzteSicherung` (die Dropbox-Sicherung zählt).
- `LIESMICH-fuer-Claude.md` wird neu hochgeladen, wenn sich App-Version oder `LIESMICH_VERSION` ändert. Bei Änderungen am Importformat den Text in `liesmichDatei()` anpassen.
- **Prüfstand (15.11.2026):** Anmeldung und erster Abgleich mit dem echten Dropbox-Konto des Nutzers funktionieren (Version 1.2.1). Der ganze Kreislauf ist bestätigt: Claudes Dropbox-Connector legt Dateien in `eingang/` an, die App holt sie ab und verschiebt sie nach `erledigt/` (dort liegen verarbeitete Importe vom 15.11.). Der App-Ordner des Nutzers liegt in der Dropbox unter `/Apps/` (Name der Dropbox-App).
- **Versionen beachten:** Ein Import mit neuen Typen oder Feldern (z. B. `einheit` ab 1.3, `schwer` ab 1.4) setzt voraus, dass die App auf dem iPhone schon aktualisiert ist. Ältere Versionen lehnen unbekannte Typen ab und ignorieren unbekannte Felder still.
- Eine begonnene Anmeldung (`verifier`, `anmeldeUrl`) bleibt gespeichert, bis sie abgeschlossen oder verworfen wird. Sonst passt ein schon geholter Code nach einem Neuladen nicht mehr.

## Schutz der Dropbox-Sicherung (seit 1.61, `js/core/schutz.js`, `js/cloud.js`)

- **Oberste Regel:** Die Hauptdatei `sicherung/fitness-sicherung.json` wird nur ersetzt, wenn dieses Gerät auf genau ihr aufbaut (`c.rev` = Fassung in der Dropbox). Hochgeladen wird mit Bedingung (`hochladen(pfad, inhalt, rev)`); ist ein anderes Gerät schneller, meldet die Dropbox einen Konflikt und es wird neu gefragt. Nie wieder ohne Bedingung überschreiben.
- **Angehalten** wird mit `c.sperre.art`: `neu` (neues Gerät findet eine Sicherung), `anderes` (anderes Gerät war zuletzt da), `kleiner` (Stand leer, mehr als 10 % und mindestens 5 Einträge weniger, oder ein Bereich mit mindestens 3 Einträgen ganz leer). Dann wird nichts hochgeladen, nichts verschoben und der Eingang nicht gelesen. Frage unter „Abgleich mit Dropbox“, Hinweis auf „Heute“.
- **Entscheidung:** `standHolen()` (vorher wird der Stand des Geräts abgelegt) oder `standBehalten()` (die bisherige Hauptdatei wird abgelegt). Zusammengeführt wird nicht, außer Auto-Importen: `autoNachtragen()` holt beim Behalten Felder mit Herkunft `auto` aus dem Stand des anderen Geräts, Handwerte bleiben.
- **Geräteerkennung:** `geraet` (Kennung) und `erstellt` in der Sicherung, dazu `versuch` an der Verbindung. Beides muss passen, weil ein aus der iCloud-Sicherung eingerichtetes iPhone dieselbe Kennung hat. Stände bis 1.60 werden an `erstellt` = `letzterAbgleich` erkannt.
- **Datierte Sicherungen:** Vor dem ersten Hochladen eines Tages wird die Hauptdatei in der Dropbox unter ihrem eigenen Datum kopiert (`fitness-sicherung-JJJJ-MM-TT.json`, also der Endstand dieses Tages; der heutige Stand steht in der Hauptdatei). Ersetzte Stände heißen `…_HHMMSS-ersetzt.json`. Je Art bleiben 14; andere Dateien im Ordner werden nie gelöscht.
- **Nur echte Daten:** `laden()` wechselt Modus und Daten in einem Zug. Nach jedem `await` im Abgleich, dem ein Zugriff auf `S.state` folgt, steht `nurEcht(c)`; alle hochzuladenden Texte entstehen in einem Zug. `fotosAbgleichen()` benutzt immer `DB_ECHT`.
- **Übernehmen aus dem Eingang:** `erledigeNachSicherung()` merkt die Datei in `c.erledigen` vor; verschoben wird nach der nächsten Sicherung. „Stand holen“ leert die Liste, die Datei erscheint wieder.
- Eine leere App ohne Sicherung in der Dropbox lädt keinen Stand hoch.

## Design-System (seit 1.29, Umbau in 5 Punkten mit 1.33 abgeschlossen, Zurück-Stand: Git-Tag `vor-design-v1.28`)

- **Alle Farben, Abstände, Rundungen, Schriftgrößen** stehen als Variablen im `:root`-Block von `css/app.css`. Darunter und in `js/ui` keine festen Werte; `style` nur für berechnete Breiten/Spalten. `tests/design.test.mjs` prüft das und die Kontraste (mind. 4,5:1, auch auf dem Lichtschein; deshalb `--schein-staerke` höchstens 0,16).
- **Dunkel und hell (seit 1.48, Wunsch des Nutzers vom 29.12.2026):** `#mehr/darstellung`, Wahl „Dunkel“ (Standard), „Hell“, „Wie iPhone“. `js/thema.js` läuft als normales Skript im `<head>` und setzt `data-thema` an `<html>`; die Wahl liegt in `localStorage` (`fitness-darstellung`), nur auf dem Gerät. Der helle Farbsatz `:root[data-thema="hell"]` ändert nur Farben. **Neue Farbvariable → in beide Blöcke** (Test). `prefers-color-scheme` nur in `js/thema.js`. `--streifen` (nur Installationen bis 1.48) ist auch hell dunkel, weil Uhr und Akku dort weiß sind. Startbilder und Manifest bleiben dunkel.
- **Variablen:** Flächen `--bg --glas --glas-dicht` (für Flächen, unter denen Inhalt scrollt) `--feld`, Text `--text --text2 --inaktiv`, `--auf-hell` (Schrift auf farbigen Flächen und auf `--text`; im hellen Modus weiß), Ampel `--gruen --gelb --rot`, Akzent `--akzent`, Eiweiß `--blau`, Abstände `--a1`…`--a6` (4, 8, 12, 16, 24, 32), Rundungen `--r-…`, Schrift `--t-…` (nie unter 11 px).
- **Bausteine:** Glaskarte `karte()` bzw. Klasse `karte` (`haupt` = große Karte), Pillen-Knopf `knopf` (`haupt`, `weiss`, `gefahr`, `schmal`, `gross`, `breit`), Rest in `js/ui/bausteine.js`. Neue Bildschirme benutzen nur diese; Hilfsklassen (`abstand`, `mitte`, `hakenzeile`, `gruppe` …) statt `style`.
- **Rückfragen und Meldungen (seit 1.32):** nie `confirm()`/`alert()`, sondern `await bestaetige('Frage? Erklärung', 'Knopftext')` bzw. `await melde(text)` (ein Test prüft das). Der Text bis zum ersten „?“ wird der Titel; Knöpfe mit Löschen, Verwerfen usw. sind automatisch rot. Neue Eingabeformulare: `plusKnopf` öffnet ein `sheet`. Der kurze Hinweis (`toast`) liegt als Popover auch über offenen Fenstern.
- **Fenster und Tastatur (seit 1.62):** iOS verkleinert die Seite bei offener Tastatur nicht. `folgeTastatur()` in `sheet()` liest `window.visualViewport` und setzt Klasse `tastatur`, `--tastatur-hoehe` und `--sichtbar-hoehe`; gilt für alle Fenster. Der Kopf steht, `.sheet-inhalt` scrollt. Soll mehr stehen bleiben (Suche bei „Essen eintragen“): alles in `.sheet-spalte`, die Liste in `.sheet-rollt`.
- **Formulare auf der Seite (seit 1.67):** Was erst mit „Speichern“ übernommen wird und nicht in einem `sheet` liegt, bekommt das Attribut `data-formular` (Cardio, Werte von der Uhr, Lebensmittel, Ziel ändern). Dann zeichnen Rückkehr in die App und Abgleich nicht neu (`formularOffen()` in `js/store.js`), und das Neuladen nach einem Update wartet bis zum nächsten Bildschirmwechsel (`ladeNeu()` in `js/app.js`). Der Abgleich kann `S.state` inzwischen ersetzt haben: beim Speichern immer `S.state` frisch lesen.
- **Suchfelder (seit 1.62):** `type="search"`, `name` und Platzhalter ohne „Name“, `autocomplete="off"`, sonst blendet iOS „Kontakt autom. ausfüllen“ ein. Beides ist auf dem iPhone noch zu bestätigen (Stand 30.12.2026).
- **Graphen:** `diagramm({ baender: [{ von, bis }] })` zeichnet Zielbereiche als blasse Flächen (null = bis zum Rand).
- **Fallback:** ohne `backdrop-filter` oder bei „Transparenz reduzieren“ feste Fläche `--fest`; bei „Bewegung reduzieren“ keine Animationen.
- **Kopf:** Ein Bildschirm liefert `{ titel, ueber, zurueck, knoten }`; `ueber` = kleine Zeile über dem Titel. Mit `zurueck` ist der Kopf klein und bleibt stehen.
- **Lichtschein:** `setzeSchein(status)`; „Heute“ nutzt `tagesLage()`. Wunsch des Nutzers: Solange der Tag läuft, ist Unfertiges nicht rot; „Knapp“/„Drüber“ nur über dem grünen Kalorienbereich. Bewertung, Kalender und Streak bleiben unverändert.
- **Übergänge (seit 1.33):** Bildschirmwechsel (`#inhalt.wechsel`) und Fenster auf/zu, 150–250 ms, nur ohne „Bewegung reduzieren“. `sheet().zu()` schließt erst nach 160 ms; das `close`-Ereignis kommt also später als Code direkt nach `zu()` (deshalb in `beimSchliessen` nichts zurücksetzen, was dieser Code gerade gestartet hat). Keine Vibration.
- **Statusleiste (seit 1.48.1):** iOS 26 zeichnet bei Homescreen-Apps den oberen Rand weich, bis etwa 43 px unter die Statusleiste, auch ohne Scrollen (Datumszeile war unlesbar). Es unterbleibt nur mit Statusleisten-Stil `default` **und** einem echten, fixierten Element oben (`#streifen`: volle Breite, über 10 px hoch, deckende `background-color`, kein `backdrop-filter`, kein Pseudo-Element). Nie wieder `black-translucent`, nichts Schmales fixiert über die obere Mitte legen. Den Stil liest iOS nur beim Hinzufügen zum Homescreen: ältere Installationen (`--oben` > 0) bekommen über `--kopf-oben` mehr Abstand, damit der Inhalt unter dem weichen Bereich beginnt. Alles, was oben beginnt, nimmt `--kopf-oben`, nicht `--oben`. Der Lichtschein läuft oben auf null aus, damit kein Rand entsteht. Im Desktop-Browser ist der iOS-Effekt nicht nachstellbar; auf dem iPhone des Nutzers ist das Datum scharf (bestätigt am 29.12.2026). Quellen: github.com/rexdotsh/ios-pwa-top-blur, WebKit-Fehler 317153.
- **Symbol, Startbild (seit 1.33):** `npm run icons` erzeugt Symbole und Startbilder (`icons/start/`, je iPhone-Größe ein Link in `index.html`, nicht im Offline-Cache). Das neue Symbol erscheint erst nach erneutem Hinzufügen zum Homescreen; das Löschen der alten App löscht aber die Daten auf dem Gerät → vorher sichern.
- **Entscheidungen für die nächsten Stufen:** Hauptkarte zeigt „kcal übrig“ bis zum **Tagesziel** (`kcal.ziel`, nicht Obergrenze).

## Phasen und Ereignisse in den Graphen (seit 1.39, `js/core/ereignisse.js`)

- **Jeder Zeitverlauf** läuft über `diagramm()`; die Phasen kommen dort von selbst dazu (auch als Fläche in `funke()`). Neue Graphen brauchen nichts extra; steht ein Punkt für eine Woche (Montag), `wochen: true` angeben.
- **Phasen** = Ereignisse plus Modus-Zeiträume (nicht doppelt gespeichert). Ein offener Modus reicht bis heute. Ein Ereignis, das ganz in einem Modus gleicher Art liegt, wird nicht zusätzlich gezeigt.
- **Ereignisse markieren nur**, Ziele und Bewertung ändert allein der Modus.
- **Unverändert-Regel:** Ohne Phase im Zeitraum (oder ausgeblendet) ist die Zeichnung genau wie in 1.38.2; ein Test vergleicht Prüfsummen. Beschriftungen stehen in eigenen Zeilen über der Zeichenfläche. Farben: nie Ampelfarben.

## Werte ablesen in Graphen (seit 1.44, `js/core/ablesen.js`, `js/ui/ablesen.js`)

- **Alle Zeitverläufe** (`diagramm()`, `kombiGraph()`, `funke()`) rufen `ablesbar()` auf; ein neuer Graph über `diagramm()` kann es von selbst. Dort `ablesen: { einheit, stellen }` angeben; `wertText`/`zusatz` am Punkt und `wertAm` an der Serie (Wert ohne Haltepunkt, z. B. Zielpfad) sind möglich.
- **Bedienung:** seitlich wischen oder kurz liegen lassen (180 ms) zeigt Linie, Punkt und Karte; Loslassen schließt. Antippen zeigt sie 4 Sekunden. Senkrechtes Wischen scrollt die Seite, auch wenn es auf einem Graphen beginnt; sobald abgelesen wird, ist das Scrollen gesperrt (`touchmove` mit `preventDefault`, `passive: false`).
- **Karte** hängt am `body` (in einer Glaskarte wäre `position: fixed` an diese gebunden) und liegt über dem Finger, am rechten Rand links der Linie. Phasen erscheinen als Zusatzzeile, wenn sie eingeblendet sind.
- **Die Zeichnung bleibt unverändert**; Linie und Punkte entstehen erst beim Berühren.
- **VoiceOver:** je Graph ein unsichtbarer Knopf „Alle Werte des Graphen“, der die Datenpunkte als Liste aufklappt. Ausnahme `funke()` (in einem Link; dieselben Werte stehen unter Fortschritt). Dort öffnet Antippen weiter den Link, nur Wischen liest ab.
- **Auf dem iPhone bestätigt** (Nutzer, 29.12.2026): Wischen funktioniert.

## Trends (seit 1.40, `#trends`, `js/core/trends.js`, `js/ui/trends.js`)

- **Unterreiter unter Fortschritt** (Vorschlag angenommen am 28.12.2026). Oben die Zeitraum-Auswahl 1 Monat / 3 Monate / 6 Monate / Alles, sie gilt für alle Trend-Graphen. Der Zeitraum beginnt nie vor dem ersten Wert.
- **Kombi-Graph:** oben Gewicht (links, kg) und Bauchumfang (rechts, cm, Ziellinie), darunter je eingeschalteter Reihe ein eigener Streifen auf derselben Zeitachse. Verschiedene Einheiten nie übereinander zeichnen.
- **7-Tage-Schnitte** rechnen auch mit Tagen vor dem Zeitraum. Kalorien, Eiweiß und Schritte von heute zählen noch nicht. Der grüne Kalorienbereich ist über dieselben Tage gemittelt wie der Schnitt. Lücken über 10 Tage unterbrechen die Linie.
- **Antippen** (oder seitlich wischen, ‹ ›) zeigt alle Werte des Tages; nahe einer Bauchmessung rastet die Anzeige auf dem Messtag ein. Beim Bauchumfang stehen letzte und nächste Messung (`naechste` aus `trendTag()`).
- **Tempo und Prognose (seit 1.41, `js/core/tempo.js`):** Tempo = Ausgleichsgerade der letzten 28 Tage, mindestens 14 Gewichtstage bzw. 4 Bauchmessungen. Prognose nur, wenn 4 UND 8 Wochen genug Werte haben und beide Richtung Ziel zeigen, höchstens zwei Jahre voraus. Urlaub, Feiertage und Krankheit (Modus oder Ereignis) samt 7 Tagen danach zählen nicht; Minimalversion, Verletzung und Sonstiges zählen. `tempo_gruen_min/max` stehen als positive Abnahme pro Woche in den Zielen (die iPhone-Tastatur hat kein Minus); zwischen 0 und `tempo_gruen_min` gelb, Zunahme rot.
- **Kraft-Index (seit 1.42, `js/core/kraftindex.js`):** Zuordnung vom Nutzer am 28.12.2026 bestätigt; sie steht in den Daten (`einstellungen.kraftIndex`) und wird unter Mehr → Trainingsplan und Einheiten → Kraft-Index gepflegt, neue Übungen erscheinen dort als „Noch nicht zugeordnet“. Verglichen wird nur innerhalb einer `gruppe` und Messart (kg, Wdh., Sek.); eine später dazukommende Gruppe startet auf dem letzten Stand der Familie. „je Hand“ und „ohne Band“ werden aus der Notiz der Übung im Plan der jeweiligen Einheit gelesen (Gewicht doppelt bzw. Band „ohne“). Bandübungen ohne eingetragenes Band zählen nicht. Eine Krafteinheit zählt für „wenig Daten“ erst ab 3 zugeordneten Übungen (sonst z. B. Haltungsübungen).
- **Monatsvergleich (seit 1.43, `js/core/monate.js`):** ein Monat je Spalte ab `einstellungen.start`, neuester rechts. Heute zählt bei Essen und Schritten noch nicht, ein offenes Training nicht als geplant. „Erledigt“ = Training grün (wie in der Wochenwertung). Kraft-Index ohne laufende Woche und Wochen mit wenig Daten; eine Woche gehört zum Monat ihres Donnerstags. Pfeilfarbe: Gewicht und Bauch runter gut, Schritte/Training/Kraft rauf gut, sonst gut, wenn der Wert im Zielbereich liegt oder ihm näher kommt.
- `diagramm({ antippen, gewaehlt })` (seit 1.42): Tippen wählt den nächsten Punkt.
- Neue Graphen hier: Phasen über `phasenBild()` und `phasenLegende()` aus `js/ui/dom.js`, Element mit Klasse `diagramm` und `zeichne`.

## Navigation (seit 1.30)

- **Schwebende Leiste** mit 5 Reitern: Heute · Essen · Training · Fortschritt · Mehr (nur Symbole, `aria-label`). Maße: `--leiste-h`, `--leiste-unten`; der untere Innenabstand von `#inhalt` hält den letzten Eintrag frei.
- **Unterreiter (seit 1.45)** oben auf der Seite, `umschalter()`: **Essen** = Heute · Rezepte · Lebensmittel (`ESSEN_TEILE`), **Fortschritt** = Trends · Messungen (`#fortschritt`) · Fotos · Check-in · Kalender · Schlaf (`FORTSCHRITT_TEILE`, seitlich wischbar). Der Reiter Fortschritt öffnet `#trends`. Unterseiten mit Zurück-Knopf zeigen keine Unterreiter.
- **„Mehr“ (seit 1.45)** hat genau drei Gruppen (vom Nutzer bestätigt, nichts daneben anlegen): **Einstellungen** (Ziele, Ereignisse, Modus, Trainingsplan und Einheiten mit Bändern und Kraft-Index), **Daten** (Import, Abgleich mit Dropbox, Export, Sicherung und Wiederherstellen mit Erstbefüllung/Testdaten/Löschen, Yazio und App), **Gesundheit** (Blutwerte, Supplements). Info hängt an der Versionszeile. Keine Bezeichnung „Entwickleroptionen“.
- Alte Adressen (`#mehr/checkin`, `#mehr/einstellungen`, `#mehr/daten`, `#mehr/gesundheit`) leitet `UMGEZOGEN` weiter.
- **`tests/erreichbar.test.mjs`** startet in der Leiste, folgt allen Links und ruft jede Funktion einmal auf. Neue Funktion → dort eintragen.
- **Zurück** führt bei Bildschirmen mit mehreren Eingängen (Tag, Trainingsplan, Kraft-Index) zur zuletzt besuchten Einstiegsseite (`navigation()`).
- **„+ Essen“** (`#plus-essen`, nur auf „Heute“) und die Knöpfe auf „Essen“ rufen ausschließlich `essenEintragen()` in `js/ui/essen.js` auf. Die Summen aus Yazio lassen sich weiter über „Tageswerte eintragen“ (unten auf „Essen“) nachtragen.
- **„Essen“** zeigt „Heute gesamt“ mit „übrig bis Ziel“ und allen Werten, darunter die vier Mahlzeiten; Farben über `laufendeFarbe()` (Unfertiges nicht rot).

## Bildschirm „Heute“ (seit 1.31)

- **Reihenfolge (mit dem Nutzer abgestimmt):** Kopf mit Status-Pille (`rechts` im Ergebnis des Bildschirms) → Testdaten/Willkommen, Modus-Banner, Rückkehr → Hauptkarte → Training | Schritte → fällige Hinweise → „Für heute noch“ (abends) → Gewicht, im Urlaub „Ziel: halten“ → Schnelleingabe → Tageswertung mit Streak → Schlaf. Neue Hinweise gehören in `teile`, nicht über die Hauptkarte.
- **„An Claude schicken“ (seit 1.47):** ganz unten auf „Heute“ (`tagesText()`) und im Check-in (`checkinText()`). Kopiert den Text immer und öffnet dazu das iOS-Teilen-Menü; ohne Teilen oder bei Abbruch Meldung „Kopiert – in Claude einfügen“. Kopieren und Teilen starten ohne `await` dazwischen direkt im Antippen, sonst blockiert iOS. Auf dem iPhone bestätigt (Nutzer, 29.12.2026): Der Text kommt in der Claude-App an. **Nie an einen Server senden.** Seit 1.55 steht nach den Nährwerten „Verbleibend“ (`restZeile()`), Cardio hat je Wert eine Zeile, Fehlendes entfällt. Im Testdaten-Modus steht eine Warnzeile im Text.
- **Trainingskarte (seit 1.43.2):** nur Kurzname (`planKurzname()` in `js/core/ziele.js`: Feld `kurz` → Text vor dem ersten Doppelpunkt → Einheit → erste Wörter bis 25 Zeichen) und höchstens eine Zeile Kurzinfo. Antippen öffnet den vollständigen Text (`planHalb()`); „Starten“/„Eintragen“ bleiben auf der Karte. Lange Texte nie direkt auf die Karte setzen.
- **Hauptkarte:** kcal übrig bis zum **Tagesziel** (`kcalRest()`), darüber „+X kcal drüber“ in Gelb, über `gelbMax` in Rot. Die Pille wird erst über dem grünen Bereich „Knapp“ bzw. „Drüber“, deshalb kann die Zahl schon gelb sein, während die Pille noch „Auf Kurs“ zeigt.
- **Laufender Tag:** Unfertiges ist offen/neutral statt rot (`laufendeBereiche()`, `wertungBlock({ laufend })`); nur Anzeige auf „Heute“, Bewertung, Kalender und Streak bleiben unverändert.
- **Neuzeichnen:** `teileHeute()` liefert `oben` und `unten`; das Formular dazwischen bleibt beim Tippen stehen.

## Gestaltung (seit 1.5)

- **Symbole:** `js/ui/symbole.js` enthält alle Symbole als einfache Strichzeichnungen (24 × 24, `currentColor`). Neue Übung ohne passendes Symbol → Muster in `ARTEN` ergänzen (erster Treffer gewinnt), sonst erscheint die Hantel.
- **Farbgruppen** (`.k-druecken`, `.k-ziehen`, `.k-schulter`, `.k-beine`, `.k-rueckseite`, `.k-rumpf`, `.k-cardio`, `.k-kraft` in `css/app.css`): eigene Farbe je Gruppe. **Grün, Gelb und Rot bleiben dem Status vorbehalten** und werden nicht als Gruppenfarbe verwendet.
- **Bausteine im Trainingsbereich:** Wochenleiste (`wochenLeiste`, Farbe = Status des Trainings), Einheiten-Karten (`einheitKarte`), Marken mit Symbol (`chip`, `zielChips`), Übungskarte mit farbigem Rand, Symbol und Satz-Punkten (`.ukarte`, `.pips`), Timer mit Zeitbalken und „x/y Sätze“.

## Training durchführen und Steigerung

- **Auswahl am Plantag (seit 1.7):** Hat ein Plantag `wahl` (2–4 Einträge `{ text, einheit }`), fragt die App auf „Heute“ und auf „Training“ „Wie trainierst du heute?“ und zeigt je Möglichkeit einen Knopf (`planAuswahl()` in `js/core/ziele.js`). Beim Nutzer: Samstag „Alleine“ → Kraft C, „Mit …“ → Studio-Einheit. Gewertet wird wie bisher nach `typ` (Bonus: jede Krafteinheit grün, sonst grau). Die konkreten Namen stehen in den Daten des Nutzers, nicht im Code.
- **Eigene Übung im Training (seit 1.7):** Karte „Eigene Übung hinzufügen“ im laufenden Training. Mit Haken „Künftig immer in …“ wird sie über `ergaenzePlanUebung()` dauerhaft in den Plan der Einheit geschrieben. Sie bekommt automatisch einen eigenen Verlauf.
- **Übungsnamen:** `uebungsName()` schneidet alles nach dem ersten Komma und reine Hinweis-Klammern ab (beginnen mit Tempo, je, nach, langsam oder einer Ziffer). Andere Klammern gehören zum Namen: „Liegestütze (Studio)“ ist eine eigene Übung mit eigenem Verlauf.
- Ein Satz ohne eingetragene Wiederholungen lässt sich nicht bestätigen (die App setzt den Cursor ins Feld).
- **Ablauf (seit 1.4):** Eine Einheit öffnet zuerst eine **Übersicht ohne Zeit** (`vorbereitung()` in `js/ui/training.js`): alle Übungen mit Ziel, Pause und letztem Stand. Erst „Training starten“ legt den Entwurf an und startet die Zeit.
- **Einfache und anspruchsvolle Version:** Hat eine Plan-Übung `schwer`, gibt es je Übung einen Knopf zum Wechseln (in der Übersicht und im laufenden Training). `variante()` in `js/core/kraft.js` baut die anspruchsvolle Version (erbt Sätze und Pause; Wdh./Sek./kg nur, wenn sie selbst nichts angibt). Vorbelegt wird die zuletzt trainierte Version (`zuletztSchwer()`). Beide Versionen haben eigene Namen und damit getrennte Verläufe unter „Steigerung je Übung“. Pflegbar unter Mehr → Trainingsplan oder per Import (`einheit`, Feld `schwer`).
- **Einheit nachträglich bearbeiten (seit 1.46, `js/core/bearbeiten.js`, `js/ui/bearbeiten.js`):** Knopf „Bearbeiten“ in der Detailansicht einer Krafteinheit → `#training/bearbeiten/ID`. Je Satz kg/Band, Wdh. bzw. Sekunden, Satz löschen/hinzufügen, Notiz je Übung. Gearbeitet wird auf einer Kopie, die bis „Änderungen speichern“ oder „Abbrechen“ im Speicher bleibt (nicht über einen Neustart). Zeiten (`start`, `dauer_sek`, `pause_sek`, `pause_geplant_sek`, `dauer_min`, `ende`) werden nie geändert; ergänzte Sätze haben keine. Übungen ohne Sätze entfallen. **Nichts Abgeleitetes speichern:** Bestwerte, Steigerung, Kraft-Index und stand.md werden immer aus `trainings` berechnet und stimmen deshalb von selbst. Cardio und ersetzte Einheiten haben keinen Knopf.
- **Bewegtes Gewicht (seit 1.57, `js/core/volumen.js`):** Summe kg × Wdh. ohne Körpergewicht und Halten, eine Zeile in der Detailansicht (= Zusammenfassung), in „An Claude schicken“ und stand.md. Bewusst ohne Graph, Farbe und Bewertung; nie speichern. „je Seite/je Bein“ ×2 (aus Name, Notiz oder Plan; „einarmig“, „einbeinig“, Ausfallschritt, Split Squat immer). kg gilt bei zwei Hanteln als Summe beider, außer der Plan der Einheit sagt „je Hand“ (Gym A/B): dann ×2.
- **Pause je Übung:** `pause_sek` im Plan ist die vorgeschriebene Pause nach jedem Satz. Nach ✓ startet der Timer mit genau diesem Wert und zeigt „Soll … Sek.“. Ohne Angabe gilt `einstellungen.pauseSek` (Standard-Pause). Einstellbar unter Mehr → Trainingsplan und Einheiten (Feld „Pause“) oder per Import (`einheit`).
- **Halte-Timer (seit 1.32, `js/core/halten.js`, `haltenFenster()` in `js/ui/training.js`):** Übungen mit `sek` haben im Live-Training je Satz einen ▶-Knopf. 5 Sekunden Vorlauf, dann zählt die Zeit bis zu den Sekunden im Feld herunter und danach weiter hoch; Töne vor Beginn und Ziel. „Fertig“ trägt die gehaltenen Sekunden ein, bestätigt den Satz und startet die Pause; der Satz beginnt mit dem Halten. Seitstütz oder „je Seite“ in Name/Notiz (`jeSeite()`): zwei Durchgänge, eingetragen wird die kürzere Seite. Das Eintippen von Hand bleibt möglich.
- **Pausen-Signal (seit 1.12):** bei 3 und 2 Sekunden Restzeit ein kurzer Ton, in der letzten Sekunde ein langer Ton bis zum Pausenende. Der Zeitplan kommt aus `pausenSignal()` (`js/core/signal.js`, getestet); `signalPlanen()` in `js/ui/training.js` plant die Töne beim Start der Pause fest auf der Web-Audio-Uhr ein und plant bei „+15 s“ neu; „Pause aus“, Anhalten und Verlassen brechen ab. Freigeschaltet wird Web Audio beim ersten Tippen im Training (`tonBereit()`), wie iOS es verlangt. Ausgabe über das aktive Gerät (auch Kopfhörer).
- **Bildschirm bleibt an (seit 1.13):** Während eines laufenden Trainings (nicht beim Nachtragen und nicht in der Übersicht davor) hält `wachhalter()` aus `js/core/wach.js` den Bildschirm über die Screen-Wake-Lock-Schnittstelle an. Beim Beenden, Verwerfen oder Verlassen wird freigegeben. Geht die App in den Hintergrund, gibt das System frei; bei der Rückkehr wird neu angefordert. Fehlt die Unterstützung oder lehnt das Gerät ab (z. B. Stromsparmodus), passiert still nichts.
- **Bestwert-Meldung (seit 1.14):** Nach jedem bestätigten Satz prüft `rekord()` (`js/core/kraft.js`) gegen alle früheren Sätze der Übung (frühere Einheiten plus die heute schon bestätigten). Mit Gewicht, in dieser Reihenfolge: mehr Gewicht als je zuvor bei mindestens so vielen Wiederholungen (üblicher „Wiederholungs-Bestwert“: 16 kg × 10 zählt auch nach 14 kg × 12), mehr Wiederholungen bei gleichem Gewicht, höchster Satz (kg × Wdh.). Ohne Gewicht zählen Wiederholungen bzw. Sekunden. Ohne frühere Einheit gibt es keinen Rekord. Die App blendet „Neuer Rekord: Übung 16 kg × 12“ ein und markiert den Satz. `markiereRekorde()` kennzeichnet im Übungsverlauf die Einheiten, in denen ein Rekord fiel.
- **Check vor dem Training (seit 1.16, Logik `js/core/check.js`):** Beim Live-Start einer Krafteinheit fragt die Übersicht (`checkKarte()` in `js/ui/training.js`) Muskelkater, Schlaf, Energie je 1–5 (5 = gut), bei Muskelkater ≤ 2 auch die Regionen (Oberkörper/Beine/Rumpf, mehrere). Stufe nach Summe (`checkStufe()`, Grenzen als Ziele `check_normal_ab` 11, `check_leicht_ab` 7, `check_reduziert_ab` 4): **normal** (Plan bleibt, anspruchsvolle Version je Übung wählbar) · **leicht** (alle einfach, Übungen der Muskelkater-Regionen je ein Satz weniger, Region über `uebungsRegion()`) · **reduziert** (unter 7 oder ein Wert = 1: alle einfach, höchstens 2 Sätze, Hinweis „Heute kurz halten …“) · **ersatz** (unter 4: Spaziergang/Laufband statt Kraft). Vorschlag mit Begründung; „Vorschlag übernehmen“ oder „Trotzdem normal“. Ohne Antworten startet das Training wie bisher. Gespeichert an der Einheit: `check_muskelkater, check_schlaf, check_energie, check_regionen, check_vorschlag, check_angenommen`; Anzeige im Einheiten-Detail (`checkZeile()`).
- **Wertung mit Check:** angepasster Vorschlag vollständig = erledigt (grün); mit offenen Sätzen beendet = automatisch verkürzt. Ersatz legt eine Krafteinheit mit `ersetzt: true, verkuerzt: true` und ohne Übungen an (gelb, 50 %; am Bonus-Tag ebenfalls gelb statt grün) und öffnet „Cardio eintragen“.
- **Satz- und Pausenzeiten (seit 1.19, `js/core/satzzeit.js`):** Bei einem Live-Training speichert die App je Satz `start` (Ortszeit Berlin, `berlinIso()`), `dauer_sek` und `pause_sek` (gemessen, nicht geplant), je Übung `pause_geplant_sek`, an der Einheit `start` und `ende`. Gezählt wird auf der Trainingsuhr (angehaltene Zeit zählt nicht). Satzende = ✓ (`zeitBeiHaken()`), Satzbeginn = Ende der vorigen Pause (`en.bereitLauf`: Soll-Pause nach ✓ bzw. „Pause neu“, +15 s, „Pause aus“ oder Anhalten beenden sie früher) bzw. Trainingsstart. Kommt der ✓ vor Ablauf der Pause (Supersatz), begann der Satz direkt nach dem vorigen (Pause 0). Pause = bis zum chronologisch nächsten Satz, egal welcher Übung; beim allerletzten Satz `null`. ✓ zurücknehmen verwirft die Zeiten und stellt die Pause davor wieder her. Nachträge und alte Einheiten haben keine Zeitfelder. Die Einheiten-Ansicht zeigt die Karte „Satz- und Pausenzeiten“ (reine Satzzeit, Pausenzeit gesamt, je Übung Ø Pause gegen geplant; `zeitAuswertung()`). Die Felder stehen in stand.md (über `exportDaten`) und sind im Import erlaubt.
- **Bänder (seit 1.26, `js/core/band.js`):** Satzfeld `band` (Text) und Plan-Feld `band` (Startband). Reihenfolge in `einstellungen.baender` (Start grün, blau, schwarz, rot, ohne; stärkste Hilfe zuerst, der letzte Eintrag ist das Ziel), bearbeitbar unter Mehr → Trainingsplan und Einheiten → Bänder. Bandübungen (Plan-Feld band oder frühere Sätze mit band) zeigen im Training statt kg eine Bandauswahl je Satz, vorbelegt aus der letzten Einheit (`bandVorbelegung()`). `bandSteigerung()`: alle Sätze mit demselben Band an der oberen Wiederholungszahl → nächstes Band vorbelegt und Hinweis. Rekorde vergleichen nur Sätze mit gleichem Band. Übungsverlauf: Karte „Band“ als Treppe (Y-Achse Bandnamen, Beschriftung = Wiederholungen). `ergaenze()` verschiebt „Band X · …“ am Anfang einer Plan-Notiz ins Feld (Gym B).
- **Live oder Nachtrag (seit 1.68):** entschieden beim Start, gespeichert als `live` im Entwurf, gelesen über `istLive()`. So bleiben Dauer und Zeiten auch über Mitternacht; die Einheit gehört zum Tag des Starts. Nach Mitternacht und ab 12 Stunden Laufzeit gilt sie als vergessen, dann wird die Dauer von Hand eingetragen.
- Timer oben: **Anhalten/Fortsetzen** (ganze Einheit, Zeit steht) und **Beenden** (speichert bestätigte Sätze, fragt bei offenen Sätzen nach). Darunter die Satzpause, die nach jedem ✓ automatisch startet.
- Jede gespeicherte Einheit hält je Übung alle Sätze mit Gewicht und Wiederholungen fest.
- **„Steigerung je Übung“** (auf „Training“ und „Fortschritt“): letzter Stand je Übung, Veränderung zur vorherigen Einheit und seit dem ersten Eintrag. Detail je Übung: Bestwert, Diagramme (Gewicht, Wiederholungen, Gewicht × Wdh.), alle Einträge mit Veränderung.
- Übungen werden über `uebungsSchluessel()` zusammengeführt (`uebungsName()` in Kleinschreibung, siehe oben). Mehr Gewicht zählt als Steigerung, auch bei weniger Wiederholungen.

## Cardio (seit 1.25, `js/core/cardio.js`)

- Optionale Felder: `km_geschaetzt`, `quelle` (Laufband/Uhr/Schritte/manuell), `puls_schnitt`, `puls_max`, `kcal_aktiv` – im Formular „Cardio eintragen“ (Haken „Strecke nur geschätzt“, Rest unter „Mehr Angaben“) und per Import.
- Geschätzte Strecken: „ca. 5,5 km“ plus Symbol `ungefaehr`; nicht in km-Summe und längster Strecke (`cardioStatistik()`), dort getrennt als „geschätzt“. Fußball: Strecke freiwillig.
- Einheiten-Detail (Cardio): Karte „Werte“ (Dauer, Strecke, Puls Ø/max, aktive kcal, Quelle), „Bisher: Art“ (ab 2 Einträgen), bei Fußball Diagramm „Puls beim Fußball“ (Ø und max). Aktive kcal fließen nicht in die Ernährung ein.

- **Werte der Uhr (seit 1.56):** `uhrFelder()` (`js/ui/bearbeiten.js`) für Kraft und Cardio, Anzeige immer über `uhrText()`. Nach dem Beenden einer Krafteinheit ist die Detailansicht die Zusammenfassung und zeigt einmalig die Karte „Werte von der Uhr“ (`geradeBeendet`), danach über „Bearbeiten“.
- **Laufen und Laufband (seit 1.56):** eigenes Formular mit Zeit (`zeitFeld()`: nur Ziffern, 2830 → 28:30, weil die iPhone-Zahlentastatur keinen Doppelpunkt hat), Tempo, Schmerz-Check, Notiz aus dem Wochenplan (nur an Lauftagen, bis der Nutzer sie ändert). `zeit_sek` ist genau, `dauer_min` wird daraus gesetzt (`zeitAngleichen()` beim Import).
- **Tempo nie speichern, wenn es berechenbar ist:** immer `tempoVon()`/`tempoText()`. `tempo_min_km` steht nur ohne Strecke in den Daten; stand.md bekommt das Tempo immer dazu.
- **Steigerungshinweis:** `steigerungMoeglich()` ab 2 Läufen in Folge mit `schmerz: 'nein'`. Läufe ohne Antwort zählen nicht mit und unterbrechen nicht. Eine Planänderung am Lauftag mit `gueltig_ab` startet neu. Der Plan wird nie automatisch geändert. `schmerzAusNotiz()` hat einmalig „schmerzfrei“ aus alten Notizen übernommen (`einstellungen.schmerzUebernommen`).

## Besonderheiten der Daten

- Rezepte aus der health-data.json: `standard_meals` (pro Portion) und `foods_per_100g` (pro 100 g). Die Kategorie wird geschätzt (Gerichte → Abendessen) und ist in der App änderbar.

- Eiweißwerte bis 13.11.2026 sind 5–15 g zu niedrig (falsches Proteinpulver in Yazio). Diese Tage tragen `ungenau: true` und werden als „Werte ungenau“ gezeigt. Ein neuer Eiweißwert per Import entfernt die Markierung.
- Die Minimalversion beginnt laut Erstimport am 07.12.2026 ohne Enddatum (Prüfungstermin unbekannt); der Nutzer schaltet sie aus oder trägt ein Ende ein. Ein Urlaub unterbricht sie nur.
- Blutwerte ohne Normbereich in der Quelldatei werden ohne Markierung angezeigt.
- Tanita-Messung mit `ungueltig` bleibt sichtbar (ausgegraut), fließt nicht in Verläufe ein.

## Bekannte Grenzen

- iOS: Vibration gibt es in Safari nicht; der Timer-Ton funktioniert nur, solange die App im Vordergrund ist. Ob der Stummschalter des iPhones die Töne unterdrückt, ist auf dem Gerät nicht geprüft (Stand 16.11.2026).
- Einheiten im Plan können in der App bearbeitet, aber nur per Import (`einheit`) neu angelegt werden; umbenennen und löschen geht nicht. Eine zweite Einheit zur Auswahl lässt sich unter Mehr → Trainingsplan und Einheiten je Wochentag einstellen.
