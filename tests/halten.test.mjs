// Halte-Timer (Seitstütz usw.) und eigene Fenster statt der Systemmeldungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { haltenStand, haltenZeiten, haltenErgebnis, jeSeite, VORLAUF_SEK } from '../js/core/halten.js';

const nach = (sek) => haltenStand(1000, 40, 1000 + (VORLAUF_SEK + sek) * 1000);

test('Vorlauf zählt herunter, danach die Haltezeit bis zum Ziel', () => {
  assert.deepEqual(haltenStand(1000, 40, 1000), { phase: 'bereit', zahl: '5', sek: 0, anteil: 0 });
  assert.equal(nach(-0.5).zahl, '1');
  assert.deepEqual(nach(0), { phase: 'halten', zahl: '40', sek: 0, anteil: 0 });
  assert.deepEqual(nach(30), { phase: 'halten', zahl: '10', sek: 30, anteil: 0.75 });
});

test('Nach dem Ziel läuft die Zeit weiter und zählt mit', () => {
  assert.deepEqual(nach(40), { phase: 'ziel', zahl: '+0', sek: 40, anteil: 1 });
  assert.deepEqual(nach(52.7), { phase: 'ziel', zahl: '+12', sek: 52, anteil: 1 });
  assert.deepEqual(haltenZeiten(0, 40), { beginn: 5000, ziel: 45000 });
});

test('Je Seite: Seitstütz wird erkannt, eingetragen wird die kürzere Seite', () => {
  assert.equal(jeSeite({ name: 'Seitstütz' }), true);
  assert.equal(jeSeite({ name: 'Halten', planNotiz: '30 Sek. je Seite' }), true);
  assert.equal(jeSeite({ name: 'Unterarmstütz', planNotiz: 'Ziel 60 s' }), false);
  assert.equal(haltenErgebnis([42, 35]), 35);
  assert.equal(haltenErgebnis([42]), 42);
});

test('Keine Systemmeldungen mehr (confirm, alert, prompt)', () => {
  const ordner = new URL('../js/ui/', import.meta.url);
  for (const f of readdirSync(ordner)) assert.doesNotMatch(readFileSync(new URL(f, ordner), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /(^|[^.\w])(confirm|alert|prompt)\(/m, f);
});
