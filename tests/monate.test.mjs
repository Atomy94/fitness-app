// Monatsvergleich: Durchschnitte, laufender Monat, Pfeile, Phasentage, Text und stand.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monatsWerte, monatsPfeil, monatsText, monatsTabelle, phasenText, MONATS_ZEILEN } from '../js/core/monate.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { plusTage } from '../js/core/datum.js';
import { stand, kraft, cardio, START } from './hilfe.mjs';

const HEUTE = '2027-01-13';
/** Erfundene Werte je Monat, heute mit absichtlich unfertigen Zahlen. */
function voll() {
  const s = stand();
  const w = { '2026-11': [94, 2600, 120, 20, 6000, 6], '2026-12': [92, 2300, 155, 28, 8000, 7], '2027-01': [92.5, 2200, 165, 35, 7000, 7.5] };
  for (let d = '2026-11-01'; d <= HEUTE; d = plusTage(d, 1)) {
    const [g, k, e, b, sch, h] = w[d.slice(0, 7)];
    s.tage[d] = { datum: d, gewicht_kg: d < START ? 200 : g, kcal: k, eiweiss_g: e, ballaststoffe_g: b, schritte: sch, schlaf_h: h };
  }
  Object.assign(s.tage[HEUTE], { kcal: 100, eiweiss_g: 5, ballaststoffe_g: 0, schritte: 10 });
  s.messungen = [{ datum: '2026-11-29', bauch_cm: 101 }, { datum: '2026-11-15', bauch_cm: 102 }, { datum: '2026-12-27', bauch_cm: 98 }, { datum: '2026-12-28', bauch_cm: 50, ungueltig: true }];
  return s;
}

test('Ein Eintrag je Monat ab dem Start, der letzte läuft', () => {
  const l = monatsWerte(voll(), HEUTE);
  assert.deepEqual(l.map((m) => [m.monat, m.name, m.von, m.bis, m.laeuft]), [
    ['2026-11', 'Nov 2026', START, '2026-11-30', false], ['2026-12', 'Dez 2026', '2026-12-01', '2026-12-31', false], ['2027-01', 'Jan 2027', '2027-01-01', HEUTE, true]]);
  assert.equal(monatsWerte(stand(), START).length, 1);
  assert.equal(monatsWerte(stand(), '2026-11-30')[0].laeuft, true); // letzter Tag läuft noch
  assert.deepEqual(monatsWerte(stand(), '2026-11-08'), []);
});

test('Durchschnitte: Tage vor dem Start und der heutige Tag (Essen, Schritte) zählen nicht', () => {
  const [n, d, j] = monatsWerte(voll(), HEUTE);
  assert.deepEqual([n.gewicht, n.gewicht_diff, n.bauch, n.bauch_datum], [94, null, 101, '2026-11-29']);
  assert.deepEqual([d.gewicht, d.gewicht_diff, d.bauch, d.kcal, d.eiweiss, d.ballaststoffe, d.schritte, d.schlaf], [92, -2, 98, 2300, 155, 28, 8000, 7]);
  assert.deepEqual([j.kcal, j.eiweiss, j.ballaststoffe, j.schritte, j.bauch, j.schlaf], [2200, 165, 35, 7000, null, 7.5]);
  const leer = monatsWerte(stand(), HEUTE)[0];
  assert.ok(['gewicht', 'bauch', 'kcal', 'schritte', 'schlaf', 'kraft'].every((f) => leer[f] === null && monatsText(f, leer) === '–'));
});

test('Trainingsquote: erledigte von geplanten Plantagen, offenes Training heute zählt noch nicht', () => {
  const s = stand();
  s.trainings = [kraft('2026-11-09'), kraft('2026-11-12', 'Kraft B', { verkuerzt: true }), cardio('2026-11-10', 'Laufband', 30)];
  const m = monatsWerte(s, '2026-11-13')[0]; // Freitag, Laufband noch offen
  assert.deepEqual([m.training_erledigt, m.training_geplant], [2, 3]);
  assert.equal(monatsText('training', m), '2/3 (67 %)');
});

test('Pfeile: Richtung und ob es gut ist', () => {
  const [n, d, j] = monatsWerte(voll(), HEUTE);
  const p = (f, m, v) => { const x = monatsPfeil(f, m, v); return x && x.pfeil + x.status; };
  assert.deepEqual(['gewicht', 'gewicht_diff', 'bauch', 'kcal', 'eiweiss', 'ballaststoffe', 'schritte', 'schlaf'].map((f) => p(f, d, n)),
    [null, '↓gruen', '↓gruen', '↓gruen', '↑gruen', '↑gruen', '↑gruen', '↑gruen']);
  assert.deepEqual(['gewicht_diff', 'bauch', 'eiweiss', 'schritte'].map((f) => p(f, j, d)), ['↑rot', null, '↑gruen', '↓rot']);
  assert.equal(p('kcal', { ...d, kcal: 1500 }, { ...n, kcal: 2000 }), '↓rot'); // zu wenig ist nicht gut
  assert.equal(p('eiweiss', { ...d, eiweiss: 200 }, { ...n, eiweiss: 170 }), '↑rot'); // über der Obergrenze
  assert.equal(p('schritte', { ...d, schritte: 8000.3 }, { ...n, schritte: 8000 }), null);
  for (const f of Object.keys(MONATS_ZEILEN)) assert.equal(p(f, n, undefined), null);
});

test('Tage in Phasen: je Art, ohne Doppelzählung, nur bis heute', () => {
  const s = voll();
  s.einstellungen.modi = [{ art: 'urlaub', von: '2026-12-30', bis: '2027-01-20', name: 'Reise' }];
  s.ereignisse = [{ id: 'a', von: '2026-12-24', bis: '2026-12-26', art: 'feiertage', name: 'X' }, { id: 'b', von: '2026-12-26', bis: '2026-12-26', art: 'feiertage', name: 'Y' }];
  const [n, d, j] = monatsWerte(s, HEUTE);
  assert.deepEqual([phasenText(n), phasenText(d), phasenText(j)], [[], ['2 Tage Urlaub', '3 Tage Feiertage'], ['13 Tage Urlaub']]);
});

test('Kraft-Index: Monatsschnitt ohne Wochen mit wenig Daten, Woche zählt zum Monat ihres Donnerstags', () => {
  const s = stand();
  const einheit = (datum, wdh) => kraft(datum, 'Kraft A', { uebungen: [{ name: 'Liegestütze', saetze: [{ wdh }] }, { name: 'Goblet Squat', saetze: [{ kg: 20, wdh: 15 }] }, { name: 'Einarmiges Rudern', saetze: [{ kg: 14, wdh: 15 }] }] });
  s.trainings = [['2026-11-09', 10], ['2026-11-12', 10], ['2026-11-16', 10], ['2026-11-19', 10], ['2026-11-30', 13], ['2026-12-03', 13], ['2026-12-07', 40]].map(([d, w]) => einheit(d, w));
  const l = monatsWerte(s, HEUTE);
  assert.deepEqual(l.map((m) => m.kraft && Math.round(m.kraft)), [100, 110, null]);
});

test('Text für Claude und stand.md', () => {
  const s = voll();
  s.tage['2026-11-10'].ungenau = true;
  const t = monatsTabelle(s, HEUTE);
  assert.match(t, /\| Nov 2026 \| Dez 2026 \| Jan 2027 \(läuft\) \|/);
  assert.match(t, /\| Zum Vormonat \| – \| −2,0 kg \| \+0,5 kg \|/);
  assert.match(t, /120 g \(teils ungenau, eher mehr\)/);
  assert.doesNotMatch(t, /NaN|undefined|null|Infinity/);
  const spalten = t.split('\n').filter((z) => z.startsWith('|')).map((z) => z.split('|').length);
  assert.equal(new Set(spalten).size, 1);
  const m = exportDaten(s, HEUTE, 56).monatswerte;
  assert.equal(m.length, 3);
  assert.deepEqual([m[1].monat, m[1].gewicht_veraenderung_kg, m[1].bauch_cm, m[1].kcal_schnitt, m[2].laeuft, m[1].laeuft], ['2026-12', -2, 98, 2300, true, undefined]);
});
