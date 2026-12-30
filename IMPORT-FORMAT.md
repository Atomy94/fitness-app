# Import-Format „FITNESS-IMPORT v1“

Dieses Dokument beschreibt vollständig, welche Datenblöcke die App unter **Mehr → Import** annimmt.
Es ist die verbindliche Vorlage für Claude (im Chat) und für spätere Erweiterungen der App.

Umsetzung im Code: `js/core/import.js` · Tests: `tests/import.test.mjs`

## Aufbau

Ein Textblock, dessen erste Zeile exakt `FITNESS-IMPORT v1` lautet. Danach folgt ein JSON-Objekt mit der Liste `eintraege`.

```
FITNESS-IMPORT v1
{
  "eintraege": [
    { "typ": "tag", "datum": "2026-11-14", "kcal": 2078, "eiweiss_g": 172, "kh_g": 206, "fett_g": 54, "ballaststoffe_g": 28.5, "ges_fett_g": 22.1, "salz_g": 6.2, "schritte": 6900, "gewicht_kg": 93.4, "bauch_cm": null, "schlaf_h": 7.5, "schlaf_qualitaet": 4, "stress": 5, "kreatin": true, "fussball": null, "notiz": "..." },
    { "typ": "training", "datum": "2026-11-14", "einheit": "Kraft C", "dauer_min": 35, "verkuerzt": false, "uebungen": [ { "name": "Liegestütze", "saetze": [ { "wdh": 10, "kg": 0 }, { "wdh": 10, "kg": 0 } ], "notiz": "..." } ], "notiz": "..." },
    { "typ": "cardio", "datum": "2026-11-14", "art": "Laufband", "dauer_min": 26, "km": 2.85 },
    { "typ": "messung", "datum": "2026-11-15", "bauch_cm": 101, "koerperfett_pct": null, "quelle": "Maßband" },
    { "typ": "ziel", "gueltig_ab": "2026-12-07", "schluessel": "kcal_mo_sa_min", "wert": 2350 },
    { "typ": "blutwert", "datum": "2026-11-12", "name": "Ferritin", "wert": 250, "einheit": "ng/ml", "norm_min": 30, "norm_max": 400 }
  ]
}
```

Der Block darf in Code-Zäunen (```) stehen und Leerzeilen davor haben.

## Allgemeine Regeln

- `gewicht_kg` (bei `tag` und `messung`) wird beim Import auf eine Nachkommastelle gerundet (ab 1.16.1).

1. **Pflicht sind nur `typ` und `datum`** (bei `ziel`: `gueltig_ab`, `schluessel`, `wert`; bei `training`: `einheit`; bei `cardio`: `art`; bei `blutwert`: `name`; bei `mahlzeit`: `mahlzeit` und `eintraege`; bei `rezept`, `lebensmittel` und `einheit`: `name`, kein Datum; bei `plantag`: `wochentag`, kein Datum; bei `modus`: `art` und `von` statt `datum`; bei `ereignis`: `von`, `bis`, `art` und `name` statt `datum`; bei `uebung_info`: `name`, kein Datum). Alles andere ist optional.
2. **Nur vorhandene Felder werden übernommen.** Fehlende Felder lassen vorhandene Werte unverändert.
3. **`null` bedeutet „nicht ändern“.** Ein Wert lässt sich per Import nicht löschen (das geht in der App).
   **Leere Werte (ab 1.38.1):** Steht nach dem Doppelpunkt nichts (`"schritte": ,` oder `"schritte": }`), liest die App das bei allen Typen wie `null`. Die Vorschau zeigt den Hinweis „schritte: kein Wert, wird übersprungen“, alle anderen Werte werden normal übernommen. Auch beim Ersetzen eines Trainings behält ein leeres Feld den bisherigen Wert. Leere Pflichtfelder (z. B. `datum`) bleiben ein Fehler. Das ist nur ein Auffangnetz für den Kurzbefehl; Claude lässt unbekannte Felder weg oder schreibt `null`.
4. **Datum** immer als `JJJJ-MM-TT`. Ein Datum, das es nicht gibt, ist ein Fehler.
5. **Zahlen** als JSON-Zahl mit Punkt (`93.4`). Texte mit Komma (`"93,4"`) werden ebenfalls akzeptiert.
6. **Vorschau vor dem Speichern:** Die App zeigt je Eintrag, ob er neu ist, etwas ändert (alter Wert → neuer Wert) oder unverändert bleibt. Gespeichert wird erst nach „Übernehmen“.
7. **Fehler:** Ist ein einziger Eintrag ungültig, wird der **gesamte Block abgelehnt** und nichts gespeichert. Die Meldung nennt Eintragsnummer, Feld und Grund.
8. **Unbekannte Felder** werden ignoriert und in der Vorschau als Hinweis aufgeführt. Ein **unbekannter `typ`** ist ein Fehler.

## Eintragstypen

### `tag` – Tageswerte (ein Datensatz pro Datum, Felder werden ergänzt)

Ab 1.35 werden importierte Nährwerte (Yazio) getrennt von den Einträgen in der App gespeichert und nie vermischt. Welche zählen, bestimmt ab 1.37 die Einstellung „Ernährungsquelle“ (Automatisch, Yazio-Import, App); zählt für den Tag die App, weist die Vorschau darauf hin. Am Importformat ändert sich nichts.

| Feld | Typ | Bereich | Bedeutung |
|---|---|---|---|
| `kcal` | Zahl | 0–15.000 | Kalorien laut Yazio |
| `eiweiss_g`, `kh_g`, `fett_g` | Zahl | ≥ 0 | Makros in Gramm |
| `ballaststoffe_g`, `ges_fett_g`, `zucker_g`, `salz_g` | Zahl | ≥ 0 | weitere Nährwerte. `salz_g` ist **Salz in Gramm**, nicht Natrium (Salz = Natrium × 2,5); die App rechnet nicht um |
| `schritte` | ganze Zahl | 0–200.000 | |
| `gewicht_kg` | Zahl | 20–400 | |
| `bauch_cm` | Zahl | 30–250 | wird als Messung (Quelle „Maßband“) gespeichert |
| `schlaf_h` | Zahl | 0–24 | Gesamtschlaf der Nacht, die am Morgen dieses Tages endet |
| `schlaf_qualitaet` | ganze Zahl | 1–5 | früher von Hand eingetragen; in der App seit 1.17 nicht mehr abgefragt, alte Werte werden angezeigt |
| `schlaf_tief_min`, `schlaf_rem_min`, `schlaf_leicht_min`, `schlaf_wach_min` | ganze Zahl | 0–900 | Minuten je Schlafphase (ab 1.17) |
| `einschlafen`, `aufwachen` | Text `"HH:MM"` | | Uhrzeit, auch `"6.50"` wird als 06:50 gelesen (ab 1.17) |
| `ruhepuls` | ganze Zahl | 25–150 | Schläge pro Minute (ab 1.17) |
| `hrv_ms` | Zahl | 1–300 | Herzfrequenzvariabilität in ms (ab 1.17) |
| `stress` | ganze Zahl | 1–10 | |
| `kreatin` | true/false | | |
| `fussball` | true/false | | Hat am Fußballtag Fußball stattgefunden? Bestimmt das Kalorienziel. |
| `ungenau` | true/false | | Markierung „Werte ungenau“ |
| `notiz` | Text | | |

**Salz prüfen (ab 1.59):** Liegt `salz_g` unter 0,5 g oder über 30 g, markiert die Vorschau den Wert mit „bitte prüfen“ (bei Übernahme ohne Vorschau steht der Hinweis im Protokoll). Übernommen wird er trotzdem.

**Messwerte aus dem Kurzbefehl (ab 1.17):** Bei `schlaf_h`, den Schlafphasen, `einschlafen`, `aufwachen`, `ruhepuls` und `hrv_ms` heißt ein leerer Text `""` oder `0` „keine Messung“ (Feld wird nicht geändert, der Block bleibt gültig). Zahlen dürfen in Anführungszeichen stehen; ein Punkt gilt dort immer als Dezimaltrenner (`"7.125"` = 7,125). Anleitung für den Kurzbefehl: **KURZBEFEHL-SCHLAF.md**.

Sonderfall: Ist ein Tag als „Werte ungenau“ markiert und der Import liefert einen **anderen** `eiweiss_g`-Wert (ohne `ungenau` anzugeben), entfernt die App die Markierung.

### `training` – Krafteinheit

| Feld | Typ | Bedeutung |
|---|---|---|
| `einheit` | Text, Pflicht | z. B. „Kraft A“, „Kraft B“, „Kraft C“, „Studio Oberkörper“ |
| `dauer_min` | Zahl | |
| `verkuerzt` | true/false | verkürzt = Bereich Training gelb |
| `uebungen` | Liste | je Übung: `name` (Pflicht), `saetze` (Liste), `notiz`, `pause_geplant_sek` (ab 1.19: Pause laut Plan) |
| `uebungen[].saetze[]` | Objekt | `wdh` (ganze Zahl), `kg` (Zahl, 0 = Körpergewicht), `sek` (für Halteübungen); ab 1.19 optional `start` (Zeitpunkt), `dauer_sek` (Satzdauer), `pause_sek` (gemessene Pause bis zum nächsten Satz; beim allerletzten Satz `null`); ab 1.26 optional `band` (Text, Bandstärke, z. B. `"schwarz"`, `"ohne"`) |
| `puls_schnitt` / `puls_max` | ganze Zahl | ab 1.56: Puls Ø / max laut Uhr (30–230 bzw. 30–240) |
| `kcal_aktiv` | Zahl | ab 1.56: aktive Kalorien laut Uhr; ohne Einfluss auf die Ernährung |
| `start`, `ende` | Zeitpunkt `"2026-11-21T17:05:12"` | ab 1.19: Beginn und Ende der Einheit (Ortszeit Berlin) |
| `notiz` | Text | |
| `check_muskelkater` | ganze Zahl 1–5 | ab 1.16, Check vor dem Training: 5 = kein Muskelkater, 1 = stark |
| `check_schlaf` | ganze Zahl 1–5 | 5 = sehr gut, 1 = sehr schlecht |
| `check_energie` | ganze Zahl 1–5 | 5 = voll da, 1 = platt |
| `check_regionen` | Liste | Muskelkater-Regionen (nur bei Muskelkater 1–2): `"Oberkörper"`, `"Beine"`, `"Rumpf"` |
| `check_vorschlag` | Text | Vorschlag der App: `normal`, `leicht`, `reduziert`, `ersatz` |
| `check_angenommen` | true/false | Vorschlag übernommen (false = trotzdem normal trainiert) |
| `ersetzt` | true/false | Kraft durch Spaziergang/Laufband ersetzt; zählt wie verkürzt (gelb, 50 %), auch am Bonus-Tag |

**Nur in stand.md, nicht importieren (ab 1.57):** `bewegtes_gewicht_kg` und `bewegtes_gewicht_diff_kg` berechnet die App selbst aus den Sätzen.

Alle `check_`-Felder sind optional; ältere App-Versionen ignorieren sie.

**Zeiten (ab 1.19):** Die App schreibt sie nur bei live aufgezeichneten Einheiten (siehe CLAUDE.md, „Satz- und Pausenzeiten“). Fehlen sie, bleiben die Felder weg. Wird eine Einheit später in der App bearbeitet (ab 1.46), behalten die vorhandenen Sätze ihre Zeiten; ergänzte Sätze haben keine. Ein Import darf sie mitliefern (z. B. beim Ersetzen einer Einheit), damit sie erhalten bleiben; `pause_sek: null` wird wie „fehlt“ behandelt.

**Gleiches Datum und gleiche Einheit:** Die vorhandene Einheit wird **ersetzt** (nicht ergänzt). Die Vorschau fragt mit einem Haken „Vorhandene Einheit ersetzen“ nach; ohne Haken wird der Eintrag übersprungen. Werte der Uhr, die der Import nicht nennt, bleiben erhalten (ab 1.56).

### `cardio` – Ausdauer und Sport

| Feld | Typ | Bedeutung |
|---|---|---|
| `art` | Text, Pflicht | „Laufen“ (draußen, ab 1.56), „Laufband“, „Hallenfußball“, „Spaziergang“ (diese vier wertet die App aus), sonst frei |
| `dauer_min` | Zahl | |
| `km` | Zahl | Strecke; beim Fußball freiwillig |
| `km_geschaetzt` | true/false | ab 1.25: Strecke nur geschätzt (z. B. aus Schritten). Anzeige „ca.“ mit Symbol, zählt nicht zu Bestwerten und km-Summen (wird dort getrennt als „geschätzt“ geführt) |
| `quelle` | Text | ab 1.25: `Laufband`, `Uhr`, `Schritte` oder `manuell` (sonst Fehler) |
| `puls_schnitt` / `puls_max` | ganze Zahl | ab 1.25: Puls Ø / max (30–230 bzw. 30–240). Beim Fußball gibt es einen Verlauf des Ø-Pulses |
| `kcal_aktiv` | ganze Zahl | ab 1.25: aktive Kalorien laut Uhr; nur Anzeige, ohne Einfluss auf die Ernährung |
| `zeit_sek` | ganze Zahl | ab 1.56, Laufen/Laufband: Zeit in Sekunden (28:30 = 1710). `dauer_min` wird daraus berechnet |
| `tempo_min_km` | Text oder Zahl | ab 1.56, Laufen/Laufband: Minuten je km, `"7:12"` oder `7.2` (2–60). Nur ohne Strecke nötig; mit Strecke und Zeit rechnet die App das Tempo selbst und lässt den Wert weg |
| `schmerz` | Text | ab 1.56, Laufen/Laufband: `nein`, `leicht` oder `ja` (Abbruch); Schmerzen in Knie, Schienbein oder Achillessehne |
| `notiz` | Text | |

Beispiel: `{ "typ": "cardio", "datum": "2026-11-15", "art": "Hallenfußball", "dauer_min": 60, "km": 5.5, "km_geschaetzt": true, "quelle": "Uhr", "puls_schnitt": 148, "puls_max": 182, "kcal_aktiv": 620 }`

Beispiel Laufen: `{ "typ": "cardio", "datum": "2026-11-13", "art": "Laufen", "km": 3.9, "zeit_sek": 1710, "puls_schnitt": 138, "schmerz": "nein" }`

Wird nur `dauer_min` geändert und passt sie nicht mehr zur gespeicherten Zeit, entfällt `zeit_sek`. Nach zwei Laufeinheiten in Folge mit `nein` zeigt die App am nächsten Lauftag „Steigerung möglich – mit Claude abstimmen“; Einheiten ohne `schmerz` zählen dabei nicht mit. Eine Planänderung am Lauftag (`plantag` mit `gueltig_ab`) startet die Zählung neu.

Gleiches Datum und gleiche Art: Felder werden ergänzt bzw. überschrieben (kein zweiter Eintrag).

### `messung` – Körper- und Kraftmessungen

Felder: `bauch_cm`, `koerperfett_pct`, `gewicht_kg`, `muskelmasse_kg`, `fettmasse_kg`, `fettfrei_kg`, `viszeral`, `grundumsatz_kcal`, `liegestuetze_max`, `kniebeugen_max` (Zahlen), `quelle` (Text, z. B. „Maßband“, „Tanita“, „Krafttest“), `ungueltig` (true/false), `grund` (Text).

Ein Datensatz je Datum und Quelle. Ungültige Messungen bleiben sichtbar (ausgegraut), fließen aber nicht in Verläufe ein.

### `ziel` – Ziel oder Grenzwert ab einem Datum

`gueltig_ab` (Datum), `schluessel` (siehe Liste), `wert` (Zahl) – alle Pflicht.
Tage **vor** `gueltig_ab` werden weiter mit dem alten Wert bewertet.

| Schlüssel | Bedeutung | Startwert |
|---|---|---|
| `kcal_mo_sa_ziel` | Kalorien Mo–Sa: Tagesziel (Ring) | 2200 |
| `kcal_mo_sa_min` / `kcal_mo_sa_max` | Kalorien Mo–Sa: grün von/bis | 2100 / 2450 |
| `kcal_mo_sa_gelb_min` / `kcal_mo_sa_gelb_max` | darunter/darüber rot | 1950 / 2650 |
| `kcal_so_ziel` | Fußballtag: Tagesziel (Ring) | 2500 |
| `kcal_so_min` / `kcal_so_max` | Fußballtag: grün von/bis | 2400 / 2750 |
| `kcal_so_gelb_min` / `kcal_so_gelb_max` | darunter/darüber rot | 2250 / 2950 |
| `kcal_minimal_min` / `kcal_minimal_max` | Minimalversion: grün von/bis | 2100 / 2500 |
| `kcal_minimal_gelb_min` / `kcal_minimal_gelb_max` | darunter/darüber rot | 1950 / 2650 |
| `kcal_woche_min` / `kcal_woche_max` | Wochenschnitt: grün von/bis | 2150 / 2450 |
| `kcal_woche_gelb_min` / `kcal_woche_gelb_max` | darunter/darüber rot | 2000 / 2600 |
| `eiweiss_ziel` | Eiweiß: Tagesziel (Ring) | 160 |
| `eiweiss_min` / `eiweiss_gelb_min` | grün ab / gelb ab | 150 / 135 |
| `eiweiss_max` | ab 1.24: Obergrenze, darüber gelb „über Obergrenze“ (ohne Einfluss auf die Wertung) | 180 |
| `schritte_ziel` | Schritte: Tagesziel (Phasen = mehrere Einträge mit Datum) | 5000 → 7000 → 8000 |
| `schritte_minimal` | Schritte in der Minimalversion | 6000 |
| `schritte_gelb_pct` | gelb ab … % des Ziels | 90 |
| `schritte_pflicht_grenze` | Laufband-Pflicht, wenn um 15 Uhr darunter | 2000 |
| `fussball_ersetzt_schritte_min` | ab 1.20: Fußball (Cardio, z. B. „Hallenfußball“) ab so vielen Minuten ersetzt das Schrittziel des Tages (Schritte grün) | 45 |
| `laufband_min` / `laufband_gelb_min` | Laufband: grün ab / gelb ab (Min.) | 25 / 15 |
| `spaziergang_min` | Spaziergang als Fußball-Ersatz ab (Min.) | 45 |
| `ballaststoffe_min` / `ballaststoffe_gelb_min` | grün ab / gelb ab | 30 / 25 |
| `ges_fett_max` / `ges_fett_gelb_max` | grün bis / gelb bis | 25 / 30 |
| `fett_min` / `fett_max` | Fett grün von/bis, sonst gelb (Farbe ab 1.24, ohne Einfluss auf die Wertung); `fett_max` ist auch die Grenze der Abend-Vorschläge (ab 1.8) | 55 / 75 |
| `salz_max` / `salz_gelb_max` | ab 1.24: Salz grün bis / gelb bis, darüber rot (ohne Einfluss auf die Wertung) | 6 / 7 |
| `wertung_kcal_pct` / `wertung_eiweiss_pct` / `wertung_training_pct` / `wertung_schritte_pct` | Gewichte der Tageswertung in % (ab 1.9) | 30 / 20 / 25 / 25 |
| `wertung_kcal_null_abstand` | Kalorien: 0 % bei diesem Abstand zum Korridor (kcal) | 500 |
| `wertung_guter_tag` | Guter Tag ab … % | 80 |
| `schlaf_bedarf_h` | Schlafbedarf pro Nacht (Std.): Bezugslinie im Schlafdiagramm und Vorbelegung im Check vor dem Training, keine Wertung (ab 1.17) | 7,5 |
| `check_normal_ab` / `check_leicht_ab` / `check_reduziert_ab` | Check vor dem Training: Plan normal / einfache Version / reduzierte Einheit ab Summe (3–15); darunter Spaziergang statt Kraft (ab 1.16) | 11 / 7 / 4 |
| `urlaub_kcal_min` / `urlaub_kcal_max` | ab 1.22, Urlaubsmodus: Kalorien grün von/bis (an allen Urlaubstagen, auch sonntags; Ring-Ziel = grün ab + 100) | 2200 / 2600 |
| `urlaub_kcal_gelb_min` / `urlaub_kcal_gelb_max` | Urlaubsmodus: darunter/darüber rot | 2000 / 2900 |
| `urlaub_eiweiss_min` / `urlaub_eiweiss_gelb_min` | Urlaubsmodus: Eiweiß grün ab / gelb ab (Ring-Ziel bleibt `eiweiss_ziel`) | 130 / 110 |
| `urlaub_schritte_ziel` | Urlaubsmodus: Schritte-Tagesziel (gelb über `schritte_gelb_pct`) | 7000 |
| `urlaub_trainings_ziel` / `urlaub_trainings_bonus` | Urlaubsmodus: Studio-Einheiten im ganzen Urlaub (Ziel / Bonus) | 3 / 4 |
| `urlaub_halten_kg` / `urlaub_halten_cm` | Urlaubsmodus: erlaubte Abweichung von Gewicht (Ø gegen Referenz) und Bauchumfang | 1,0 / 1,0 |
| `bauch_start` / `bauch_ziel` | Bauchumfang Start / Ziel (cm) | 102 / 92 |
| `gewicht_ziel` | ab 1.41: Zielgewicht für die Prognose (kg) | 89 |
| `tempo_gruen_min` / `tempo_gruen_max` | ab 1.41: Gewichtstempo grün von/bis, als Abnahme pro Woche in kg (positive Zahl). Langsamer oder schneller gelb, Zunahme rot | 0,3 / 0,8 |

Ein unbekannter Schlüssel ist ein Fehler (die Meldung listet alle erlaubten Schlüssel).

### `blutwert` – Laborwert

`name` (Pflicht), `wert` (Zahl), `wert_text` (Text, z. B. „<5“), `einheit`, `norm_min`, `norm_max`.
Ein Datensatz je Datum und Name. Liegt `wert` außerhalb von `norm_min`/`norm_max`, markiert die App ihn.

### `rezept` – Rezept (ab App-Version 1.1, **ohne `datum`**)

```
{ "typ": "rezept", "name": "Linsensuppe", "kategorie": "Mittagessen", "bezug": "100g", "kcal": 85, "eiweiss_g": 5.2, "kh_g": 9.1, "fett_g": 2.4, "zutaten": [ { "name": "Rote Linsen", "menge": "300 g" }, { "name": "Kokosmilch", "menge": "400 ml" } ], "notiz": "Topf ca. 2.300 g" }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `name` | Text, Pflicht | Schlüssel des Rezepts (Groß-/Kleinschreibung egal) |
| `kategorie` | Text | `Frühstück`, `Mittagessen`, `Abendessen` oder `Snacks` (anderes ist ein Fehler) |
| `bezug` | Text | `"portion"` (Standard) oder `"100g"` – worauf sich die Nährwerte beziehen |
| `portion` | Text | Beschreibung der Portion, z. B. „1 Schale“, „350 g“ |
| `zutaten` | Liste | je Zutat `name` (Pflicht) und `menge` (Text wie „60 g“, „3 Stück“; eine Zahl wird als Gramm gelesen). Ersetzt die vorhandene Zutatenliste komplett. |
| `kcal`, `eiweiss_g`, `kh_g`, `fett_g`, `ges_fett_g`, `zucker_g`, `ballaststoffe_g`, `salz_g` | Zahl | Nährwerte |
| `topf_g` | Zahl (1–50.000) | ab 1.34: Gewicht des fertigen Topfs in Gramm (ohne leeren Topf); damit rechnet die App „1/6 Topf“ um |
| `portion_g` | Zahl (1–5.000) | ab 1.34: Gewicht einer Portion in Gramm. Fehlt es, liest die App es aus `portion` („1 Dose (400 g)“) |
| `notiz` | Text | |

Gleicher Name: Das vorhandene Rezept wird ergänzt bzw. überschrieben (nur die gelieferten Felder).

### `lebensmittel` – Lebensmittel mit Nährwerten pro 100 g (ab App-Version 1.34, **ohne `datum`**)

```json
{ "typ": "lebensmittel", "name": "Kidneybohnen", "marke": "Beispielmarke", "barcode": "4001234567890", "kcal": 105, "fett_g": 0.6, "ges_fett_g": 0.1, "kh_g": 14, "zucker_g": 0.6, "ballaststoffe_g": 7, "eiweiss_g": 8, "salz_g": 0.5, "portionen": [ { "name": "1 Dose", "gramm": 255 } ] }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `name` | Text, Pflicht | zusammen mit `marke` der Schlüssel (Groß-/Kleinschreibung egal) |
| `marke` | Text | leer oder weggelassen = ohne Marke |
| `barcode` | Text | 8 bis 14 Ziffern; Leerzeichen und Striche werden entfernt. Als Text liefern, sonst gehen führende Nullen verloren |
| `kcal` | Zahl (0–950) | pro 100 g |
| `fett_g`, `ges_fett_g`, `kh_g`, `zucker_g`, `ballaststoffe_g`, `eiweiss_g`, `salz_g` | Zahl (0–100) | pro 100 g. Unbekannte Werte weglassen, nicht 0 |
| `portionen` | Liste | je Portion `name` („1 Stück“, „1 Dose“, „1 Scheibe“) und `gramm` (0,1–10.000), beide Pflicht |

- Gleicher Name und gleiche Marke ergänzen den vorhandenen Eintrag (nur gelieferte Felder; Portionen mit gleichem Namen werden aktualisiert, andere bleiben). Sonst entsteht ein neuer mit der Quelle „Claude“.
- Fehlt einer der 8 Werte, setzt die App selbst `unvollstaendig: true`.
- Hat ein anderes Lebensmittel schon denselben Barcode, zeigt die Vorschau einen Hinweis.

### `mahlzeit` – gegessene Mahlzeit (ab App-Version 1.38)

```json
{ "typ": "mahlzeit", "datum": "2026-12-21", "mahlzeit": "Abendessen", "eintraege": [ { "name": "Linsensuppe", "gramm": 400 }, { "name": "Chili", "menge": "1/6", "einheit": "Topf" }, { "name": "Reis gekocht", "gramm": 200, "kcal": 130, "eiweiss_g": 2.7 } ] }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `mahlzeit` | Text, Pflicht | `Frühstück`, `Mittagessen`, `Abendessen` oder `Snacks` |
| `eintraege` | Liste, Pflicht, mindestens 1 | je Eintrag die Felder darunter |
| … `name` | Text, Pflicht | Name eines Lebensmittels oder Rezepts (Groß-/Kleinschreibung egal; Lebensmittel gehen vor Rezepten) |
| … `marke` | Text | nötig, wenn es den Namen mit mehreren Marken gibt |
| … `gramm` | Zahl (0,1–20.000) | Menge in Gramm |
| … `menge` + `einheit` | Zahl oder Text („1/6“, „1,5“) + Text | statt `gramm`: Portion des Lebensmittels („Stück“), bei Rezepten „Portion“ oder „Topf“ (braucht `topf_g`) |
| … `kcal`, `fett_g`, `ges_fett_g`, `kh_g`, `zucker_g`, `ballaststoffe_g`, `eiweiss_g`, `salz_g` | Zahl | **pro 100 g**; ein unbekannter Name wird damit als neues Lebensmittel angelegt (Quelle „Claude“). Gibt es den Namen schon, gelten die gespeicherten Werte |

- **Unbekannter Name ohne Nährwerte, mehrdeutiger Name oder unpassende Einheit:** Die Vorschau zeigt den Fehler (mit ähnlichen Namen), und nichts aus dem ganzen Block wird gespeichert.
- Lebensmittel und Rezepte aus demselben Block sind nutzbar, die Reihenfolge ist egal.
- Die Einträge kommen zu den vorhandenen dazu. Genau gleiche (gleiches Lebensmittel, gleiche Menge, gleiche Mahlzeit) werden nicht doppelt eingetragen. Ändern und Löschen geht nur in der App.
- Hat der Tag schon Yazio-Werte und zählt durch den Import die App, steht das in der Vorschau.

### `einheit` – Einheit des Trainingsplans (ab App-Version 1.3, **ohne `datum`**)

```
{ "typ": "einheit", "name": "Kraft A", "uebungen": [ { "name": "Liegestütze", "saetze": 3, "wdh": "8-12", "kg": 0, "pause_sek": 60, "notiz": "2 Wdh. Reserve" }, { "name": "Seitstütz", "saetze": 2, "sek": 40, "pause_sek": 30 } ] }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `name` | Text, Pflicht | Name der Einheit, z. B. „Kraft A“. Gibt es sie noch nicht, wird sie angelegt. |
| `uebungen` | Liste, Pflicht, mindestens 1 | **ersetzt die komplette Übungsliste** der Einheit; die Reihenfolge zählt (Minimalversion: nur die ersten Übungen) |
| `uebungen[].name` | Text, Pflicht | |
| `uebungen[].saetze` | ganze Zahl 1–20 | Standard 3 |
| `uebungen[].wdh` | Zahl oder Text | z. B. `10` oder `"8-12"`; aus dem Bereich leitet die App den Steigerungs-Hinweis ab |
| `uebungen[].kg` | Zahl | Startgewicht (Gesamtgewicht), 0 oder weglassen = Körpergewicht |
| `uebungen[].sek` | ganze Zahl | Haltezeit statt Wiederholungen |
| `uebungen[].pause_sek` | ganze Zahl 0–600 | vorgeschriebene Pause nach jedem Satz; fehlt sie, gilt die Standard-Pause der App |
| `uebungen[].notiz` | Text | Hinweis zu Tempo, Technik, Supersatz |
| `uebungen[].band` | Text | ab 1.26: Bandstärke zum Start (z. B. `"schwarz"`). Die Übung bekommt dann im Training je Satz eine Bandauswahl (vorbelegt aus der letzten Einheit). Reihenfolge der Bänder (stärkste Hilfe → `ohne`) steht in den Einstellungen der App (`einstellungen.baender`, Start grün, blau, schwarz, rot, ohne) |
| `uebungen[].schwer` | Objekt | ab 1.4: die **anspruchsvollere Version** derselben Übung, z. B. `{ "name": "Liegestütze Füße erhöht", "wdh": "6-10", "notiz": "Füße auf einem Stuhl" }`. Pflicht ist nur `name`; erlaubt sind außerdem `wdh`, `kg`, `sek`, `saetze`, `pause_sek`, `notiz`. Was fehlt, übernimmt die App von der einfachen Version (die Notiz nicht). Der Nutzer wählt vor und während des Trainings per Knopf. |

Bereits gespeicherte Trainings bleiben unverändert. Die Vorschau zeigt die alte und die neue Übungsliste.

### `plantag` – ein Wochentag des Wochenplans (ab App-Version 1.7, **ohne `datum`**)

```
{ "typ": "plantag", "wochentag": "Sa", "art": "bonus", "einheit": "Kraft C", "text": "Kraft C oder Studio (Bonus)", "wahl": [ { "text": "Alleine", "einheit": "Kraft C" }, { "text": "Im Studio", "einheit": "Studio" } ], "gueltig_ab": "2026-11-21" }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `wochentag` | Pflicht | 1–7 (1 = Montag) oder `Mo`…`So` bzw. `Montag`…`Sonntag` |
| `art` | Text | `kraft` (Pflicht), `bonus` (erledigt grün, ausgefallen grau), `laufband`, `fussball`, `frei` |
| `einheit` | Text | Einheit bei `kraft`/`bonus` |
| `minuten` | ganze Zahl | Vorgabe bei `laufband` |
| `text` | Text | Anzeigetext im Wochenplan, darf ausführlich sein. „Heute“ zeigt nur den Kurznamen; Antippen öffnet den ganzen Text. |
| `kurz` | Text | optional, ab 1.43.2: Kurzname für die Karte auf „Heute“, am besten bis 25 Zeichen (über 40 wird gekürzt). Hat Vorrang. Leerer Text `""` entfernt ihn. |
| `wahl` | Liste | 2–4 Möglichkeiten `{ "text", "einheit" }`: Die App fragt beim Start „Wie trainierst du heute?“ und zeigt je Möglichkeit einen Knopf. Eine leere Liste entfernt die Auswahl. |
| `gueltig_ab` | Datum | Ab diesem Tag gilt die Änderung; frühere Tage werden weiter nach dem bisherigen Wochenplan bewertet. Ohne Angabe gilt sie auch rückwirkend. |

Nur gelieferte Felder ändern sich. Verweist der Eintrag auf eine Einheit, die es im Plan nicht gibt, zeigt die Vorschau eine Warnung; steht die Einheit im selben Block **davor** als `einheit`, ist alles in Ordnung. Bei anderer `art` als `kraft`/`bonus` entfallen `einheit` und `wahl`. Ändert sich die `art` ohne neues `kurz`, entfällt der alte Kurzname. Wer nur `text` ändert, sollte ein vorhandenes `kurz` mitprüfen: Es bleibt sonst stehen.

**Kurzname ohne `kurz`:** der Teil von `text` vor dem ersten Doppelpunkt (der Doppelpunkt einer Uhrzeit wie 18:30 zählt nicht), sonst der Name der Einheit, sonst die ersten Wörter bis 25 Zeichen. Bei mehreren Einheiten zur `wahl` gelten statt des Einheitsnamens die ersten Wörter.

```json
{ "typ": "plantag", "wochentag": "Di", "art": "laufband", "minuten": 30, "kurz": "Lauf-Geh-Einheit", "text": "Lauf-Geh-Einheit: 5 Min. gehen, dann 6 × 1 Min. laufen und 2 Min. gehen. Bei Schmerzen abbrechen." }
```

### `modus` – Modus für einen Zeitraum (ab App-Version 1.22, **ohne `datum`**)

```json
{ "typ": "modus", "art": "urlaub", "von": "2026-12-31", "bis": "2027-01-09", "name": "Reise" }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `art` | Pflicht | `urlaub` (Urlaubsmodus), `minimal` (Minimalversion) oder `normal` |
| `von` | Pflicht, Datum | erster Tag (inklusive) |
| `bis` | Datum | letzter Tag (inklusive). Bei `urlaub` Pflicht; bei `minimal` leer = bis auf Weiteres |
| `name` | Text | optional, z. B. Reiseziel („Urlaubsmodus Italien“) |

- Liegt im Zeitraum schon ein anderer Modus, wird er dort unterbrochen bzw. gekürzt (z. B. eine offene Minimalversion läuft nach dem Urlaub weiter). Die Vorschau zeigt alt → neu.
- `normal` beendet oder entfernt einen Modus im angegebenen Zeitraum, z. B. Urlaub früher beendet: `{ "typ": "modus", "art": "normal", "von": "2027-01-06", "bis": "2027-01-09" }`.
- Fehler (ganzer Block abgelehnt): unbekannte `art`, `bis` vor `von`, `urlaub` ohne `bis`, zwei Modi im selben Block, die sich überschneiden.
- Gleicher Import zweimal: „unverändert“.

**Was der Urlaubsmodus bewirkt:** Ziele aus den Schlüsseln `urlaub_…`; der Wochenplan gilt nicht (keine roten Trainingstage, Tag mit Krafteinheit grün, sonst grau); Zähler „Studio x von y (Bonus z)“ über den ganzen Urlaub; Referenzgewicht = Ø der 7 Tage vor Beginn (wird beim Beginn festgeschrieben); Check-in vereinfacht; für Wochen mit Urlaubstagen und die Woche direkt danach `entscheidungsregeln_anwenden: false`.

### `ereignis` – Zeitraum in den Graphen markieren (ab App-Version 1.39, **ohne `datum`**)

```json
{ "typ": "ereignis", "von": "2026-12-24", "bis": "2026-12-27", "art": "feiertage", "name": "Weihnachten" }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `von`, `bis` | Pflicht, Datum | erster und letzter Tag (inklusive); bei einem Tag beide gleich |
| `art` | Pflicht | `urlaub`, `minimal`, `feiertage`, `krank`, `verletzung` oder `sonstiges` |
| `name` | Pflicht, Text | Beschriftung im Graphen |
| `farbe` | optional | `tuerkis`, `violett`, `orange`, `rosa`, `blau` oder `grau`; ohne Angabe nach Art |

- Ein Ereignis **markiert nur**: Ziele, Wochenplan und Bewertung ändern sich nicht. Dafür gibt es `modus`; Modus-Zeiträume erscheinen automatisch in den Graphen und müssen nicht zusätzlich als Ereignis eingetragen werden.
- Schlüssel ist Art + Beginn + Name (Groß-/Kleinschreibung egal): Ende und Farbe werden dann geändert. Gleicher Import zweimal: „unverändert“.
- Fehler (ganzer Block abgelehnt): fehlendes Pflichtfeld, unbekannte `art` oder `farbe`, `bis` vor `von`.

### `uebung_info` – Ausführung und Muskeln einer Übung (ab App-Version 1.49, **ohne `datum`**)

```json
{ "typ": "uebung_info", "name": "Liegestütze", "aliase": [ "Liegestütze mit Pause" ], "muskeln_haupt": [ "Brust", "Trizeps" ], "muskeln_hilf": [ "vordere Schulter", "gerade Bauchmuskeln" ], "tipps": [ "Körper bildet eine gerade Linie.", "Ellbogen schräg nach hinten führen." ], "fehler": "Die Hüfte hängt durch." }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `name` | Pflicht, Text | Name der Übung wie im Trainingsplan (siehe `uebungen.md`) |
| `aliase` | Liste von Texten | weitere Übungsnamen, für die dieselbe Info gilt |
| `muskeln_haupt`, `muskeln_hilf` | Liste | nur Namen aus der festen Liste unten; jeder Muskel nur einmal |
| `tipps` | Liste von Texten | 2–4 kurze Sätze (mehr als 4 ist ein Fehler) |
| `fehler` | Text | ein typischer Fehler |
| `bilder` | Liste von Pfaden | nur Bilder, die mit der App ausgeliefert werden (z. B. `bilder/uebungen/eigene/name.webp`); Internet-Adressen sind ein Fehler. Die App trägt ihre mitgelieferten Bilder selbst ein (ab 1.51 eigene Illustrationen, ein Bild mit Start und Ende), das Feld wird normalerweise nicht gebraucht. Bilder, die es in der App nicht gibt, fallen beim nächsten Start weg. `[]` entfernt die Bilder dauerhaft |
| `quelle_bild` | Text | „eigene Illustration“, „Free Exercise DB“ oder leer |

**Muskeln:** Brust, vordere Schulter, seitliche Schulter, hintere Schulter, Trizeps, Bizeps, Unterarme, Trapez, Latissimus, oberer Rücken, unterer Rücken, gerade Bauchmuskeln, seitliche Bauchmuskeln, Gesäß, Quadrizeps, hintere Oberschenkel, Adduktoren, Abduktoren, Waden, Hüftbeuger.

- Eine Info gilt in **jeder** Einheit, in der die Übung vorkommt. Zuordnung über den Namen (Groß-/Kleinschreibung, Zusätze nach einem Komma und Hinweis-Klammern wie „(je Seite)“ egal), sonst über `aliase`. Ähnliche Namen werden nicht geraten.
- Gleicher Name: genannte Felder **ersetzen** die alten (Listen als Ganzes), nicht genannte und `null` bleiben. `[]` bzw. `""` löscht das Feld. Gleicher Import zweimal: „unverändert“.
- Ein Alias gehört immer nur zu einer Info; wird er neu vergeben, verschwindet er bei der alten (Hinweis in der Vorschau). Hat eine Übung eine eigene Info, geht diese vor.
- Fehler (ganzer Block abgelehnt): fehlender `name`, unbekannter Muskel, Muskel in beiden Listen, mehr als 4 Tipps, Bild außerhalb der App.

## Nicht per Import änderbar

Die Liste der Urlaubs-Einheiten (`einstellungen.urlaubEinheiten`) und die Kraftvorgaben der Minimalversion werden in der App eingestellt (Mehr → Modus).

## Regeln für Erweiterungen (Kompatibilität)

- Die Kopfzeile `FITNESS-IMPORT v1` bleibt gültig, solange nur **neue optionale Felder oder neue Typen** dazukommen.
- Bestehende Felder dürfen ihre Bedeutung, Einheit und ihren Namen nicht ändern.
- Eine Änderung, die alte Blöcke anders auslegen würde, braucht eine neue Kopfzeile (`v2`); `v1` muss weiter gelesen werden.
- Jedes neue Feld: in `FELDER` und `FELD_NAMEN` (`js/core/import.js`) eintragen, hier dokumentieren, Test ergänzen.

## Übertragung über Dropbox (ab App-Version 1.2)

Ist die App mit Dropbox verbunden (Mehr → Abgleich mit Dropbox), muss nichts mehr kopiert werden:

- Claude legt denselben Block als **neue Textdatei** im App-Ordner unter `eingang/` ab, z. B. `eingang/import-2026-11-15-1930.md`. Der Dateiinhalt ist genau ein Block wie oben.
- Die App holt die Datei beim nächsten Abgleich ab, zeigt die Vorschau und verschiebt sie nach „Übernehmen“ oder „Verwerfen“ nach `erledigt/` (ab 1.61 nach „Übernehmen“ erst mit der nächsten Sicherung).
- Die Anleitung für Claude liegt im selben Ordner als `LIESMICH-fuer-Claude.md` (erzeugt von `liesmichDatei()` in `js/core/claude-dateien.js`; ein Test prüft, dass sie alle Typen, Felder und Zielschlüssel nennt).

## Auto-Import aus dem Kurzbefehl (ab App-Version 1.6)

Ein iOS-Kurzbefehl („Fitness-Import“) schreibt bei jedem Schließen von Yazio die Tageswerte aus Apple Health nach `eingang/`.

- **Dateiname:** `import-auto-JJJJ-MM-TT.txt`. Weil die Dropbox auf dem iPhone nicht sauber überschreibt, entstehen auch Varianten wie `import-auto-2026-11-16-2.txt`, `import-auto-2026-11-16 (… conflicted copy).txt` oder `… (1).txt`.
- **Erkennung:** jede Datei in `eingang/`, deren Name mit `import-auto-` beginnt und auf `.txt` oder `.md` endet (Groß-/Kleinschreibung egal).
- **Inhalt:** genau ein Eintrag vom Typ `tag` im Format `FITNESS-IMPORT v1`. Nur dann gilt die Datei als gültiger Auto-Import.

```
FITNESS-IMPORT v1
{ "eintraege": [ { "typ": "tag", "datum": "2026-11-16", "kcal": 2180, "eiweiss_g": 165, "schritte": 8200, "gewicht_kg": null } ] }
```

Regeln beim Abgleich (Umsetzung: `js/core/eingang.js`, Tests: `tests/eingang.test.mjs`):

1. **Gruppiert wird nach dem Feld `datum` im Inhalt**, nicht nach dem Dateinamen.
2. **Pro Datum bleibt nur die neueste Datei** (maßgeblich: Änderungszeit `server_modified` der Dropbox, bei Gleichstand der Name). Nur sie erscheint in der Vorschau.
3. **Ältere Auto-Dateien desselben Datums** wandern ohne Rückfrage nach `erledigt/`. Unter „Abgleich mit Dropbox“ steht ein Hinweis, z. B. „2 ältere Auto-Importe für 16.11. übersprungen“.
4. **Ungültige Auto-Dateien** (nicht lesbar, kein oder mehr als ein Eintrag, anderer Typ) zählen nicht als „neueste“. Nicht lesbare werden als abgelehnt angezeigt; nichts wird gespeichert.
5. **Alle anderen Dateien** in `eingang/` (z. B. von Claude) bleiben unverändert und werden einzeln mit Vorschau behandelt.
6. **`null` bedeutet weiterhin „nicht ändern“.** `"gewicht_kg": null` löscht ein von Hand eingetragenes Gewicht nicht.
7. **Leere Werte (ab 1.38.1)** machen die Datei nicht ungültig. Hat eine ältere Auto-Datei desselben Datums im Eingang für ein leeres Feld einen Wert, gilt dieser (mit Hinweis in der Vorschau). Diese ältere Datei wandert erst zusammen mit der neuesten nach `erledigt/`.
8. **Von Hand gesetzte Werte bleiben (ab 1.38.2).** Ein Tagesfeld, das der Nutzer in der App eingetragen oder geändert hat, überschreibt eine `import-auto-`-Datei nicht, mit und ohne Vorschau. Die übrigen Felder werden übernommen. Leert der Nutzer das Feld in der App, darf der nächste Auto-Import es wieder füllen. Dateien mit anderem Namen und eingefügte Blöcke dürfen nach der Vorschau weiterhin überschreiben.

**Einstellung „Auto-Importe ohne Vorschau übernehmen“** (Standard: aus, unter Mehr → Abgleich mit Dropbox): Ist sie an, wird die neueste gültige Auto-Datei je Datum direkt übernommen und nach `erledigt/` verschoben. Unter „Abgleich mit Dropbox“ steht, was übernommen wurde (Datum, alter → neuer Wert). Das gilt **nur** für Tageswerte aus `import-auto-`-Dateien; für alle anderen Importe bleibt die Vorschau mit „Übernehmen“ Pflicht.

**Verschieben nach `erledigt/`:** Liegt dort schon eine Datei gleichen Namens, wird nichts überschrieben. Die neue Datei bekommt einen Zeitstempel (Berliner Zeit) im Namen, z. B. `import-auto-2026-11-16__2026-11-16T2046.txt`. Das gilt für jedes Verschieben, auch nach „Übernehmen“ und „Verwerfen“. Seit 1.61 wird erst verschoben, wenn die Sicherung mit den übernommenen Werten in der Dropbox liegt. Ist der Abgleich angehalten (die App wartet auf eine Entscheidung, welcher Stand gilt), bleibt der Eingang unangetastet.

## Gegenrichtung

- **„Heute“ (ganz unten) → „An Claude schicken“ (ab 1.47):** kurzer lesbarer Text, beginnt mit `TAGESSTAND`: Uhrzeit, Modus, Gewicht, Bauchumfang (wenn heute gemessen), Schlaf, Schritte, alle 8 Nährwerte mit Ziel, Mahlzeiten mit Menge, Training mit allen Sätzen. Kein JSON, nicht importierbar.
- **Wochen-Check-in → „An Claude schicken“ (ab 1.47) oder „Für Claude kopieren“:** Text mit allen Wochenwerten plus eine Zeile `JSON:` mit kompaktem JSON der Woche.
- **Dropbox:** `stand.md` (Kopfzeile „Modus heute“, heute, laufende Woche, letzte 8 Wochen als JSON, alle Wochen als Übersicht; ab 1.39 im JSON `ereignisse` (Liste mit `von`, `bis`, `art`, `name`, `farbe`, ohne Modus-Zeiträume); ab 1.41 `tempo_gewicht_kg_woche`, `tempo_bauch_cm_woche`, `prognose_bauch_von`, `prognose_bauch_bis`, `prognose_gewicht_von`, `prognose_gewicht_bis` (`null` = keine verlässliche Prognose); ab 1.42 `kraft_index` (Liste je Woche: `woche_ab`, `index`, `krafteinheiten`, `familien`, bei Bedarf `wenig_daten`, `laeuft`); ab 1.43 `monatswerte` (Liste je Monat: `monat`, Durchschnitte, `bauch_cm`, `training_erledigt`/`training_geplant`, `kraft_index`, `phasen_tage`, bei Bedarf `laeuft`); ab 1.22 im JSON `modus_heute`, `modus_zeitraeume`, `urlaub_referenz_gewicht_kg`, im Urlaub `urlaub_fortschritt` mit Tag x von y und Studio-Zähler, an Urlaubswochen `urlaub_tage`/`nach_urlaub`/`entscheidungsregeln_anwenden: false`), je Tag `ernaehrung_quelle` (`"app"` seit 1.35, `"import"` seit 1.37), `ernaehrungsquelle_heute` (`auto`/`import`/`app`) und `mindestens` (Felder mit unvollständigen Angaben, die Summe ist eine Untergrenze), ab 1.38 an Tagen mit Einträgen `mahlzeiten` (je Mahlzeit `name`, `marke`, `gramm`, bei Portionen `menge`, `kcal`, `eiweiss_g`), `app_tagessumme` (die 8 Werte aus den Einträgen) und, wenn die App zählt, `yazio_tageswerte`; dazu der Abschnitt „Essen heute“, `rezepte.md`, `lebensmittel.md` (ab 1.34), `sicherung/fitness-sicherung.json`.
- **Dropbox, `uebungen.md` (ab 1.49):** alle Übungen aus allen Einheiten mit den Spalten Bilder, Muskeln, Tipps, typischer Fehler („ja“/„fehlt“), Übungen nur aus gespeicherten Trainings und alle vorhandenen Infos.
- **Mehr → Export:** Block `FITNESS-EXPORT v1` mit Zielen, Plan, Wochenwertungen, Tagen, Trainings, Messungen und Blutwerten. Die Feldnamen der Tage entsprechen dem Import.
