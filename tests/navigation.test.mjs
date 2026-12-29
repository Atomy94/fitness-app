// Navigation: jeder Bildschirm hat einen Reiter, "Zurück" führt zur Herkunft, alle Bereiche sind erreichbar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { navigation, HEIMAT, REITER, EINSTIEGE, FORTSCHRITT_TEILE, ESSEN_TEILE, teileVon } from '../js/core/navigation.js';
import { laufendeFarbe, naehrZiel } from '../js/core/lage.js';
import { tagBewertung, naehrwerte } from '../js/core/bewertung.js';
import { tagLang } from '../js/core/datum.js';
import { stand } from './hilfe.mjs';

const app = readFileSync('js/ui/bildschirme.js', 'utf8');
const html = readFileSync('index.html', 'utf8');
const ui = readdirSync('js/ui').map((d) => readFileSync(`js/ui/${d}`, 'utf8')).join('\n');

test('Jeder Bildschirm in bildschirme.js gehört zu einem Reiter und umgekehrt', () => {
  const screens = [...app.match(/const SCREENS = \{([\s\S]*?)\};/)[1].matchAll(/^\s+(\w+):/gm)].map((m) => m[1]);
  assert.deepEqual(screens.sort(), Object.keys(HEIMAT).sort());
  for (const r of Object.values(HEIMAT)) assert.ok(REITER.includes(r));
});

test('Die Leiste hat genau 5 Reiter in der richtigen Reihenfolge, jeder mit aria-label', () => {
  const nav = html.match(/<nav id="nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-nav="(\w+)" aria-label="(\w+)"/g)].map((m) => [m[1], m[2]]),
    [['heute', 'Heute'], ['essen', 'Essen'], ['training', 'Training'], ['fortschritt', 'Fortschritt'], ['mehr', 'Mehr']]);
});

test('Alle bisherigen Bereiche sind weiter verlinkt', () => {
  assert.deepEqual(FORTSCHRITT_TEILE.map(([a]) => a), ['trends', 'fortschritt', 'fotos', 'checkin', 'kalender', 'schlaf']);
  assert.deepEqual(ESSEN_TEILE.map(([a]) => a), ['essen', 'rezepte', 'lebensmittel']);
  assert.deepEqual([teileVon('fotos'), teileVon('lebensmittel'), teileVon('mehr')], [FORTSCHRITT_TEILE, ESSEN_TEILE, null]);
  for (const a of ['#rezepte', '#lebensmittel', '#fotos', '#tag/', '#mehr/plan', '#mehr/sicherung', '#mehr/modus', '#training/liste', '#training/cardio/', '#training/nachtrag/', '#training/start/', '#training/einheit/', '#training/uebung/', '#schlaf', '#kalender']) assert.ok(ui.includes(a), a);
});

test('„Zurück“ führt dorthin, wo man herkam; sonst zum üblichen Ziel', () => {
  assert.deepEqual(navigation(['tag', '2026-01-05'], 'kalender', 'heute'), { zurueck: 'heute', reiter: 'heute' });
  assert.deepEqual(navigation(['tag', '2026-01-05'], 'kalender', 'mehr'), { zurueck: 'kalender', reiter: 'fortschritt' });
  assert.deepEqual(navigation(['tag', '2026-01-05'], 'kalender', null), { zurueck: 'kalender', reiter: 'fortschritt' });
  assert.deepEqual(navigation(['rezepte'], undefined, 'mehr'), { zurueck: null, reiter: 'essen' });
  assert.deepEqual(navigation(['mehr', 'plan'], 'mehr', 'training'), { zurueck: 'training', reiter: 'training' });
  // Unterseite eines Rezepts: zurück zur Liste, nicht zur Herkunft
  assert.deepEqual(navigation(['rezepte', 'r1'], 'rezepte', 'essen'), { zurueck: 'rezepte', reiter: 'essen' });
  assert.deepEqual(navigation(['mehr', 'sicherung'], 'mehr', 'heute'), { zurueck: 'mehr', reiter: 'mehr' });
  assert.deepEqual(navigation(['kalender'], undefined, 'kalender'), { zurueck: null, reiter: 'fortschritt' });
  assert.ok(EINSTIEGE.includes('schlaf'));
});

test('Essen heute: Unfertiges ist nicht rot, zu viel schon; Kohlenhydrate und Zucker ohne Ziel', () => {
  const s = stand();
  const d = '2026-12-08';
  s.tage[d] = { datum: d, kcal: 600, eiweiss_g: 40, fett_g: 20, ges_fett_g: 40, ballaststoffe_g: 5, salz_g: 9, kh_g: 50, zucker_g: 10 };
  const b = tagBewertung(s, d, d);
  const farbe = Object.fromEntries(naehrwerte(b).map((n) => [n.feld, laufendeFarbe(n)]));
  assert.deepEqual([farbe.eiweiss_g, farbe.fett_g, farbe.ballaststoffe_g, farbe.ges_fett_g, farbe.salz_g, farbe.kh_g], ['blau', 'gelb', 'gelb', 'rot', 'rot', 'grau']);
  assert.equal(naehrZiel('kh_g', b.ziele), null);
  assert.equal(naehrZiel('kcal', b.ziele).wert, b.ziele.kcal.ziel);
});

test('Langes Datum', () => assert.equal(tagLang('2026-12-28'), 'Montag, 28. Dezember'));
