import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schlafHinweis, SCHLAF_HINWEIS_AB } from '../js/core/schlaf.js';
import { minutenBerlin } from '../js/core/datum.js';
import { stand } from './hilfe.mjs';

// Erfundene Werte. Bedarf Startwert 7,5 Std. → Hinweis unter 7,0 Std. Ø
const HEUTE = '2026-12-10';
const mit = (stunden) => { const s = stand(); stunden.forEach((h, i) => { s.tage[`2026-12-${String(10 - i).padStart(2, '0')}`] = { schlaf_h: h }; }); return s; };

test('Schlaf-Hinweis: ab 21:30, wenn der 7-Tage-Ø mehr als 0,5 Std. unter dem Bedarf liegt', () => {
  const kurz = mit([6, 6.5, 6, 7, 6.5, 6, 6.5]); // Ø 6,36
  assert.equal(schlafHinweis(kurz, HEUTE, SCHLAF_HINWEIS_AB - 1), null);
  const h = schlafHinweis(kurz, HEUTE, SCHLAF_HINWEIS_AB);
  assert.equal(h.naechte, 7);
  assert.equal(h.bedarf, 7.5);
  assert.ok(Math.abs(h.schnitt - 6.357) < 0.01);
  assert.equal(schlafHinweis(mit([7, 7, 7, 7, 7, 7, 7]), HEUTE, 22 * 60), null); // genau 0,5 darunter: kein Hinweis
  assert.equal(schlafHinweis(mit([6, 6]), HEUTE, 22 * 60), null); // zu wenige Nächte
  // eigener Bedarf aus den Zielen (gueltig_ab)
  const s = mit([7, 7, 7]);
  s.ziele.push({ id: 'z1', schluessel: 'schlaf_bedarf_h', gueltig_ab: '2026-12-01', wert: 8 });
  assert.equal(schlafHinweis(s, HEUTE, 22 * 60).bedarf, 8);
});

test('Uhrzeit in Berlin als Minuten', () => {
  assert.equal(minutenBerlin(new Date('2026-12-10T20:30:00Z')), 21 * 60 + 30); // Winterzeit UTC+1
  assert.equal(minutenBerlin(new Date('2026-07-10T20:30:00Z')), 22 * 60 + 30); // Sommerzeit UTC+2
});
