// Unglaubwürdige Salzwerte im Import: Hinweis in Vorschau und Protokoll, übernommen wird trotzdem
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom-nachbau.mjs';
import { leseImport, verarbeite, salzHinweis, KOPF } from '../js/core/import.js';
import { verarbeiteEingang } from '../js/core/eingang.js';
import { setzeVonHand } from '../js/core/state.js';
import { stand } from './hilfe.mjs';

const D = '2026-11-16';
const block = (werte) => `${KOPF}\n${JSON.stringify({ eintraege: [{ typ: 'tag', datum: D, ...werte }] })}`;
const posten = (werte, s = stand(), auto = false) => { const r = verarbeite(s, leseImport(block(werte)).eintraege, { auto }); return { p: r.posten[0], state: r.state }; };

test('Grenzen: unter 0,5 g und über 30 g auffällig, dazwischen und ohne Wert nicht', () => {
  for (const g of [0, 0.0123, 0.49, 30.1, 99]) assert.ok(salzHinweis(g), String(g));
  for (const g of [0.5, 3, 8, 30, undefined, null]) assert.equal(salzHinweis(g), null, String(g));
  assert.match(salzHinweis(0.0123), /^0,0123 g Salz .*wenig/);
  assert.match(salzHinweis(45), /^45 g Salz .*viel/);
});

test('Vorschau: Hinweis am Tag, der Wert bleibt unverändert und wird übernommen', () => {
  const { p, state } = posten({ kcal: 2000, salz_g: 0.0123 });
  assert.equal(p.auffaellig.length, 1);
  assert.equal(state.tage[D].salz_g, 0.0123); // nichts umrechnen: die Einheit ist nicht das Problem
  assert.equal(posten({ kcal: 2000, salz_g: 5 }).p.auffaellig, undefined);
  assert.equal(posten({ kcal: 2000 }).p.auffaellig, undefined);
});

test('Von Hand eingetragenes Salz bleibt beim Auto-Import: kein Hinweis zum verworfenen Wert', () => {
  const s = stand();
  setzeVonHand(s, D, 'salz_g', 5);
  const { p, state } = posten({ salz_g: 0.01 }, s, true);
  assert.deepEqual([p.auffaellig, state.tage[D].salz_g, p.geschuetzt.length], [undefined, 5, 1]);
});

test('Ohne Vorschau steht der Hinweis im Protokoll', async () => {
  const pfad = '/eingang/import-auto-2026-11-16.txt';
  const box = { liste: async (o) => (o === '/eingang' ? [{ name: 'import-auto-2026-11-16.txt', pfad, geaendert: '2026-11-16T19:00:00Z', groesse: 100 }] : []), herunterladen: async () => block({ salz_g: 0.02 }), verschiebe: async () => {} };
  const r = await verarbeiteEingang({ box, state: stand(), autoOhneVorschau: true, jetzt: new Date('2026-11-16T19:46:30Z') });
  assert.equal(r.protokoll[0].art, 'uebernommen');
  assert.match(r.protokoll[0].auffaellig[0], /0,02 g Salz/);
});

test('Die Vorschau zeigt „bitte prüfen“', async () => {
  const { vorschauKarte } = await import('../js/ui/vorschau.js');
  const zeige = (salz_g) => vorschauKarte({ ergebnis: leseImport(block({ salz_g })), ersetzen: {}, state: stand() }).outerHTML.replace(/<[^>]+>/g, '');
  assert.match(zeige(0.02), /bitte prüfen 0,02 g Salz/);
  assert.doesNotMatch(zeige(5), /bitte prüfen/);
});
