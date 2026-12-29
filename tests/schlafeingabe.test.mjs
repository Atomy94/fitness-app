// Schlafeingabe in Stunden und Minuten, Kennzeichen „von Hand“ / „vom Band“, einheitliche Anzeige „6:39 Std.“
import test from 'node:test';
import assert from 'node:assert/strict';
import { finger } from './dom-nachbau.mjs';
import { stundenMinuten, alsStunden, dauerText, dauerKurz, schlafHerkunft, zurueckgehalten } from '../js/core/schlaf.js';
import { setzeVonHand } from '../js/core/state.js';
import { verarbeite } from '../js/core/import.js';
import { monatsText, monatsPfeil } from '../js/core/monate.js';
import { checkinZeilen, wochenWerte } from '../js/core/checkin.js';
import { stand } from './hilfe.mjs';

const { S } = await import('../js/store.js');
const { dauerFeld, diagramm } = await import('../js/ui/dom.js');
const { schlafKarte } = await import('../js/ui/schlaf.js');
const { wertText } = await import('../js/ui/vorschau.js');
const D = '2026-11-16';
const auto = (s, werte) => verarbeite(s, [{ typ: 'tag', datum: D, index: 0, ...werte }], { auto: true }).state;

test('6,65 → 6 Std. 39 Min.; jede Minute von 0:00 bis 14:59 übersteht Speichern und Lesen', () => {
  assert.deepEqual(stundenMinuten(6.65), { std: 6, min: 39 });
  assert.deepEqual(stundenMinuten(6.999), { std: 7, min: 0 }); // nie 6:60
  assert.equal(stundenMinuten(null), null);
  for (let m = 0; m < 900; m++) assert.deepEqual(stundenMinuten(alsStunden(Math.floor(m / 60), m % 60)), { std: Math.floor(m / 60), min: m % 60 });
  assert.deepEqual([alsStunden(6, 39), dauerText(6.65), dauerKurz(6.65), dauerText(undefined)], [6.65, '6:39 Std.', '6:39', '–']);
});

test('Zwei Felder: vorbefüllt, speichern dezimal, ungültige Werte nicht', () => {
  const werte = [];
  const f = dauerFeld({ label: 'Geschlafen', wert: 6.65, onChange: (w) => werte.push(w) });
  const felder = f.alle((k) => k.tag === 'input');
  for (const i of felder) i.classList = { toggle: (n, an) => { i.falsch = an; } };
  const [std, min] = felder;
  assert.deepEqual([std.value, min.value, std.attrs.inputmode, min.attrs.inputmode], ['6', '39', 'numeric', 'numeric']);
  const tippe = (feld, w) => { feld.value = w; feld.hoerer.change(); };
  tippe(std, '7'); tippe(min, '5'); tippe(min, '');
  assert.deepEqual(werte, [7.65, 7.08, 7]);
  tippe(min, '60'); assert.equal(min.falsch, true);
  tippe(min, '30'); tippe(std, '15'); assert.equal(std.falsch, true);
  tippe(std, '6,5');
  assert.deepEqual(werte, [7.65, 7.08, 7, 7.5]);
  tippe(std, ''); tippe(min, '');
  assert.deepEqual(werte.slice(4), [0.5, null]);
});

test('Herkunft: von Hand, vom Band, Summe der Phasen, unbekannt', () => {
  const s = stand();
  assert.equal(schlafHerkunft(s, D), null);
  s.tage[D] = { datum: D, schlaf_h: 7 };
  assert.equal(schlafHerkunft(s, D), null);
  setzeVonHand(s, D, 'schlaf_h', 6.65);
  assert.equal(schlafHerkunft(s, D), 'hand');
  const mitBand = auto(s, { schlaf_h: 7.2, schlaf_tief_min: 60, schlaf_leicht_min: 300 });
  assert.deepEqual([schlafHerkunft(mitBand, D), mitBand.tage[D].schlaf_h], ['hand', 6.65]); // Hand schlägt Automatik
  setzeVonHand(mitBand, D, 'schlaf_h', null);
  assert.equal(schlafHerkunft(mitBand, D), 'band');
  assert.equal(schlafHerkunft(auto(stand(), { schlaf_h: 7.2 }), D), 'band');
});

test('Zurückgehaltener Bandwert: neuester Eintrag des Protokolls für diesen Tag', () => {
  const g = (datum, wert, feld = 'schlaf_h') => ({ datum, geschuetzt: [{ feld, wert: 6, import: wert }] });
  assert.equal(zurueckgehalten([{ datum: D }, g('2026-11-15', 5), g(D, 8000, 'schritte'), g(D, 7.2), g(D, 7.1)], D), 7.2);
  assert.equal(zurueckgehalten(undefined, D), null);
});

test('Karte: Überschrift „Geschlafen“, Kennzeichen, kein alter Hinweistext', () => {
  S.state = stand(); S.modus = 'demo';
  const html = () => schlafKarte(D, () => {}).outerHTML;
  setzeVonHand(S.state, D, 'schlaf_h', 6.65);
  assert.match(html(), />6:39 Std\.<button[^>]*>von Hand<\/button>/);
  assert.match(html(), /<span>Geschlafen<\/span>/);
  assert.doesNotMatch(html(), /ca\.|Schätzwert|vom Band</);
  S.state = auto(stand(), { schlaf_h: 7.2 });
  assert.match(html(), />7:12 Std\.<span class="herkunft">vom Band<\/span>/);
});

test('Einheitlich „6:39 Std.“: Import-Vorschau, Monatsvergleich, Check-in, Graph', () => {
  assert.deepEqual([wertText(6.65, 'schlaf_h'), wertText(6.65, 'salz_g')], ['6:39 Std.', '6,65']);
  assert.equal(monatsText('schlaf', { schlaf: 6.65 }), '6:39 Std.');
  const ziele = { schlaf: [7.5, Infinity] };
  assert.equal(monatsPfeil('schlaf', { schlaf: 6.65, ziele }, { schlaf: 6.62 }).pfeil, '↑'); // 6:39 gegen 6:37
  assert.equal(monatsPfeil('schlaf', { schlaf: 6.651, ziele }, { schlaf: 6.649 }), null);
  const s = stand();
  s.tage[D] = { datum: D, schlaf_h: 6.65 };
  assert.equal(checkinZeilen(wochenWerte(s, D, D)).find(([n]) => n === 'Schlaf Ø')[1], '6:39 Std.');
  const g = diagramm({ zahlText: dauerKurz, ablesen: { einheit: 'Std.' }, serien: [{ name: 'Nächte', klasse: 'c1', punkte: [{ x: D, y: 6.65 }, { x: '2026-11-17', y: 7.5 }] }] });
  assert.match(g.outerHTML, />7:05<\/text>/);
  assert.doesNotMatch(g.outerHTML, />\d,\d/);
  assert.match(finger(g.alle((k) => k.tag === 'svg')[0], [[80, 100], [40, 100]], { ende: false }).karte.outerHTML, /6:39 Std\./);
});
