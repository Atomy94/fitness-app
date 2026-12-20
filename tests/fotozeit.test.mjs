import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotoUhrzeit, tageszeit, tageszeitHinweis, fotosFaellig, fotoIntervall, morgenUrlaub } from '../js/core/fotos.js';

// Erfundene Werte.
test('Tageszeit: vor 11 Uhr morgens, sonst abends; Uhrzeit aus dem Feld oder aus "erstellt" am selben Tag', () => {
  assert.equal(tageszeit({ datum: '2026-12-06', uhrzeit: '07:45' }), 'morgens');
  assert.equal(tageszeit({ datum: '2026-12-06', uhrzeit: '10:59' }), 'morgens');
  assert.equal(tageszeit({ datum: '2026-12-06', uhrzeit: '11:00' }), 'abends');
  // ältere Fotos: erstellt 2026-12-06 06:30 UTC = 07:30 Berlin
  assert.equal(fotoUhrzeit({ datum: '2026-12-06', erstellt: '2026-12-06T06:30:00.000Z' }), '07:30');
  assert.equal(tageszeit({ datum: '2026-12-06', erstellt: '2026-12-06T19:00:00.000Z' }), 'abends');
  // nachgetragen (erstellt an einem anderen Tag) oder ohne Angabe: unbekannt
  assert.equal(tageszeit({ datum: '2026-12-01', erstellt: '2026-12-06T06:30:00.000Z' }), null);
  assert.equal(tageszeit({ datum: '2026-12-01' }), null);
});

test('Vergleich: Hinweis nur bei unterschiedlicher, bekannter Tageszeit', () => {
  const m = { datum: '2026-11-01', uhrzeit: '07:00' }, a = { datum: '2026-12-01', uhrzeit: '20:15' };
  assert.equal(tageszeitHinweis(m, a), 'Unterschiedliche Tageszeit – morgens wirkt der Bauch flacher.');
  assert.equal(tageszeitHinweis(m, { datum: '2026-12-01', uhrzeit: '08:00' }), null);
  assert.equal(tageszeitHinweis(m, { datum: '2026-12-01' }), null);
});

test('Erinnerung: fällig nach dem Intervall (Start 14 Tage) oder ohne Fotos', () => {
  const liste = [{ datum: '2026-11-22' }, { datum: '2026-12-06' }];
  assert.deepEqual(fotosFaellig(liste, '2026-12-19'), { faellig: false, tage: 13, letztes: '2026-12-06' });
  assert.deepEqual(fotosFaellig(liste, '2026-12-20'), { faellig: true, tage: 14, letztes: '2026-12-06' });
  assert.equal(fotosFaellig(liste, '2026-12-10', 3).faellig, true);
  assert.equal(fotosFaellig([], '2026-12-20').faellig, true);
  assert.equal(fotoIntervall({}), 14);
  assert.equal(fotoIntervall({ fotoIntervallTage: 21 }), 21);
});

test('Letzter Tag vor dem Urlaub', () => {
  const e = { modi: [{ art: 'minimal', von: '2026-12-21', bis: null }, { art: 'urlaub', von: '2026-12-31', bis: '2027-01-10', name: 'Winter' }] };
  assert.equal(morgenUrlaub(e, '2026-12-30').name, 'Winter');
  assert.equal(morgenUrlaub(e, '2026-12-29'), null);
  assert.equal(morgenUrlaub(e, '2026-12-20'), null); // Minimalversion zählt nicht
});
