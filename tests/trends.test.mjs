// Trends: Zeitraum, Reihen (7-Tage-Schnitte, Korridor, Krafteinheiten je Woche), Tageswerte und Kombi-Graph.
import './dom-nachbau.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZEITRAEUME, REIHEN, trendWahl, trendZeitraum, trendReihen, trendTag, abschnitte, zeitMarken } from '../js/core/trends.js';
import { tagBewertung } from '../js/core/bewertung.js';
import { plusTage } from '../js/core/datum.js';
import { stand, kraft } from './hilfe.mjs';

const { S } = await import('../js/store.js');
const { kombiGraph } = await import('../js/ui/trends.js');
const HEUTE = '2027-06-16'; // Mittwoch
const alle = Object.keys(REIHEN);

/** Erfundene Werte für n Tage bis heute: Gewicht fällt um 0,1 kg je Tag. */
function reihe(n) {
  const s = stand();
  for (let i = 0; i < n; i++) {
    const d = plusTage(HEUTE, -i);
    s.tage[d] = { datum: d, gewicht_kg: 80 + i * 0.1, kcal: i ? 2300 : 300, eiweiss_g: i ? 160 : 10, schritte: i ? 8000 : 100, schlaf_h: 7 };
  }
  return s;
}
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);

test('Auswahl: Startwerte, gespeicherte Auswahl, Unbekanntes ignoriert', () => {
  assert.deepEqual(trendWahl({}), { zeitraum: '3m', reihen: ['gewicht', 'bauch', 'kcal'] });
  assert.deepEqual(trendWahl({ trends: { zeitraum: '9m', reihen: ['schlaf', 'gewicht', 'quatsch'] } }), { zeitraum: '3m', reihen: ['gewicht', 'schlaf'] });
  assert.deepEqual(trendWahl({ trends: { zeitraum: 'alles', reihen: [] } }), { zeitraum: 'alles', reihen: [] });
  assert.deepEqual(ZEITRAEUME.map((z) => z[1]), ['1 Monat', '3 Monate', '6 Monate', 'Alles']);
});

test('Zeitraum endet heute, beginnt nie vor dem ersten Wert und umfasst mindestens eine Woche', () => {
  const s = reihe(120);
  assert.deepEqual(trendZeitraum(s, '1m', HEUTE), { von: plusTage(HEUTE, -30), bis: HEUTE });
  assert.equal(trendZeitraum(s, '6m', HEUTE).von, plusTage(HEUTE, -119));
  assert.equal(trendZeitraum(s, 'alles', HEUTE).von, plusTage(HEUTE, -119));
  assert.equal(trendZeitraum(stand(), 'alles', HEUTE).von, plusTage(HEUTE, -7));
});

test('7-Tage-Schnitte rechnen mit Tagen vor dem Zeitraum; heute zählt bei Essen und Schritten noch nicht', () => {
  const s = reihe(60);
  const z = trendZeitraum(s, '1m', HEUTE);
  const r = trendReihen(s, z, HEUTE);
  assert.equal(r.gewicht[0].datum, z.von);
  nah(r.gewicht[0].wert, 80 + 33 * 0.1); // Schnitt der Tage −36 … −30
  nah(r.gewicht.at(-1).wert, 80.3);
  for (const k of ['kcal', 'eiweiss', 'schritte']) assert.equal(r[k].at(-1).datum, plusTage(HEUTE, -1));
  assert.equal(r.kcal.at(-1).wert, 2300);
  assert.equal(r.schritte.at(-1).wert, 8000);
  assert.equal(r.schlaf.at(-1).datum, HEUTE);
});

test('Kalorien-Korridor ist über dieselben Tage gemittelt wie der Schnitt', () => {
  const s = reihe(40);
  s.einstellungen.modi = [{ art: 'urlaub', von: '2027-06-13', bis: '2027-06-14' }];
  const p = trendReihen(s, trendZeitraum(s, '1m', HEUTE), HEUTE).kcal.at(-1);
  const grenzen = Array.from({ length: 7 }, (_, i) => tagBewertung(s, plusTage(p.datum, -i), HEUTE).ziele.kcal);
  assert.ok(new Set(grenzen.map((g) => g.min)).size > 1);
  nah(p.min, grenzen.reduce((a, g) => a + g.min, 0) / 7);
  nah(p.max, grenzen.reduce((a, g) => a + g.max, 0) / 7);
});

test('Bauchumfang ohne ungültige Messungen; Krafteinheiten je Woche ohne Ersatz, laufende Woche markiert', () => {
  const s = reihe(20);
  s.messungen = [{ datum: '2027-06-06', bauch_cm: 95 }, { datum: '2027-06-01', bauch_cm: 96 }, { datum: '2027-06-08', bauch_cm: 80, ungueltig: true }];
  s.trainings = [kraft('2027-06-07'), kraft('2027-06-10'), kraft('2027-06-11', 'X', { ersetzt: true }), kraft('2027-06-14')];
  const r = trendReihen(s, trendZeitraum(s, '1m', HEUTE), HEUTE);
  assert.deepEqual(r.bauch, [{ datum: '2027-06-01', wert: 96 }, { datum: '2027-06-06', wert: 95 }]);
  assert.equal(r.bauchZiel, 92);
  assert.deepEqual(r.kraft.slice(-2), [{ datum: '2027-06-07', wert: 2, laeuft: false }, { datum: '2027-06-14', wert: 1, laeuft: true }]);
  assert.equal(r.kraft.at(-3).wert, 0); // Woche ohne Training ist eine Null, keine Lücke
  assert.deepEqual(trendReihen(stand(), { von: '2027-06-01', bis: HEUTE }, HEUTE).kraft, []);
});

test('Antippen: alle Werte des Tages, letzte Bauchmessung mit Datum, Schnitt passt zur Linie', () => {
  const s = reihe(30);
  s.messungen = [{ datum: '2027-06-06', bauch_cm: 95 }];
  s.trainings = [kraft('2027-06-07'), kraft('2027-06-10')];
  const t = Object.fromEntries(trendTag(s, '2027-06-09', HEUTE).map((z) => [z.reihe, z]));
  assert.deepEqual(Object.keys(t), alle);
  nah(t.gewicht.tag, 80.7);
  nah(t.gewicht.schnitt, trendReihen(s, { von: '2027-06-01', bis: HEUTE }, HEUTE).gewicht.find((p) => p.datum === '2027-06-09').wert);
  assert.deepEqual([t.bauch.tag, t.bauch.vom, t.kraft.tag, t.schlaf.tag], [95, '2027-06-06', 2, 7]);
  const leer = trendTag(stand(), '2027-06-09', HEUTE);
  assert.ok(leer.filter((z) => z.reihe !== 'kraft').every((z) => z.tag === null));
});

test('Lücken und Zeitachse', () => {
  assert.deepEqual(abschnitte([{ datum: '2027-01-01' }, { datum: '2027-01-09' }, { datum: '2027-02-01' }]).map((a) => a.length), [2, 1]);
  assert.deepEqual(abschnitte([]), []);
  assert.deepEqual(zeitMarken('2027-05-17', '2027-06-16').map((m) => m.x), ['2027-05-17', '2027-06-01', '2027-06-16']);
  assert.deepEqual(zeitMarken('2026-11-09', '2027-02-10').map((m) => m.x), ['2026-12-01', '2027-01-01', '2027-02-01']);
  assert.ok(zeitMarken('2026-01-05', '2028-06-16').length <= 6);
});

test('Kombi-Graph: Reihen, Ziel, Korridor und Phasen; leere Auswahl und leerer Stand ohne Absturz', () => {
  const s = reihe(60);
  s.messungen = [{ datum: '2027-06-06', bauch_cm: 95 }, { datum: '2027-05-30', bauch_cm: 96 }];
  s.trainings = [kraft('2027-06-07')];
  s.ereignisse = [{ id: 'e', von: '2027-06-01', bis: '2027-06-03', art: 'krank', name: 'Erkältung' }];
  S.state = s;
  const z = trendZeitraum(s, '1m', HEUTE);
  const r = trendReihen(s, z, HEUTE);
  const el = kombiGraph(r, alle, z);
  const text = el.outerHTML;
  assert.doesNotMatch(text, /NaN|undefined|Infinity/);
  assert.equal(el.klasse('trlinie').length, 6);
  assert.deepEqual([el.klasse('trband').length, el.klasse('trflaeche').length, el.klasse('phase').length], [1, 1, 1]);
  assert.match(text, /Ziel Bauch 92 cm/);
  assert.match(text, /Erkältung 01\.06\.–03\.06\./);
  const nurGewicht = kombiGraph(r, ['gewicht'], z);
  assert.equal(nurGewicht.klasse('trlinie').length, 1);
  assert.doesNotMatch(nurGewicht.outerHTML, /Ziel Bauch 92 cm/);
  assert.match(kombiGraph(r, [], z).outerHTML, /mindestens eine Reihe/);
  S.state = stand();
  const l = trendZeitraum(S.state, 'alles', HEUTE);
  assert.match(kombiGraph(trendReihen(S.state, l, HEUTE), alle, l).outerHTML, /Noch keine Werte/);
  S.state = null;
});
