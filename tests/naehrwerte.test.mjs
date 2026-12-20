import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagBewertung, naehrwerte, NAEHRWERTE } from '../js/core/bewertung.js';
import { wochenWerte, checkinZeilen, checkinJson } from '../js/core/checkin.js';
import { stand, MO, DI, SPAETER } from './hilfe.mjs';

// Erfundene Werte.
const alle = { kcal: 2300, fett_g: 60, ges_fett_g: 20, kh_g: 250, zucker_g: 40, ballaststoffe_g: 32, eiweiss_g: 160, salz_g: 5 };

test('8 Nährwerte in fester Reihenfolge, fehlende als null', () => {
  const st = stand();
  st.tage[MO] = { datum: MO, kcal: 2300, eiweiss_g: 160 };
  const n = naehrwerte(tagBewertung(st, MO, SPAETER));
  assert.deepEqual(n.map((x) => x.name), ['Kalorien', 'Fett', 'Gesättigte Fette', 'Kohlenhydrate', 'Zucker', 'Ballaststoffe', 'Eiweiß', 'Salz']);
  assert.equal(NAEHRWERTE.length, 8);
  assert.equal(n.find((x) => x.feld === 'salz_g').wert, null);
  assert.equal(n.find((x) => x.feld === 'salz_g').status, 'leer');
  assert.equal(n.find((x) => x.feld === 'kh_g').status, null); // kein Ziel
});

test('Fett, Salz und Eiweiß-Obergrenze: eigene Farben, Bereich Ernährung bleibt unberührt', () => {
  const st = stand();
  st.tage[MO] = { datum: MO, ...alle };
  let b = tagBewertung(st, MO, SPAETER);
  const s = (feld) => naehrwerte(b).find((x) => x.feld === feld);
  assert.equal(s('fett_g').status, 'gruen');
  assert.equal(s('salz_g').status, 'gruen');
  assert.equal(s('eiweiss_g').status, 'gruen');
  assert.equal(b.ernaehrung, 'gruen');

  st.tage[MO] = { datum: MO, ...alle, fett_g: 50, salz_g: 6.5, eiweiss_g: 190 };
  b = tagBewertung(st, MO, SPAETER);
  assert.equal(s('fett_g').status, 'gelb'); // unter 55
  assert.equal(s('salz_g').status, 'gelb'); // bis 7
  assert.equal(s('eiweiss_g').status, 'gelb');
  assert.equal(s('eiweiss_g').hinweis, 'über Obergrenze');
  assert.equal(b.eiweiss, 'gruen');
  assert.equal(b.ernaehrung, 'gruen'); // keine Auswirkung

  st.tage[MO] = { datum: MO, ...alle, fett_g: 80, salz_g: 7.5 };
  b = tagBewertung(st, MO, SPAETER);
  assert.equal(s('fett_g').status, 'gelb');
  assert.equal(s('salz_g').status, 'rot');
  assert.equal(b.ernaehrung, 'gruen');
  assert.equal(s('salz_g').ziel, 'grün bis 6 g');

  // geänderte Grenze gilt erst ab gueltig_ab
  st.ziele.push({ id: 'x', schluessel: 'salz_max', gueltig_ab: DI, wert: 8 });
  st.tage[DI] = { datum: DI, ...alle, salz_g: 7.5 };
  assert.equal(naehrwerte(tagBewertung(st, DI, SPAETER)).find((x) => x.feld === 'salz_g').status, 'gruen');
  assert.equal(naehrwerte(tagBewertung(st, MO, SPAETER)).find((x) => x.feld === 'salz_g').status, 'rot');
});

test('Wochen-Check-in: Ø aller 8 Nährwerte', () => {
  const st = stand();
  st.tage[MO] = { datum: MO, ...alle };
  st.tage[DI] = { datum: DI, ...alle, fett_g: 70, salz_g: 7, zucker_g: 30 };
  const w = wochenWerte(st, MO, SPAETER);
  const z = Object.fromEntries(checkinZeilen(w));
  assert.equal(z['Fett Ø'], '65 g');
  assert.equal(z['Salz Ø'], '6 g');
  assert.equal(z['Zucker Ø'], '35 g');
  assert.equal(z['Kohlenhydrate Ø'], '250 g');
  const namen = checkinZeilen(w).map((x) => x[0]);
  const i = namen.indexOf('Kalorien Ø');
  assert.deepEqual(namen.slice(i, i + 8), ['Kalorien Ø', 'Fett Ø', 'Gesättigte Fette Ø', 'Kohlenhydrate Ø', 'Zucker Ø', 'Ballaststoffe Ø', 'Eiweiß Ø', 'Salz Ø']);
  const j = checkinJson(w);
  assert.equal(j.fett_schnitt_g, 65);
  assert.equal(j.salz_schnitt_g, 6);
  assert.equal(j.kh_schnitt_g, 250);
  assert.equal(j.zucker_schnitt_g, 35);
});
