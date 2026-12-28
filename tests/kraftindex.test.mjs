// Kraft-Index: Leistung je Satz, Basis, Varianten, Band, Halteübungen, neue Geräte, wenig Daten.
import './dom-nachbau.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { satzLeistung, kraftIndex, nichtZugeordnet, saetzeOhneBand, kraftIndexFuerClaude } from '../js/core/kraftindex.js';
import { standardKraftIndex } from '../js/core/kraftfamilien.js';
import { ergaenze } from '../js/core/state.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { plusTage } from '../js/core/datum.js';
import { stand, kraft, START } from './hilfe.mjs';

const { diagramm } = await import('../js/ui/dom.js');
const HEUTE = '2027-03-03';
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);
const woche = (n) => plusTage(START, (n - 1) * 7);
const u = (name, ...saetze) => ({ name, saetze });
/** Einheit in Woche n */
const am = (n, uebungen, einheit = 'Kraft A', tag = 0) => kraft(plusTage(woche(n), tag), einheit, { uebungen });
const mit = (...trainings) => { const s = stand(); s.trainings = trainings; return s; };
const fam = (s, f) => kraftIndex(s, HEUTE).map((w) => (w.familien[f] ? w.familien[f].index : null));
const D = 'Drücken horizontal';

test('Leistung je Satz: Epley, Körpergewicht, Halten, Band, Faktor, je Hand', () => {
  const opt = { bandFaktoren: standardKraftIndex().bandFaktoren };
  const l = (satz, z = {}, o = {}) => satzLeistung(satz, { faktor: 1, ...z }, { ...opt, ...o });
  assert.deepEqual(l({ kg: 20, wdh: 15 }), { art: 'kg', wert: 30 });
  nah(l({ kg: 20, wdh: 15 }, { faktor: 1.15 }).wert, 34.5);
  assert.equal(l({ kg: 10, wdh: 15 }, { doppelt: true }).wert, 30);
  assert.equal(l({ kg: 10, wdh: 15 }, {}, { notiz: 'je Hand · Ziel 2 × 14 kg' }).wert, 30);
  assert.equal(l({ kg: 10, wdh: 15 }, { doppelt: true }, { notiz: 'je Hand' }).wert, 30); // nie vierfach
  assert.deepEqual(l({ kg: 0, wdh: 12 }, { faktor: 1.2 }), { art: 'wdh', wert: 12 * 1.2 });
  assert.deepEqual(l({ sek: 40 }, { faktor: 1.5 }), { art: 'sek', wert: 60 });
  assert.deepEqual(l({ wdh: 10, band: 'Blau' }, { band: true }), { art: 'wdh', wert: 11.5 });
  assert.ok(l({ wdh: 8, band: 'schwarz' }, { band: true }).wert > l({ wdh: 8, band: 'grün' }, { band: true }).wert);
  assert.equal(l({ wdh: 10 }, { band: true }), null);
  assert.equal(l({ wdh: 10, band: 'lila' }, { band: true }), null);
  assert.equal(l({ wdh: 10 }, { band: true }, { notiz: 'ohne Band · sauber' }).wert, 16);
  for (const leer of [{}, { kg: 20 }, { wdh: 0 }, { kg: 20, wdh: null }]) assert.equal(l(leer), null);
});

test('Basis = Durchschnitt der ersten 2 Wochen der Familie; bester Satz der Woche zählt', () => {
  const s = mit(am(1, [u('Liegestütze', { wdh: 8 }, { wdh: 10 })]), am(3, [u('Liegestütze', { wdh: 12 }), u('Goblet Squat', { kg: 20, wdh: 15 })]), am(4, [u('Liegestütze', { wdh: 22 }, { wdh: 5 })]));
  const [a, b, c] = fam(s, D);
  nah(a, (10 / 11) * 100); nah(b, (12 / 11) * 100); nah(c, 200);
  assert.deepEqual(kraftIndex(s, HEUTE).map((w) => w.woche), [woche(1), woche(3), woche(4)]);
  nah(kraftIndex(s, HEUTE)[1].index, ((12 / 11) * 100 + 100) / 2); // Durchschnitt der Familien
});

test('Schwere Variante: gleiche Wiederholungen ergeben mehr, Namen mit Hinweisen werden erkannt', () => {
  const s = mit(am(1, [u('Liegestütze', { wdh: 10 })]), am(2, [u('Liegestütze', { wdh: 10 })]), am(3, [u('Liegestütze Füße erhöht', { wdh: 10 })]), am(4, [u('Liegestütze Füße erhöht mit Pause, langsam', { wdh: 10 })]));
  const w = fam(s, D);
  nah(w[2], 120); nah(w[3], 132);
  s.einstellungen.kraftIndex.uebungen.find((x) => x.name === 'Liegestütze Füße erhöht').faktor = 1.5;
  nah(fam(s, D)[2], 150);
});

test('Neues Gerät startet auf dem Stand der Familie, danach zählt die Steigerung', () => {
  const s = mit(am(1, [u('Goblet Squat', { kg: 20, wdh: 0 }, { kg: 20, wdh: 10 })]), am(2, [u('Goblet Squat', { kg: 20, wdh: 10 })]), am(3, [u('Goblet Squat', { kg: 24, wdh: 10 })]),
    am(4, [u('Beinpresse', { kg: 80, wdh: 10 })]), am(5, [u('Beinpresse', { kg: 80, wdh: 10 })]), am(6, [u('Beinpresse', { kg: 100, wdh: 10 })]), am(7, [u('Goblet Squat', { kg: 24, wdh: 10 })]));
  const w = fam(s, 'Beine beidbeinig');
  [100, 100, 120, 120, 120, 150, 120].forEach((x, i) => nah(w[i], x));
});

test('Band und Halteübungen: schwächeres Band und längeres Halten steigern den Index', () => {
  const k = (n, wdh, band) => am(n, [u('Klimmzüge mit Band', { wdh, band }), u('Unterarmstütz', { sek: 20 + n * 10 })], 'Studio');
  const s = mit(k(1, 8, 'grün'), k(2, 8, 'grün'), k(3, 8, 'blau'), k(4, 8, 'schwarz'));
  [100, 100, 115, 130].forEach((x, i) => nah(fam(s, 'Ziehen')[i], x));
  nah(fam(s, 'Rumpf')[3], (60 / 35) * 100);
  s.trainings.push(am(5, [u('Klimmzüge mit Band', { wdh: 20 })], 'Studio'));
  assert.equal(fam(s, 'Ziehen')[4], null);
  assert.deepEqual(saetzeOhneBand(s), [{ datum: woche(5), uebung: 'Klimmzüge mit Band', saetze: 1 }]);
});

test('„je Hand“ und „ohne Band“ kommen aus dem Plan der jeweiligen Einheit', () => {
  const s = mit(am(1, [u('Schulterdrücken', { kg: 20, wdh: 10 })]), am(2, [u('Schulterdrücken', { kg: 20, wdh: 10 })]), am(3, [u('Kurzhantel-Schulterdrücken sitzend', { kg: 12, wdh: 10 })], 'Gym A'));
  s.einstellungen.plan.einheiten['Gym A'] = [{ name: 'Kurzhantel-Schulterdrücken sitzend', notiz: 'je Hand' }];
  nah(fam(s, 'Schulter')[2], 120);
  s.trainings.push(am(4, [u('Dips', { wdh: 10 })], 'Gym B'));
  s.einstellungen.plan.einheiten['Gym B'] = [{ name: 'Dips', notiz: 'ohne Band · Ziel 3 × 12' }];
  assert.ok(kraftIndex(s, HEUTE)[3].familien[D]);
  assert.deepEqual(saetzeOhneBand(s), []);
});

test('Wenig Daten: unter 2 Krafteinheiten oder unter 3 Familien; Haltungsübungen und Ersatz zählen nicht als Einheit', () => {
  const voll = [u('Liegestütze', { wdh: 10 }), u('Goblet Squat', { kg: 20, wdh: 10 }), u('Einarmiges Rudern', { kg: 14, wdh: 10 })];
  const ein = (...t) => { const w = kraftIndex(mit(...t), HEUTE)[0]; return [w.einheiten, w.wenigDaten]; };
  assert.deepEqual(ein(am(1, voll), am(1, voll, 'Kraft B', 3)), [2, false]);
  assert.deepEqual(ein(am(1, voll)), [1, true]);
  assert.deepEqual(ein(am(1, voll), am(1, [u('Glute Bridge', { wdh: 15 }), u('Hollow Hold', { sek: 30 })], 'Haltung', 1)), [1, true]);
  assert.deepEqual(ein(am(1, voll), kraft(woche(1), 'Kraft B', { ersetzt: true, uebungen: voll })), [1, true]);
  const zwei = [u('Liegestütze', { wdh: 10 }), u('Liegestütze Füße erhöht', { wdh: 10 }), u('Goblet Squat', { kg: 20, wdh: 10 })];
  assert.deepEqual(ein(am(1, zwei), am(1, zwei, 'Kraft B', 3)), [2, true]);
  assert.equal(kraftIndex(mit(am(1, voll)), woche(1))[0].laeuft, true);
  assert.deepEqual(kraftIndex(stand(), HEUTE), []);
  assert.equal(kraftIndex(mit(am(1, [u('Liegestütze')])), HEUTE)[0].index, null);
});

test('Zuordnung: Startplan vollständig, neue Übungen werden gemeldet, ältere Stände bekommen die Startwerte einmalig', () => {
  const s = ergaenze(stand(), HEUTE);
  assert.deepEqual(nichtZugeordnet(s), []);
  s.trainings = [am(1, [u('Turnschuh-Curls', { kg: 10, wdh: 10 }), u('Hampelmänner', { sek: 30 })])];
  assert.deepEqual(nichtZugeordnet(s), ['Turnschuh-Curls']);
  const alt = stand();
  delete alt.einstellungen.kraftIndex;
  assert.ok(ergaenze(alt, HEUTE).einstellungen.kraftIndex.uebungen.length > 40);
  alt.einstellungen.kraftIndex.uebungen = [];
  assert.equal(ergaenze(alt, HEUTE).einstellungen.kraftIndex.uebungen.length, 0);
  const k = standardKraftIndex();
  assert.equal(new Set(k.uebungen.map((x) => x.name.toLowerCase())).size, k.uebungen.length);
  assert.ok(k.uebungen.every((x) => x.familie === null || k.familien.includes(x.familie)));
});

test('stand.md: kraft_index je Woche und Familie', () => {
  const s = mit(am(1, [u('Liegestütze', { wdh: 10 })]), am(2, [u('Liegestütze', { wdh: 12 })]));
  assert.deepEqual(kraftIndexFuerClaude(s, HEUTE)[1], { woche_ab: woche(2), index: 109, krafteinheiten: 0, wenig_daten: true, familien: { [D]: 109 } });
  assert.equal(exportDaten(s, HEUTE, 56).kraft_index.length, 2); // alle Wochen, nicht nur die letzten 8
});

test('Graph: Tippen wählt den nächsten Punkt', () => {
  let gewaehlt = null;
  const el = diagramm({ serien: [{ klasse: 'c1', punkte: [{ x: '2027-01-04', y: 1 }, { x: '2027-01-11', y: 2 }, { x: '2027-01-18', y: 3 }] }], antippen: (x) => { gewaehlt = x; } });
  const svg = el.kinder[0];
  svg.getBoundingClientRect = () => ({ left: 0, width: 340 });
  svg.hoerer.click({ clientX: 170 });
  assert.equal(gewaehlt, '2027-01-11');
  svg.hoerer.click({ clientX: 335 });
  assert.equal(gewaehlt, '2027-01-18');
});
