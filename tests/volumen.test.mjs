// Kennzahl „Bewegtes Gewicht“ (1.57). Erfundene Werte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bewegtesGewicht, volumen, volumenText } from '../js/core/volumen.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { tagesText } from '../js/core/tagestext.js';
import { stand, kraft, MO, DO, SO } from './hilfe.mjs';

const plan = { Test: [
  { name: 'Rudern X', notiz: 'je Seite, Rücken gerade', schwer: { name: 'Rudern X mit Halten', notiz: 'je Seite' } },
  { name: 'Drücken X', notiz: '2 × 10 kg' }, { name: 'Halten X', sek: 30, notiz: 'je Seite' }],
Studio: [{ name: 'Drücken X', notiz: 'je Hand · Ziel 2 × 20 kg' }, { name: 'Bulgarian Split Squat', notiz: 'je Hand, je Bein' }] };
const st = (...trainings) => { const s = stand(); Object.assign(s.einstellungen.plan.einheiten, plan); s.trainings.push(...trainings); return s; };
const einheit = (datum, uebungen, name = 'Test', extra = {}) => kraft(datum, name, { uebungen: uebungen.map(([n, saetze, notiz]) => ({ name: n, saetze, ...(notiz ? { notiz } : {}) })), ...extra });
const kg = (t) => bewegtesGewicht(st(), t);
const satz = [{ wdh: 10, kg: 20 }, { wdh: 8, kg: 20 }]; // 360

test('Je Seite doppelt: aus Plan, anspruchsvoller Version, eigener Notiz oder Name', () => {
  for (const [n, notiz] of [['Rudern X'], ['Rudern X mit Halten'], ['Neu', 'je Bein, langsam'], ['Einarmiges Schulterdrücken'], ['Einbeiniges Kreuzheben'], ['Ausfallschritt rückwärts'], ['Bulgarian Split Squat']]) {
    assert.equal(kg(einheit(MO, [[n, satz, notiz]])), 720, n);
  }
  assert.equal(kg(einheit(MO, [['Goblet Squat', satz]])), 360);
});

test('Zwei Hanteln: kg gilt für beide zusammen; „je Hand“ nur in der Einheit, deren Plan das sagt', () => {
  assert.equal(kg(einheit(MO, [['Drücken X', satz]])), 360);
  assert.equal(kg(einheit(MO, [['Drücken X', satz]], 'Studio')), 720);
  assert.equal(kg(einheit(MO, [['Bulgarian Split Squat', satz]], 'Studio')), 1440);
});

test('Körpergewicht, Halteübungen und leere Werte zählen nicht', () => {
  const t = einheit(MO, [['Liegestütze', [{ wdh: 15, kg: 0 }, { wdh: 12 }, { wdh: 10, kg: null }]], ['Halten X', [{ sek: 40 }, { sek: 40, kg: 10 }]], ['Swings', [{ wdh: 0, kg: 20 }]]]);
  assert.equal(kg(t), 0);
  assert.equal(volumenText(st(t), t), '');
  assert.equal(volumen(st(), { typ: 'cardio', datum: MO, art: 'Laufen' }), null);
  t.uebungen.push({ name: 'Goblet Squat', saetze: [{ wdh: 3, kg: 17.5 }] });
  assert.equal(kg(t), 53);
});

test('Vergleich mit der letzten Einheit gleichen Namens, nicht mit anderen, späteren oder ersetzten', () => {
  const alt = einheit(MO, [['Goblet Squat', [{ wdh: 10, kg: 100 }]]]);
  const mitte = einheit('2026-11-11', [['Goblet Squat', [{ wdh: 32, kg: 100 }]]]);
  const jetzt = einheit(DO, [['Goblet Squat', [{ wdh: 34, kg: 100 }]]]);
  const s = st(jetzt, alt, mitte, einheit('2026-11-11', [['Goblet Squat', satz]], 'Studio'), kraft('2026-11-11', 'Test', { ersetzt: true }), einheit(SO, [['Goblet Squat', satz]]));
  assert.equal(volumenText(s, jetzt), 'Bewegtes Gewicht: 3.400 kg (+200 kg zum letzten Test) · ohne Körpergewichtsübungen');
  assert.equal(volumenText(s, alt), 'Bewegtes Gewicht: 1.000 kg · ohne Körpergewichtsübungen');
  assert.match(volumenText(s, s.trainings.at(-1)), /360 kg \(−3\.040 kg zum letzten Test\)/);
  mitte.uebungen[0].saetze[0].wdh = 34;
  assert.match(volumenText(s, jetzt), /\(±0 kg/);
  // stand.md und „An Claude schicken“
  const ex = exportDaten(s, DO, 30).trainings;
  assert.deepEqual(ex.filter((t) => t.einheit === 'Test' && !t.ersetzt).map((t) => [t.datum, t.bewegtes_gewicht_kg, t.bewegtes_gewicht_diff_kg]).slice(0, 3), [[MO, 1000, undefined], ['2026-11-11', 3400, 2400], [DO, 3400, 0]]);
  assert.ok(tagesText(s, DO).includes(volumenText(s, jetzt)));
  assert.equal('bewegtes_gewicht_kg' in jetzt, false); // wird nicht gespeichert
});
