// Darstellung: Dunkel (Standard), Hell, Wie iPhone (js/thema.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync('js/thema.js', 'utf8');
/** Startet das Skript wie im <head>; speicher = localStorage, der einen Neustart überlebt */
function starte({ speicher = {}, iphoneHell = false, gesperrt = false } = {}) {
  const attr = {}, metas = { 'theme-color': {}, 'color-scheme': {} }, hoerer = {};
  const system = { matches: iphoneHell, addEventListener: (_, f) => { hoerer.system = f; } };
  const ctx = {
    matchMedia: () => system,
    localStorage: { getItem: (k) => { if (gesperrt) throw new Error(); return speicher[k] ?? null; }, setItem: (k, v) => { if (gesperrt) throw new Error(); speicher[k] = v; } },
    document: { documentElement: { setAttribute: (k, v) => { attr[k] = v; } }, addEventListener: (n, f) => { hoerer[n] = f; },
      querySelector: (q) => { const m = metas[q.match(/name="(.+)"/)[1]]; return { setAttribute: (_, v) => { m.wert = v; } }; } },
  };
  vm.runInNewContext(code, ctx);
  return { thema: ctx.thema, system, hoerer, speicher, sicht: () => attr['data-thema'], farbe: () => metas['theme-color'].wert };
}

test('Ohne Wahl dunkel, auch wenn das iPhone hell ist; Unsinn im Speicher ebenso', () => {
  const a = starte({ iphoneHell: true });
  assert.deepEqual([a.thema.lese(), a.sicht(), a.farbe()], ['dunkel', 'dunkel', '#0B0D10']);
  assert.equal(starte({ speicher: { 'fitness-darstellung': 'x' } }).sicht(), 'dunkel');
});

test('Hell gilt sofort und nach dem Neustart, unabhängig vom iPhone', () => {
  const a = starte();
  a.thema.setze('hell');
  assert.equal(a.sicht(), 'hell');
  const b = starte({ speicher: a.speicher });
  assert.deepEqual([b.sicht(), b.farbe()], ['hell', '#EEF1F5']);
  b.system.matches = false; b.hoerer.system();
  assert.equal(b.sicht(), 'hell');
});

test('Wie iPhone folgt dem System, auch nach einem Wechsel im Hintergrund', () => {
  const a = starte({ speicher: { 'fitness-darstellung': 'iphone' }, iphoneHell: true });
  assert.equal(a.sicht(), 'hell');
  a.system.matches = false; a.hoerer.system();
  assert.equal(a.sicht(), 'dunkel');
  a.system.matches = true; a.hoerer.visibilitychange();
  assert.equal(a.sicht(), 'hell');
});

test('Ohne Speicherzugriff gilt die Wahl bis zum Schließen', () => {
  const a = starte({ gesperrt: true });
  a.thema.setze('hell');
  assert.deepEqual([a.thema.lese(), a.sicht()], ['hell', 'hell']);
});

test('Das Skript steht vor den Farben und blockiert; Farben der Browserleiste wie --bg', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /<script src="\.\/js\/thema\.js"><\/script>\s*<link rel="stylesheet"/);
  const css = readFileSync('css/app.css', 'utf8');
  assert.deepEqual([...css.matchAll(/--bg: (#\w+)/g)].map((m) => m[1]), ['#0B0D10', '#EEF1F5']);
  assert.match(code, /dunkel: '#0B0D10', hell: '#EEF1F5'/);
});
