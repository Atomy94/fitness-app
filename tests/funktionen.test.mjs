// Abschluss des Umbaus: Jede Funktion aus der Liste vor Punkt 1 ist noch da (Text des Knopfs oder Felds im passenden Bildschirm).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const FUNKTIONEN = {
  heute: ['Laufband heute Abend: Pflicht', 'Handy um 22:00 weg', 'Bauchumfang messen und Fotos machen', 'Fortschrittsfotos fällig', 'Minimalversion aktiv', 'Willkommen zurück', 'Ziel: halten', 'Für heute noch', 'Tageswertung', 'Letzte Sicherung', 'Wie trainierst du heute?', 'schlafKarte', 'tagFormular', 'Claude hat', 'schickenKnopf'],
  tag: ['naehrFelder', 'Kreatin', 'Stress', 'Notiz', 'Schlaf (Korrektur)', 'Fußball ersetzt Schritte'],
  training: ['Training starten', 'Check vor dem Training', 'Anhalten', 'Beenden', 'Pause neu', '+15 s', 'Pause aus', '+ Satz', '− Satz', 'Eigene Übung hinzufügen', 'Verkürzt trainiert', 'Strecke nur geschätzt', 'Mehr Angaben', 'Steigerung je Übung', 'Satz- und Pausenzeiten', 'Neuer Rekord', 'Puls beim Fußball', 'Halte-Timer'],
  bearbeiten: ['Änderungen speichern', '+ Satz', 'Notiz zur Übung', 'löschen'],
  fortschritt: ['Bauchumfang (Hauptkennzahl)', 'Körperanalyse', 'Krafttests', 'Messung eintragen', 'Alle Messungen'],
  checkin: ['Werte der Woche (Mo–So)', 'Verdauung / Sättigung', 'schickenKnopf', 'Für Claude kopieren'],
  monate: ['Monatsvergleich', 'Für Claude kopieren', 'läuft'],
  kraftindex: ['Kraft-Index', 'Übungsfamilien', 'Bandfaktoren', 'Noch nicht zugeordnet'],
  tempo: ['Tempo und Prognose', 'Noch keine verlässliche Prognose', 'Zielpfad'],
  trends: ['Alles auf einer Zeitachse', 'Tag öffnen', 'Zeitraum'],
  kalender: ['Diese Woche', 'Verlauf der Wochenwertungen'],
  schlaf: ['Diese Woche', 'Ruhepuls', 'HRV', 'Stress', 'Geschlafen', 'Wert vom Band verwenden'],
  fotos: ['Überblenden', 'Datum ändern', 'Foto löschen', 'Erinnern nach'],
  mehr: ['Produktdaten: Open Food Facts, Lizenz ODbL', 'Blutwert eintragen', 'Supplement hinzufügen', 'Zeitraum eintragen', 'Heute beenden', 'Sicherung erstellen', 'Wiederherstellen', 'health-data.json importieren', 'Export: 4 Wochen', 'Export: alles', 'Testdaten anzeigen', 'Alle Daten löschen', 'Snack', 'Bänder'],
  ereignisse: ['Ereignis anlegen', 'Ereignis löschen', 'Automatisch aus dem Modus'],
  rezepte: ['Rezept bearbeiten', 'Rezept löschen'],
  vergleich: ['Ernährungsquelle', 'Vergleichen ab', 'Durchschnittliche Abweichung', 'Klappt es im Alltag?'],
  scannen: ['Barcode scannen', 'Taschenlampe an', 'Nummer eintippen', 'Gemerkte Barcodes', 'Kamera erneut versuchen'],
  lebensmittel: ['Neues Lebensmittel', 'Lebensmittel löschen', 'Menge berechnen', '+ Portion', 'Suchen (Produkt, Marke, Barcode)'],
  cloud: ['Verbinden', 'Verbindung trennen', 'Eingang von Claude', 'Satz kopieren', 'autoImportOhneVorschau', 'Ältere Sicherungen anzeigen', 'Stand aus der Dropbox holen', 'Stand dieses Geräts behalten'],
  essen: ['Heute gesamt', 'Tageswerte eintragen', 'Gestern wiederholen', 'Als Vorlage', 'Auf anderen Tag kopieren', 'Zuletzt verwendet', 'Favoriten', 'Eintrag löschen'],
};

test('Alle Funktionen aus der Zeit vor dem Umbau sind noch vorhanden', () => {
  const fehlt = Object.entries(FUNKTIONEN).flatMap(([datei, texte]) => {
    const quelle = readFileSync(`js/ui/${datei}.js`, 'utf8');
    return texte.filter((t) => !quelle.includes(t)).map((t) => `${datei}: ${t}`);
  });
  assert.deepEqual(fehlt, []);
});

test('Startbilder: jede verlinkte Datei gibt es in der angegebenen Größe', () => {
  const html = readFileSync('index.html', 'utf8');
  const links = [...html.matchAll(/startup-image" href="\.\/(icons\/start\/(\d+)x(\d+)\.png)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\)/g)];
  assert.equal(links.length, 11);
  for (const [, datei, b, h, pb, ph, d] of links) {
    assert.ok(existsSync(datei), datei);
    const bild = readFileSync(datei);
    assert.deepEqual([bild.readUInt32BE(16), bild.readUInt32BE(20)], [Number(b), Number(h)]);
    assert.deepEqual([pb * d, ph * d], [Number(b), Number(h)]);
  }
});
