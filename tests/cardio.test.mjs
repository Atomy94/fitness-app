import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kmText, pulsText, cardioStatistik, pulsVerlauf } from '../js/core/cardio.js';
import { leseImport, verarbeite } from '../js/core/import.js';
import { tagBewertung } from '../js/core/bewertung.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { stand, cardio, SO, MO, SPAETER } from './hilfe.mjs';

// Erfundene Werte.
const bl = (z) => `FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: z })}`;

test('Anzeige: "ca." nur bei geschätzter Strecke, Puls-Text', () => {
  assert.equal(kmText({ km: 2.85 }), '2,85 km');
  assert.equal(kmText({ km: 5.5, km_geschaetzt: true }), 'ca. 5,5 km');
  assert.equal(kmText({}), '');
  assert.equal(kmText({ km: 0 }), '');
  assert.equal(pulsText({ puls_schnitt: 142, puls_max: 175 }), 'Puls Ø 142 · max 175');
  assert.equal(pulsText({ puls_max: 175 }), 'Puls max 175');
  assert.equal(pulsText({}), '');
});

test('Statistik: geschätzte Strecken nicht in Summe und Bestwert, sondern getrennt', () => {
  const st = stand();
  st.trainings.push(
    cardio('2026-11-10', 'Laufband', 26, { km: 2.8 }),
    cardio('2026-11-13', 'Laufband', 30, { km: 3.1 }),
    cardio('2026-11-14', 'Laufband', 40, { km: 4.5, km_geschaetzt: true, puls_schnitt: 130 }),
    cardio('2026-11-15', 'Spaziergang', 50, { km: 9 }),
  );
  const s = cardioStatistik(st, 'laufband');
  assert.equal(s.anzahl, 3);
  assert.equal(s.minuten, 96);
  assert.equal(s.km, 5.9);
  assert.equal(s.kmGeschaetzt, 4.5);
  assert.equal(s.anzahlGeschaetzt, 1);
  assert.equal(s.laengste.km, 3.1);
  assert.equal(s.pulsSchnitt, 130);
  assert.equal(s.kcalAktiv, null);
});

test('Puls-Verlauf beim Fußball, nach Datum, nur Einträge mit Puls', () => {
  const st = stand();
  st.trainings.push(
    cardio('2026-11-22', 'Hallenfußball', 60, { puls_schnitt: 145, puls_max: 180 }),
    cardio(SO, 'Hallenfußball', 60, { puls_schnitt: 150 }),
    cardio('2026-11-29', 'Hallenfußball', 60),
    cardio('2026-11-20', 'Laufband', 30, { puls_schnitt: 120 }),
  );
  assert.deepEqual(pulsVerlauf(st), [{ datum: SO, schnitt: 150, max: null }, { datum: '2026-11-22', schnitt: 145, max: 180 }]);
});

test('Import: neue Cardio-Felder gültig, Fußball ohne Strecke, ungültige Quelle und Puls abgelehnt', () => {
  const st = stand();
  const r = leseImport(bl([
    { typ: 'cardio', datum: SO, art: 'Hallenfußball', dauer_min: 60, km_geschaetzt: true, km: 5.5, quelle: 'Uhr', puls_schnitt: 148, puls_max: 182, kcal_aktiv: 620 },
    { typ: 'cardio', datum: MO, art: 'Hallenfußball', dauer_min: 55 },
  ]));
  assert.equal(r.ok, true, r.fehler.join('\n'));
  const v = verarbeite(st, r.eintraege);
  const c = v.state.trainings.find((t) => t.datum === SO);
  assert.deepEqual([c.km, c.km_geschaetzt, c.quelle, c.puls_schnitt, c.puls_max, c.kcal_aktiv], [5.5, true, 'Uhr', 148, 182, 620]);
  assert.equal(v.state.trainings.find((t) => t.datum === MO).km, undefined);
  // Wertung unverändert: Fußball ersetzt Schritte, aktive kcal zählen nicht zur Ernährung
  v.state.tage[SO] = { datum: SO, kcal: 2500, eiweiss_g: 160 };
  assert.equal(tagBewertung(v.state, SO, SPAETER).schritte, 'gruen');
  // Export enthält die Felder
  const ex = exportDaten(v.state, '2026-11-16', 30).trainings.find((t) => t.datum === SO);
  assert.equal(ex.puls_schnitt, 148);
  for (const [e, muster] of [
    [{ quelle: 'Handy' }, /Laufband/],
    [{ puls_schnitt: 300 }, /außerhalb/],
    [{ puls_max: 150.5 }, /ganze Zahl/],
    [{ km_geschaetzt: 'ja' }, /true oder false/],
  ]) {
    const x = leseImport(bl([{ typ: 'cardio', datum: SO, art: 'Laufband', ...e }]));
    assert.equal(x.ok, false);
    assert.match(x.fehler.join(' '), muster);
  }
});
