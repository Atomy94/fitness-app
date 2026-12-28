// Bildschirm "Heute": große Zahl der Hauptkarte, Gewichtskarte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kcalRest, laufendeBereiche } from '../js/core/lage.js';
import { gewichtKurz } from '../js/core/gewicht.js';
import { plusTage } from '../js/core/datum.js';
import { tagBewertung } from '../js/core/bewertung.js';
import { stand } from './hilfe.mjs';

const z = { ziel: 2200, min: 2100, max: 2450, gelbMin: 1950, gelbMax: 2650 };

test('kcal übrig rechnet bis zum Tagesziel, nicht bis zur Obergrenze', () => {
  assert.deepEqual(kcalRest(1330, z), { zahl: '870', text: 'kcal übrig · 1.330 von 2.200', status: null });
  assert.equal(kcalRest(2200, z).zahl, '0');
  assert.equal(kcalRest(undefined, z).zahl, '2.200');
});

test('Über dem Ziel: +X in Gelb, über dem gelben Bereich in Rot', () => {
  assert.deepEqual(kcalRest(2300, z), { zahl: '+100', text: 'kcal drüber · 2.300 von 2.200', status: 'gelb' });
  assert.equal(kcalRest(2650, z).status, 'gelb');
  assert.equal(kcalRest(2700, z).status, 'rot');
});

test('Gewicht: 7-Tage-Schnitt, Veränderung zur Vorwoche, nur die letzten 4 Wochen', () => {
  const s = stand();
  s.tage = {};
  const d = '2026-12-28';
  assert.equal(gewichtKurz(s, d), null);
  for (let i = 0; i < 40; i++) { const t = plusTage(d, -i); s.tage[t] = { datum: t, gewicht_kg: i < 7 ? 90 : 91 }; }
  s.tage['2026-12-30'] = { datum: '2026-12-30', gewicht_kg: 50 }; // Zukunft zählt nicht
  const g = gewichtKurz(s, d);
  assert.equal(g.wert, 90);
  assert.equal(g.diff, -1);
  assert.equal(g.punkte.length, 28);
  s.tage = { [d]: { datum: d, gewicht_kg: 90 } };
  assert.equal(gewichtKurz(s, d).diff, null);
});

test('Heute ist Unfertiges offen statt verfehlt; die Bewertung selbst bleibt gleich', () => {
  const s = stand();
  const d = '2026-12-08';
  s.tage[d] = { datum: d, kcal: 1330, eiweiss_g: 104, schritte: 5240 };
  const b = tagBewertung(s, d, d);
  assert.equal(b.ernaehrung, 'rot'); // unverändert
  assert.equal(laufendeBereiche(b).ernaehrung, 'offen');
  assert.equal(laufendeBereiche(b).schritte, 'offen');
  s.tage[d] = { datum: d, kcal: 3000, eiweiss_g: 170, schritte: 20000 };
  const c = laufendeBereiche(tagBewertung(s, d, d));
  assert.deepEqual([c.ernaehrung, c.schritte], ['rot', 'gruen']);
});
