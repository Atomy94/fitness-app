// Muskelkarte: jede Fläche vorhanden, richtige Ansicht, Einfärbung, Legende, Textbeschreibung, Farben in beiden Darstellungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom-nachbau.mjs';
import { MUSKELN } from '../js/core/uebungsinfo.js';
import { KOERPER, ANSICHTEN, muskelBeschreibung } from '../js/core/muskelflaechen.js';

const { muskelKarte } = await import('../js/ui/muskelkarte.js');
const [vorne, hinten] = ANSICHTEN.map((a) => a.muskeln);
const info = (haupt, hilf = []) => ({ muskeln_haupt: haupt, muskeln_hilf: hilf });

test('Jeder Muskel der festen Liste hat eine eigene Fläche, sonst gibt es keine', () => {
  const da = new Set(ANSICHTEN.flatMap((a) => Object.keys(a.muskeln)));
  assert.deepEqual([...da].sort(), [...MUSKELN].sort());
  const formen = ANSICHTEN.flatMap((a) => Object.values(a.muskeln));
  assert.equal(new Set(formen).size, formen.length);
});

test('Muskeln liegen in der richtigen Ansicht', () => {
  for (const m of ['Brust', 'Bizeps', 'vordere Schulter', 'gerade Bauchmuskeln', 'seitliche Bauchmuskeln', 'Quadrizeps', 'Hüftbeuger', 'Adduktoren']) assert.ok(vorne[m] && !hinten[m], m);
  for (const m of ['Latissimus', 'Gesäß', 'Trizeps', 'hintere Schulter', 'oberer Rücken', 'unterer Rücken', 'hintere Oberschenkel', 'Abduktoren']) assert.ok(hinten[m] && !vorne[m], m);
});

test('Alle Flächen liegen in ihrer Körperhälfte und im Bild', () => {
  for (const d of [KOERPER, ...ANSICHTEN.flatMap((a) => Object.values(a.muskeln))]) {
    assert.match(d, /^M[\d. CLMZ]+Z$/);
    const z = d.match(/[\d.]+/g).map(Number);
    z.forEach((v, i) => assert.ok(i % 2 ? v >= 6 && v <= 398 : v >= 0 && v <= 77, `${v} in ${d.slice(0, 30)}`));
  }
});

test('Einfärbung: Haupt, Hilf und Rest, auf beiden Körperseiten', () => {
  const k = muskelKarte(info(['Latissimus'], ['Bizeps', 'Trapez']));
  const flaechen = (m) => k.alle((x) => x.attrs['data-muskel'] === m).map((x) => x.attrs.class);
  assert.deepEqual(flaechen('Latissimus'), ['mk-muskel haupt', 'mk-muskel haupt']);
  assert.deepEqual(flaechen('Bizeps'), ['mk-muskel hilf', 'mk-muskel hilf']);
  assert.deepEqual(flaechen('Trapez'), Array(4).fill('mk-muskel hilf')); // vorne und hinten
  assert.deepEqual(flaechen('Waden'), Array(4).fill('mk-muskel'));
});

test('Textbeschreibung und Legende; ohne Muskeln keine Karte', () => {
  const k = muskelKarte(info(['Latissimus'], ['Bizeps', 'Unterarme']));
  const svg = k.alle((x) => x.tag === 'svg')[0];
  assert.deepEqual([svg.attrs.role, svg.attrs['aria-label']], ['img', 'Hauptmuskeln: Latissimus. Hilfsmuskeln: Bizeps, Unterarme.']);
  assert.match(k.outerHTML, /Hauptmuskeln<\/span>.*Hilfsmuskeln<\/span>/);
  assert.equal(muskelBeschreibung(info(['Waden'])), 'Hauptmuskeln: Waden.');
  assert.doesNotMatch(muskelKarte(info(['Waden'])).outerHTML, /Hilfsmuskeln/);
  assert.equal(muskelKarte(info([])), null);
  assert.equal(muskelKarte(null), null);
});

test('Farben: Hauptmuskel #F87171, Hilfsmuskel 40 %, dunkel und hell festgelegt', () => {
  const css = readFileSync('css/app.css', 'utf8');
  assert.equal(css.match(/--muskel: #F87171;/g).length, 2);
  assert.match(css, /\.mk-muskel\.hilf \{ fill: color-mix\(in srgb, var\(--muskel\) 40%/);
});
