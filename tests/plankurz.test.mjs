// Trainingskarte auf „Heute“: Kurzname statt des ganzen Plantag-Texts, Feld "kurz" im Import.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planKurzname, planTag } from '../js/core/ziele.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { liesmichDatei, exportDaten } from '../js/core/claude-dateien.js';
import { stand, MO, DI, SA, SO } from './hilfe.mjs';

const importiere = (s, eintrag) => {
  const r = leseImport(`${KOPF}\n${JSON.stringify({ eintraege: [{ typ: 'plantag', ...eintrag }] })}`);
  assert.equal(r.ok, true, r.fehler.join(' | '));
  return verarbeite(s, r.eintraege);
};
const LANG = 'Lauf-Geh-Einheit: 5 Min. gehen, dann 6 × 1 Min. laufen: 2 Min. gehen. Abbruch bei Schmerzen.';

test('Kurzname: Teil vor dem ersten Doppelpunkt', () => {
  assert.equal(planKurzname({ typ: 'laufband', text: LANG }), 'Lauf-Geh-Einheit');
  assert.equal(planKurzname({ typ: 'kraft', einheit: 'Kraft A', text: 'Kraft kurz : nur 20 Min.' }), 'Kraft kurz');
  assert.equal(planKurzname({ typ: 'fussball', text: 'Fußball 18:30 Uhr: danach dehnen' }), 'Fußball 18:30 Uhr'); // Uhrzeit trennt nicht
});

test('Kurzname: Feld "kurz" hat Vorrang, leer zählt nicht', () => {
  assert.equal(planKurzname({ typ: 'laufband', kurz: 'Intervalle', text: LANG }), 'Intervalle');
  assert.equal(planKurzname({ typ: 'laufband', kurz: '  ', text: LANG }), 'Lauf-Geh-Einheit');
});

test('Kurzname ohne Doppelpunkt: Einheit, sonst erste Wörter bis 25 Zeichen', () => {
  assert.equal(planKurzname({ typ: 'kraft', einheit: 'Kraft A', text: 'Kraft A – Pflicht, höchstens 30 Minuten' }), 'Kraft A');
  const lang = planKurzname({ typ: 'laufband', text: 'Lockeres Gehen auf dem Laufband mit leichter Steigung' });
  assert.equal(lang, 'Lockeres Gehen auf dem…');
  assert.ok(planKurzname({ typ: 'laufband', text: 'x'.repeat(80) }).length <= 25);
  assert.equal(planKurzname({ typ: 'laufband', text: '' }), 'Laufband');
  assert.equal(planKurzname({ typ: 'fussball' }), 'Fußball');
});

test('Kurzname für alle Tage des Standardplans', () => {
  const e = stand().einstellungen;
  assert.deepEqual([MO, DI, SA, SO].map((d) => planKurzname(planTag(e, d))), ['Kraft A', 'Laufband 30 Min.', 'Kraft C oder Studio…', 'Hallenfußball 1 Std…']);
});

test('Import: kurz setzen, behalten, entfernen', () => {
  const s = stand();
  const a = importiere(s, { wochentag: 'Di', text: LANG, kurz: ' Laufen ' });
  assert.equal(a.state.einstellungen.plan.wochenplan[2].kurz, 'Laufen');
  assert.equal(a.state.einstellungen.plan.wochenplan[2].text, LANG);
  assert.match(a.posten[0].felder[0].neu, /Kurzname: Laufen/);
  assert.equal(s.einstellungen.plan.wochenplan[2].kurz, undefined); // Original unberührt
  assert.equal(importiere(a.state, { wochentag: 2, kurz: 'Laufen' }).posten[0].art, 'gleich');
  assert.equal(importiere(a.state, { wochentag: 2, minuten: 25 }).state.einstellungen.plan.wochenplan[2].kurz, 'Laufen');
  assert.equal(importiere(a.state, { wochentag: 2, kurz: null }).state.einstellungen.plan.wochenplan[2].kurz, 'Laufen');
  assert.equal('kurz' in importiere(a.state, { wochentag: 2, kurz: '' }).state.einstellungen.plan.wochenplan[2], false);
  assert.equal('kurz' in importiere(a.state, { wochentag: 2, art: 'kraft', einheit: 'Kraft A' }).state.einstellungen.plan.wochenplan[2], false);
});

test('Claude sieht das Feld: LIESMICH und stand.md', () => {
  const s = stand();
  assert.match(liesmichDatei(), /kurz \(ab 1\.43\.2/);
  assert.equal('wochenplan_kurz' in exportDaten(s, MO), false);
  s.einstellungen.plan.wochenplan[2].kurz = 'Laufen';
  assert.deepEqual(exportDaten(s, MO).wochenplan_kurz, { Dienstag: 'Laufen' });
});
