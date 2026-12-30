# Fitness-App

Persönliche App für Training, Ernährungsziele und Gesundheitswerte. Sie läuft auf dem iPhone wie eine normale App, funktioniert ohne Internet und speichert alle Daten **nur auf deinem Gerät**.

In diesem Ordner liegt nur das Programm. Deine persönlichen Daten (`health-data.json`, Sicherungen) werden nie mit hochgeladen.

---

## 1. App am Computer ausprobieren

Voraussetzung: Node.js ist installiert.

1. Öffne den Ordner `FitnessApp` im Explorer.
2. Klicke oben in die Adresszeile, tippe `powershell` und drücke Enter.
3. Tippe:

   ```
   node tools/server.mjs
   ```

4. Öffne im Browser `http://localhost:5173`.
5. Zum Beenden im PowerShell-Fenster `Strg + C` drücken.

Tipp: Unter **Mehr → Sicherung und Wiederherstellen → Testdaten anzeigen** siehst du drei Wochen erfundene Werte.

Automatische Tests laufen mit `node --test "tests/*.test.mjs"`.

Hinweis: `npm start` und `npm test` tun dasselbe, werden in der Windows PowerShell aber oft mit der Meldung „Ausführung von Skripts ist deaktiviert“ blockiert. Die Befehle mit `node` funktionieren immer.

---

## 2. Auf GitHub Pages veröffentlichen (einmalig)

GitHub Pages stellt die Dateien kostenlos ins Internet, damit dein iPhone sie laden kann. Das Projekt ist öffentlich sichtbar, enthält aber keine persönlichen Daten.

1. Lege auf [github.com](https://github.com) ein kostenloses Konto an (falls noch nicht vorhanden).
2. Klicke oben rechts auf **+** → **New repository**.
   - Repository name: `fitness-app`
   - **Public** auswählen
   - Sonst nichts ankreuzen → **Create repository**
3. Öffne PowerShell im Ordner `FitnessApp` (siehe oben) und gib nacheinander ein. Ersetze `DEINNAME` durch deinen GitHub-Benutzernamen:

   ```
   git remote add origin https://github.com/DEINNAME/fitness-app.git
   ```

   ```
   git push -u origin main
   ```

   Beim ersten Mal öffnet sich ein Fenster zur Anmeldung bei GitHub. Melde dich dort an.
4. Auf der GitHub-Seite deines Repositorys: **Settings** → links **Pages** → bei **Branch** `main` und `/ (root)` wählen → **Save**.
5. Nach ein bis zwei Minuten ist die App erreichbar unter:

   ```
   https://DEINNAME.github.io/fitness-app/
   ```

---

## 3. Auf dem iPhone zum Homescreen hinzufügen

1. Öffne die Adresse oben in **Safari** (nicht Chrome, nicht im privaten Modus).
2. Tippe unten auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben).
3. Wähle **Zum Home-Bildschirm** → **Hinzufügen**.
4. Starte die App ab jetzt immer über das Symbol auf dem Homescreen.

Wichtig: Die App auf dem Homescreen hat ihren **eigenen** Datenspeicher. Importiere deine Daten deshalb erst dort (nicht vorher in Safari).

Beim ersten Öffnen lädt die App alle Dateien. Danach läuft sie auch im Flugmodus.

---

## 4. Deine Daten übernehmen (`health-data.json`)

1. Bringe die Datei `health-data.json` aufs iPhone, z. B. in iCloud Drive legen oder dir selbst per AirDrop/Mail schicken und „In Dateien sichern“.
2. Öffne die App. Beim ersten Start erscheint **Willkommen** → **health-data.json auswählen**.
3. Wähle die Datei aus. Die App zeigt, was übernommen wurde (Tage, Trainings, Messwerte, Blutwerte, Plan, Ziele).

Später findest du den Import unter **Mehr → Sicherung und Wiederherstellen → health-data.json importieren**. Er ersetzt alle vorhandenen Daten.

Die Eiweißwerte bis 13.11.2026 sind als „Werte ungenau“ markiert.

---

## 5. Täglicher Ablauf

- **Heute:** Gewicht, Schritte, Schlaf, Stress, Kreatin eintragen. Jede Eingabe wird sofort gespeichert.
- **Essen:** **„+ Essen“** antippen, dann eine Vorlage oder ein zuletzt verwendetes Lebensmittel. Neue Vorlage: Mahlzeit eintragen und unter **Essen** auf **Als Vorlage** tippen. Einen Eintrag antippen, um ihn zu ändern, zu kopieren oder zu löschen.
- **Barcode scannen:** Beim Eintragen auf das Strichcode-Symbol neben der Suche tippen, Kamera erlauben, Strichcode in den Rahmen halten. Werte mit der Packung vergleichen, **Speichern**, Menge wählen. Startet die Kamera nicht: die Nummer unter dem Strichcode im selben Fenster eintippen. Produktdaten: Open Food Facts (ODbL).
- **Online suchen:** Beim Eintragen den Namen ins Suchfeld tippen. Steht das Produkt nicht in deiner Liste, auf **Online suchen** tippen, Treffer auswählen, Werte mit der Packung vergleichen, **Speichern**, Menge wählen. Danach findest du es auch ohne Internet.
- **Yazio und App vergleichen:** **Mehr → Yazio und App**. Dort stellst du auch die Ernährungsquelle um (Automatisch, Yazio-Import, App).
- **Essen über Claude:** Sag Claude, was du gegessen hast („Abendessen: 583 g Chili, 50 g Skyr“). Claude legt den Import ab oder schreibt dir einen Block, die App zeigt die Vorschau, du tippst **Übernehmen**. Was du selbst in der App einträgst, liest Claude aus `stand.md`; Screenshots sind dafür nicht mehr nötig.
- **Yazio-Werte (Testphase):** Schicke Claude abends den Yazio-Screenshot. Claude antwortet mit einem Block, der mit `FITNESS-IMPORT v1` beginnt. Kopiere ihn, öffne **Mehr → Import**, füge ihn ein, tippe **Prüfen** und dann **Übernehmen**.
- **Training:** Einheit öffnen. Du siehst zuerst die Übersicht aller Übungen, die Zeit läuft noch nicht. Bei Übungen mit zwei Versionen wählst du per Knopf die einfache oder die anspruchsvolle. Mit **Training starten** beginnt die Zeit. Dann jeden Satz mit ✓ bestätigen. Oben kannst du die Einheit **anhalten** und **beenden**. Nach jedem ✓ läuft die Pause, die für diese Übung im Plan festgelegt ist (änderbar unter Mehr → Trainingsplan und Einheiten, Feld „Pause“). Unter „Steigerung je Übung“ siehst du Gewicht und Wiederholungen im Vergleich zur letzten Einheit.
- **Lebensmittel:** **Essen → Lebensmittel**. Suchen, anlegen und Mengen berechnen (Gramm, Stück, Brüche wie 1/6).
- **Rezepte:** **Essen → Rezepte**, sortiert nach Frühstück, Mittagessen, Abendessen und Snacks, mit Mengen und Nährwerten. Neue Rezepte kannst du selbst anlegen oder von Claude als Import-Block bekommen.
- **Sonntags:** **Fortschritt → Check-in** → **An Claude schicken**: Claude im Teilen-Menü wählen. Ist Claude dort nicht dabei, Menü schließen und den kopierten Text im Chat einfügen.
- **Hell oder dunkel:** **Mehr → Darstellung**: Dunkel, Hell oder Wie iPhone.
- **Tagesstand an Claude:** **Heute** → ganz unten **An Claude schicken**.

Das Format für Claude steht in `IMPORT-FORMAT.md`.

---

## 5a. Claude direkt anbinden (Dropbox)

Damit Claude deine Daten selbst lesen und neue Einträge ablegen kann, verbindest du die App einmalig mit deiner Dropbox. Deine Daten liegen dann zusätzlich in einem eigenen Ordner deiner Dropbox.

**Einmalig am Computer:**

1. Öffne `https://www.dropbox.com/developers/apps` und melde dich an.
2. **Create app** → **Scoped access** → **App folder** → Namen vergeben (z. B. `FitnessApp-DeinName`) → **Create app**.
3. Reiter **Permissions**: `files.metadata.read`, `files.content.read` und `files.content.write` ankreuzen → unten **Submit**.
4. Reiter **Settings**: den **App key** kopieren.

**In der App auf dem iPhone:**

5. **Mehr → Abgleich mit Dropbox** → App key eintragen → **Weiter**.
6. **Bei Dropbox anmelden** antippen, Zugriff erlauben, den angezeigten Code kopieren.
7. Zurück in die App, Code einfügen → **Verbinden**.

**In Claude:**

8. Den Dropbox-Connector aktivieren (Einstellungen → Connectors).
9. Den Satz aus der App („Satz kopieren“) einmal im Chat einfügen oder dauerhaft in die Projekt-Anweisungen schreiben.

Danach gilt:

- Claude liest deinen Stand aus der Datei `stand.md`. Sie ist so aktuell wie das letzte Öffnen der App.
- Claude legt neue Einträge im Ordner `eingang` ab. Beim nächsten Öffnen zeigt die App auf „Heute“ einen Hinweis. Du siehst die Vorschau und tippst **Übernehmen**.
- Die Sicherung landet bei jedem Abgleich automatisch in der Dropbox. Dazu bleiben dort ältere Sicherungen: der Stand der letzten 14 Tage mit Abgleich und die letzten 14 ersetzten Stände (**Mehr → Abgleich mit Dropbox → Ältere Sicherungen**).
- Die App überschreibt nichts ungefragt. Sie hält den Abgleich an und fragt, wenn ein neu verbundenes Gerät schon eine Sicherung vorfindet, wenn ein anderes Gerät zuletzt hochgeladen hat oder wenn auf diesem Gerät viele Daten fehlen (zum Beispiel nach „Alle Daten löschen“).
- Zwei Geräte: Am besten nur auf einem eintragen, die Stände werden nicht zusammengeführt. Alle Geräte brauchen Version 1.61 oder neuer; ältere überschreiben weiterhin ungefragt.

Trennen kannst du die Verbindung jederzeit unter **Mehr → Abgleich mit Dropbox**.

---

## 6. Daten sichern und wiederherstellen

Die Daten liegen nur auf dem iPhone. Geht das Gerät verloren oder löscht iOS den Speicher, sind sie ohne Sicherung weg.

**Sichern (am besten wöchentlich):**

1. **Mehr → Sicherung und Wiederherstellen → Sicherung erstellen**.
2. Im Teilen-Menü **In Dateien sichern** wählen und einen Ordner in iCloud Drive aussuchen.
3. Die Datei heißt `fitness-sicherung-JJJJ-MM-TT.json`.

Ist die letzte Sicherung älter als 7 Tage, erinnert dich die App auf „Heute“.

**Wiederherstellen:**

1. **Mehr → Sicherung und Wiederherstellen → Wiederherstellen …**
2. Sicherungsdatei auswählen und die Rückfrage bestätigen. Alle aktuellen Daten werden durch die Sicherung ersetzt.

**App neu zum Homescreen hinzufügen (einmalig ab Version 1.48.1, gegen den unscharfen oberen Rand):**

Die Reihenfolge ist wichtig. Das alte Symbol bleibt, bis in der neuen App alles da ist.

1. Alte App: **Mehr → Sicherung und Wiederherstellen → Sicherung erstellen**, in „Dateien“ ablegen. Wenn die Dropbox verbunden ist, vorher einmal abgleichen (die Fotos sind nicht in der Sicherungsdatei, sie kommen aus der Dropbox).
2. In Safari die Adresse der App öffnen → Teilen → **Zum Home-Bildschirm**. Es gibt jetzt zwei Symbole.
3. Neue App: die Dropbox verbinden und **Wiederherstellen** antippen. Ohne Dropbox: **Mehr → Sicherung und Wiederherstellen → Wiederherstellen …** und die Datei wählen.
4. Die alte App danach nicht mehr benutzen, sonst fragen beide abwechselnd nach.
5. Daten und Fotos vergleichen (pro Abgleich kommen höchstens 20 Fotos). Erst wenn alles da ist, das alte Symbol löschen. Damit sind die Daten der alten App weg.

Sicherungsdateien gehören nicht in diesen Projektordner. Falls doch eine hier landet, verhindert eine Sperre, dass sie hochgeladen wird.

---

## 7. Updates einspielen

Wenn Claude Code die App geändert hat:

1. PowerShell im Ordner `FitnessApp` öffnen und eingeben:

   ```
   git push
   ```

2. Ein bis zwei Minuten warten.
3. Auf dem iPhone die App **ganz schließen** (nach oben wegwischen) und neu öffnen. Sie lädt das Update im Hintergrund und startet einmal neu. Falls noch die alte Version erscheint: noch einmal schließen und öffnen.
4. Unter **Mehr** steht unten die Versionsnummer.

Deine Daten bleiben bei Updates erhalten. Erstelle vor größeren Updates trotzdem eine Sicherung.

---

## 8. Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| App zeigt nach Update die alte Version | App zweimal ganz schließen und öffnen. iPhone muss online sein. |
| „Daten konnten nicht geladen werden“ | Privates Surfen in Safari ausschalten. |
| Daten nach „Zum Home-Bildschirm“ leer | Normal: Homescreen-App hat eigenen Speicher. Dort importieren oder Sicherung wiederherstellen. |
| Kein Ton beim Pausentimer | iPhone-Stummschalter prüfen. Ton gibt es nur, solange die App geöffnet ist. Vibration erlaubt iOS in Web-Apps nicht. |
| `git push` verlangt Anmeldung | Im erscheinenden Fenster bei GitHub anmelden. |

---

## Für die Weiterentwicklung

Aufbau, Datenmodell und Regeln stehen in `CLAUDE.md`. In einer neuen Claude-Code-Sitzung reicht: „Lies CLAUDE.md und setze dann Folgendes um: …“
