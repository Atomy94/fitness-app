// Design-System: Kontraste, feste Werte nur im Variablen-Block, Regeln für Bewegung und Transparenz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { tagesLage } from '../js/core/lage.js';

const css = readFileSync('css/app.css', 'utf8').replace(/\r/g, '');
const ohneKommentare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const root = ohneKommentare.match(/:root \{([\s\S]*?)\n\}/)[1];
const rest = ohneKommentare.replace(root, '');
const variablen = Object.fromEntries([...root.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const wert = (name) => { const v = variablen[name]; const r = v.match(/^var\(--([\w-]+)\)$/); return r ? wert(r[1]) : v; };
function farbe(text) {
  if (text.startsWith('#')) return [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)).concat(1);
  return text.match(/[\d.]+/g).map(Number);
}
const ueber = (vorn, hinten) => [0, 1, 2].map((i) => vorn[i] * vorn[3] + hinten[i] * (1 - vorn[3])).concat(1);
const hell = (f) => { const [r, g, b] = f.slice(0, 3).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const kontrast = (a, b) => { const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const bg = farbe(wert('bg'));
const glas = ueber(farbe(wert('glas')), bg);
const flaechen = { bg, glas, feldAufGlas: ueber(farbe(wert('feld')), glas), fest: farbe(wert('fest')), fest2: farbe(wert('fest2')) };

test('Text und gedämpfter Text haben überall mindestens 4,5:1 Kontrast', () => {
  for (const t of ['text', 'text2', 'akzent-hell', 'gruen', 'gelb', 'rot', 'blau', 'flamme', 'rekord']) {
    for (const [name, f] of Object.entries(flaechen)) assert.ok(kontrast(farbe(wert(t)), f) >= 4.5, `${t} auf ${name}: ${kontrast(farbe(wert(t)), f).toFixed(2)}`);
  }
});

test('Gedämpfter Text bleibt auch auf dem Lichtschein lesbar', () => {
  for (const s of ['gruen', 'gelb', 'rot']) {
    const schein = ueber([...farbe(wert(s)).slice(0, 3), Number(wert('schein-staerke'))], bg);
    const karte = ueber(farbe(wert('glas')), schein);
    assert.ok(kontrast(farbe(wert('text2')), schein) >= 4.5, `text2 auf Schein ${s}: ${kontrast(farbe(wert('text2')), schein).toFixed(2)}`);
    assert.ok(kontrast(farbe(wert('text')), karte) >= 4.5);
    assert.ok(kontrast(farbe(wert('text2')), karte) >= 4.5, `text2 auf Glas über Schein ${s}: ${kontrast(farbe(wert('text2')), karte).toFixed(2)}`);
  }
});

test('Text auf farbigen Knöpfen, Punkten und Hinweisen ist lesbar', () => {
  for (const f of ['akzent', 'gruen', 'gelb', 'rot', 'grau', 'text']) assert.ok(kontrast(farbe(wert('auf-hell')), farbe(wert(f))) >= 4.5, f);
  for (const f of ['gruen-bg', 'gelb-bg', 'rot-bg', 'grau-bg']) assert.ok(kontrast(farbe(wert('text')), ueber(farbe(wert(f)), glas)) >= 4.5, f);
});

test('Farben und Schriftgrößen stehen nur im Variablen-Block', () => {
  assert.deepEqual(rest.match(/#[0-9a-f]{3,8}\b(?=[;,\s)])/gi) || [], [], 'feste Farben im CSS');
  assert.deepEqual(rest.match(/rgba?\([^)]*\)/g) || [], []);
  assert.deepEqual(rest.match(/font-size:(?!\s*(?:var|calc\(var|inherit))[^;}]+/g) || [], []);
  assert.deepEqual(rest.match(/prefers-color-scheme/g) || [], []);
});

test('Abstände kommen aus dem Raster (nur 1–2 px und optische Korrekturen ausgenommen)', () => {
  const fest = [...rest.matchAll(/(?:^|[\s;{])((?:margin|padding|gap|row-gap|column-gap)(?:-\w+)?):\s*([^;}]+)/g)]
    .filter(([, , w]) => [...w.matchAll(/(\d+)px/g)].some((m) => Number(m[1]) > 2))
    .map(([, n, w]) => `${n}: ${w}`).filter((x) => !x.includes('var(--unten) + 96px'));
  assert.deepEqual(fest, []);
});

test('Keine Schrift unter 11 px', () => {
  for (const [n, v] of Object.entries(variablen)) if (n.startsWith('t-')) assert.ok(parseInt(v, 10) >= 11, n);
});

test('Jede benutzte CSS-Variable ist angelegt', () => {
  const lokal = new Set([...rest.matchAll(/--([\w-]+):/g)].map((m) => m[1]));
  for (const [, n] of ohneKommentare.matchAll(/var\(--([\w-]+)/g)) assert.ok(n in variablen || lokal.has(n), `--${n} fehlt`);
});

test('Bildschirme enthalten keine festen Farben, Abstände oder Schriftgrößen', () => {
  for (const d of readdirSync('js/ui')) {
    const t = readFileSync(`js/ui/${d}`, 'utf8');
    for (const m of t.matchAll(/style:\s*(['"`])([\s\S]*?)\1/g)) assert.match(m[2], /^(width:\$\{|grid-template-columns: ?repeat\(\$\{)/, `${d}: ${m[2]}`);
    assert.doesNotMatch(t, /['"`:]\s*#[0-9a-f]{6}\b/i, d);
  }
});

test('Transparenz und Bewegung reduzieren sind berücksichtigt', () => {
  assert.match(css, /prefers-reduced-transparency: reduce/);
  assert.match(css, /@supports not \(\(backdrop-filter/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.equal(wert('fest'), '#1A1D22');
});

test('Tageslage: halber Tag ist auf Kurs, erst über dem grünen Bereich knapp bzw. drüber', () => {
  const z = { ziel: 2200, min: 2100, max: 2450, gelbMin: 1950, gelbMax: 2650 };
  assert.equal(tagesLage(undefined, z).status, 'offen');
  assert.equal(tagesLage(600, z).text, 'Auf Kurs');
  assert.equal(tagesLage(2450, z).text, 'Auf Kurs');
  assert.equal(tagesLage(2451, z).text, 'Knapp');
  assert.equal(tagesLage(2651, z).text, 'Drüber');
});
