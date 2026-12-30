// Fenster und Tastatur: freier Bereich, Anmelden/Abmelden, Suchfelder ohne Kontakt-Leiste. Maße wie auf einem iPhone (erfunden).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom-nachbau.mjs';
import { tastaturMasse } from '../js/core/tastatur.js';

const lies = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Tastatur: freier Bereich, auch wenn iOS die Ansicht verschiebt', () => {
  assert.deepEqual(tastaturMasse({ height: 476, offsetTop: 0, scale: 1 }, 812), { tastatur: 336, sichtbar: 476 });
  assert.deepEqual(tastaturMasse({ height: 476, offsetTop: 100, scale: 1 }, 812), { tastatur: 236, sichtbar: 476 });
  assert.deepEqual(tastaturMasse({ height: 476, offsetTop: 340, scale: 1 }, 812), { tastatur: 0, sichtbar: 476 });
});

test('Keine Tastatur: volle Höhe, nur Browserleiste, vergrößerte Ansicht, ohne visualViewport', () => {
  assert.equal(tastaturMasse({ height: 812, offsetTop: 0, scale: 1 }, 812), null);
  assert.equal(tastaturMasse({ height: 740, offsetTop: 24, scale: 1 }, 812), null);
  assert.equal(tastaturMasse({ height: 406, offsetTop: 0, scale: 2 }, 812), null);
  assert.equal(tastaturMasse(undefined, 812), null);
});

test('sheet() folgt der Tastatur, kehrt zurück und meldet sich beim Schließen ab', async () => {
  const K = Object.getPrototypeOf(document.createElement('i'));
  Object.assign(K, { showModal() { this.open = true; }, close() { this.open = false; this.hoerer.close(); }, contains: () => false });
  const klassen = new Set();
  Object.defineProperty(K, 'classList', { configurable: true, get: () => ({ add: (k) => klassen.add(k), contains: (k) => klassen.has(k), toggle: (k, an) => (an ? klassen.add(k) : klassen.delete(k)) }) });
  const werte = {};
  Object.defineProperty(K, 'style', { configurable: true, get: () => ({ setProperty: (k, v) => { werte[k] = v; } }), set() {} });
  document.documentElement = { clientHeight: 812 };
  const hoerer = {};
  window.addEventListener ||= () => {}; window.removeEventListener ||= () => {};
  window.matchMedia = () => ({ matches: true });
  window.visualViewport = { height: 812, offsetTop: 0, scale: 1, addEventListener: (n, f) => { hoerer[n] = f; }, removeEventListener: (n, f) => { if (hoerer[n] === f) delete hoerer[n]; } };
  const { sheet } = await import('../js/ui/bausteine.js');
  const f = sheet({ titel: 'Test', inhalt: [] });
  assert.equal(klassen.has('tastatur'), false);
  window.visualViewport.height = 476; hoerer.resize();
  assert.equal(klassen.has('tastatur'), true);
  assert.deepEqual(werte, { '--tastatur-hoehe': '336px', '--sichtbar-hoehe': '476px' });
  window.visualViewport.offsetTop = 60; hoerer.scroll();
  assert.equal(werte['--tastatur-hoehe'], '276px');
  Object.assign(window.visualViewport, { height: 812, offsetTop: 0 }); hoerer.resize();
  assert.equal(klassen.has('tastatur'), false);
  f.zu();
  assert.deepEqual(hoerer, {});
});

test('Suchfelder: Typ, Name und Platzhalter klingen nicht nach einem Kontakt', () => {
  for (const [datei, name] of [['js/ui/lebensmittel.js', 'lebensmittelsuche'], ['js/ui/scannen.js', 'barcodesuche']]) {
    const feld = lies(datei).split('\n').find((z) => z.includes(`name: '${name}'`));
    assert.match(feld, /type: 'search'/);
    assert.match(feld, /autocomplete: 'off', autocorrect: 'off', spellcheck: 'false'/);
    assert.doesNotMatch(feld.match(/placeholder: '([^']*)'/)[1], /name|adresse|mail/i);
  }
});
