import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAENDER_START, bandReihe, bandStufe, naechstesBand, bandSteigerung, bandVorbelegung, bandVerlauf } from '../js/core/band.js';
import { uebungenZumSpeichern } from '../js/core/satzzeit.js';
import { uebungsVerlaeufe } from '../js/core/kraft.js';
import { leseImport, verarbeite } from '../js/core/import.js';
import { ergaenze } from '../js/core/state.js';
import { stand, kraft } from './hilfe.mjs';

// Erfundene Werte.
const reihe = BAENDER_START;
const plan = { name: 'Klimmzüge mit Band', wdh: '6-10', band: 'schwarz' };

test('Reihenfolge: Start, aus den Einstellungen, nächstes Band', () => {
  assert.deepEqual(reihe, ['grün', 'blau', 'schwarz', 'rot', 'ohne']);
  assert.deepEqual(bandReihe({}), reihe);
  assert.deepEqual(bandReihe({ baender: ['dick', 'dünn', 'ohne'] }), ['dick', 'dünn', 'ohne']);
  assert.equal(bandStufe(reihe, 'Schwarz'), 2);
  assert.equal(naechstesBand(reihe, 'schwarz'), 'rot');
  assert.equal(naechstesBand(reihe, 'ohne'), null);
  assert.equal(naechstesBand(reihe, 'lila'), null);
});

test('Steigerung: alle Sätze oben → nächstes, schwächeres Band; "ohne" ist das Ziel', () => {
  const oben = [{ wdh: 10, band: 'schwarz' }, { wdh: 10, band: 'schwarz' }, { wdh: 10, band: 'schwarz' }];
  assert.deepEqual(bandSteigerung(plan, oben, reihe), { text: 'Alle Sätze oben → heute das nächste Band: rot.', band: 'rot' });
  assert.equal(bandSteigerung(plan, [{ wdh: 10, band: 'schwarz' }, { wdh: 8, band: 'schwarz' }], reihe), null);
  assert.equal(bandSteigerung(plan, [{ wdh: 10, band: 'schwarz' }, { wdh: 10, band: 'rot' }], reihe), null); // gemischt
  assert.match(bandSteigerung(plan, [{ wdh: 10, band: 'rot' }], reihe).text, /ohne Band versuchen/);
  assert.equal(bandSteigerung(plan, [{ wdh: 10, band: 'rot' }], reihe).band, 'ohne');
  assert.match(bandSteigerung(plan, [{ wdh: 10, band: 'ohne' }], reihe).text, /Ziel erreicht/);
});

test('Vorbelegung aus der letzten Einheit, sonst aus dem Plan', () => {
  assert.equal(bandVorbelegung(plan, [], 0), 'schwarz');
  assert.equal(bandVorbelegung(plan, [{ band: 'rot' }, { band: 'schwarz' }], 0), 'rot');
  assert.equal(bandVorbelegung(plan, [{ band: 'rot' }, { band: 'schwarz' }], 2), 'schwarz');
});

test('Band wird mit dem Satz gespeichert und erscheint im Verlauf als Stufe mit Wiederholungen', () => {
  const en = { uebungen: [{ name: 'Klimmzüge mit Band', saetze: [{ wdh: 8, kg: 0, band: 'schwarz', fertig: true }, { wdh: 6, kg: 0, band: 'blau', fertig: true }] }] };
  const u = uebungenZumSpeichern(en, true, false);
  assert.deepEqual(u[0].saetze, [{ wdh: 8, kg: 0, band: 'schwarz' }, { wdh: 6, kg: 0, band: 'blau' }]);
  const st = stand();
  st.trainings.push(kraft('2026-11-10', 'Gym B', { uebungen: u }), kraft('2026-11-13', 'Gym B', { uebungen: [{ name: 'Klimmzüge mit Band', saetze: [{ wdh: 7, band: 'rot' }, { wdh: 5, band: 'rot' }] }] }));
  const v = bandVerlauf(uebungsVerlaeufe(st)[0].eintraege, reihe);
  assert.deepEqual(v, [{ datum: '2026-11-10', stufe: 2, band: 'schwarz', wdh: [8] }, { datum: '2026-11-13', stufe: 3, band: 'rot', wdh: [7, 5] }]);
});

test('Import: band im Satz und in der Plan-Einheit', () => {
  const r = leseImport(`FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: [
    { typ: 'training', datum: '2026-11-10', einheit: 'Gym B', uebungen: [{ name: 'Klimmzüge mit Band', saetze: [{ wdh: 8, band: 'schwarz' }] }] },
    { typ: 'einheit', name: 'Gym B', uebungen: [{ name: 'Klimmzüge mit Band', saetze: 3, wdh: '6-10', band: 'rot' }] },
  ] })}`);
  assert.equal(r.ok, true, r.fehler.join('\n'));
  const s = verarbeite(stand(), r.eintraege).state;
  assert.equal(s.trainings[0].uebungen[0].saetze[0].band, 'schwarz');
  assert.equal(s.einstellungen.plan.einheiten['Gym B'][0].band, 'rot');
  const f = leseImport(`FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: [{ typ: 'einheit', name: 'X', uebungen: [{ name: 'Y', band: 3 }] }] })}`);
  assert.equal(f.ok, false);
});

test('Gym B: Band aus der Notiz wandert ins Feld band (auch bei schon angelegter Vorlage)', () => {
  const st = stand();
  ergaenze(st, '2026-11-10');
  const k = st.einstellungen.plan.einheiten['Gym B'][0];
  assert.equal(k.band, 'schwarz');
  assert.equal(k.notiz, 'Ziel schwarz 3 × 10, dann nächstes Band');
  // Stand aus 1.25: Band noch in der Notiz
  k.notiz = 'Band schwarz · Ziel schwarz 3 × 10, dann nächstes Band';
  delete k.band;
  ergaenze(st, '2026-11-11');
  assert.equal(k.band, 'schwarz');
  assert.equal(k.notiz, 'Ziel schwarz 3 × 10, dann nächstes Band');
  assert.deepEqual(st.einstellungen.baender, BAENDER_START);
});

test('stand.md/Export nennt die Band-Reihenfolge', async () => {
  const { exportDaten } = await import('../js/core/claude-dateien.js');
  const st = stand();
  st.einstellungen.baender = ['dick', 'mittel', 'ohne'];
  assert.deepEqual(exportDaten(st, '2026-11-20').baender, ['dick', 'mittel', 'ohne']);
});
