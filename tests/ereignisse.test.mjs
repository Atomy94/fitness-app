// Ereignisse und Phasen: Logik, Import, stand.md und die Flächen in den Graphen.
import './dom-nachbau.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { phasen, phasenFlaechen, phasenZeit, beschriftungen, ereignisFehler, phasenTage, EREIGNIS_ARTEN, EREIGNIS_FARBEN } from '../js/core/ereignisse.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { ergaenze } from '../js/core/state.js';
import { tagBewertung } from '../js/core/bewertung.js';
import { BEISPIELE } from './graph-beispiele.mjs';
import { stand, START } from './hilfe.mjs';

const { diagramm } = await import('../js/ui/dom.js');
const { funke } = await import('../js/ui/bausteine.js');
const { S } = await import('../js/store.js');
// Die unsichtbare Vorlese-Liste (seit 1.44) steht hinter der Zeichnung und zählt hier nicht mit
const ohneVorlesen = (el) => { el.kinder = el.kinder.filter((k) => k.attrs.class !== 'vorlesen'); return el; };
const kurz = (el) => createHash('sha256').update(el.outerHTML).digest('hex').slice(0, 16);
const HEUTE = '2026-12-28';
const FEST = { id: 'e1', von: '2026-12-24', bis: '2026-12-27', art: 'feiertage', name: 'Weihnachten' };
const mit = (ereignisse, modi = []) => { const s = stand(); s.ereignisse = ereignisse; s.einstellungen.modi = modi; return s; };
const block = (...eintraege) => leseImport(`${KOPF}\n${JSON.stringify({ eintraege })}`);

test('Bestehende Graphen sind ohne Phasen Zeichen für Zeichen unverändert (Stand 1.38.2)', () => {
  const erwartet = ['2761c67604ba4048', 'b898ac6c71e63479', '113b508619701661', '190e35290de0a6ea'];
  for (const state of [null, stand(), mit([{ ...FEST, von: '2025-01-01', bis: '2025-01-05' }])]) {
    S.state = state;
    assert.deepEqual(BEISPIELE.map((b) => kurz(ohneVorlesen(diagramm(b)))), erwartet);
    assert.equal(kurz(funke([{ x: '2026-11-09', y: 1 }, { x: '2026-11-12', y: 3 }], 't')), '80f6695889b20aef');
  }
  assert.match(diagramm({ serien: [{ klasse: 'c1', punkte: [] }] }).outerHTML, /Noch keine Daten/);
});

test('Graph mit Phase: Fläche, Beschriftung, Legende; die Linien bleiben gleich hoch; ausblendbar', () => {
  const graph = { serien: [{ name: 'Test', klasse: 'c1', punkte: [{ x: '2026-12-01', y: 1 }, { x: '2026-12-31', y: 5 }] }] };
  S.state = stand();
  const ohne = diagramm(graph).outerHTML;
  S.state = mit([FEST]);
  const el = diagramm(graph);
  assert.equal(el.klasse('phase').length, 1);
  assert.match(el.klasse('phasentext')[0].outerHTML, /Weihnachten/);
  assert.match(el.klasse('phasenlegende')[0].outerHTML, /Weihnachten 24\.12\.–27\.12\./);
  assert.match(el.klasse('phasenschalter')[0].outerHTML, /Phasen ausblenden/);
  assert.match(el.outerHTML, /viewBox="0 0 340 204"/);
  S.state.einstellungen.phasenAnzeigen = false;
  el.zeichne();
  assert.equal(el.klasse('phase').length, 0);
  assert.match(el.outerHTML, /Phasen einblenden/);
  assert.equal(el.kinder[0].outerHTML, ohne.slice('<div class="diagramm">'.length).split('<div class="dlegende">')[0]);
  S.state = null;
});

test('Modus-Zeiträume sind automatisch Phasen; nichts erscheint doppelt', () => {
  const s = mit([FEST, { id: 'u', von: '2027-01-02', bis: '2027-01-05', art: 'urlaub', name: 'Reise doppelt' }], [{ art: 'minimal', von: '2026-12-07', bis: null }, { art: 'urlaub', von: '2026-12-31', bis: '2027-01-09', name: 'Reise' }]);
  assert.deepEqual(phasen(s, HEUTE).map((p) => [p.name, p.von, p.bis, p.farbe, p.quelle]), [
    ['Minimalversion', '2026-12-07', HEUTE, 'grau', 'modus'], ['Weihnachten', '2026-12-24', '2026-12-27', 'violett', 'ereignis'], ['Reise', '2026-12-31', '2027-01-09', 'tuerkis', 'modus']]);
  assert.equal(phasenZeit(phasen(s, HEUTE)[0]), 'seit 07.12.');
  assert.equal(phasen(mit([], [{ art: 'minimal', von: '2027-02-01', bis: null }]), HEUTE).length, 0);
  assert.equal(phasen(mit([{ ...FEST, farbe: 'rosa' }]), HEUTE)[0].farbe, 'rosa');
});

test('Flächen: auf den Graphen gekürzt, einzelne Tage sichtbar, Wochen-Graphen markieren ganze Wochen', () => {
  const f = (von, bis, x0, x1, w) => phasenFlaechen([{ von, bis }], x0, x1, w).map((p) => [p.a, p.b]);
  assert.deepEqual(f('2026-12-24', '2026-12-27', '2026-12-01', '2026-12-31'), [[22.5, 26.5]]);
  assert.deepEqual(f('2026-12-24', '2026-12-24', '2026-12-24', '2026-12-31'), [[0, 0.5]]);
  assert.deepEqual(f('2026-11-01', '2027-02-01', '2026-12-01', '2026-12-31'), [[0, 30]]);
  assert.deepEqual(f('2026-11-01', '2026-11-05', '2026-12-01', '2026-12-31'), []);
  // letzter Punkt = Montag der Woche; das Ereignis liegt danach in derselben Woche
  assert.deepEqual(f('2026-12-24', '2026-12-27', '2026-12-07', '2026-12-21', true), [[10.5, 14]]);
});

test('Beschriftungen überdecken sich nicht, bleiben im Bild und werden gekürzt', () => {
  const breite = (t) => t.length * 6;
  const b = beschriftungen([{ name: 'Weihnachten', x: 100 }, { name: 'Silvester', x: 110 }, { name: 'Krank', x: 115 }, { name: 'Ein sehr langer Name für ein Ereignis', x: 320 }], { breite, rechts: 330 });
  assert.deepEqual(b.map((x) => [x.index, x.reihe]), [[0, 0], [1, 1], [3, 0]]);
  assert.ok(b.every((x) => x.x + breite(x.text) <= 330));
  assert.match(b[2].text, /…$/);
});

test('Import ereignis: anlegen, gleicher Import unverändert, Ende verlängern, Farbe', () => {
  const e = { typ: 'ereignis', von: FEST.von, bis: FEST.bis, art: 'feiertage', name: 'Weihnachten' };
  const r = block(e);
  assert.equal(r.ok, true, r.fehler.join());
  const a = verarbeite(stand(), r.eintraege);
  assert.equal(a.posten[0].art, 'neu');
  const { id, ...ohne } = a.state.ereignisse[0];
  assert.ok(id);
  assert.deepEqual(ohne, { von: FEST.von, bis: FEST.bis, art: 'feiertage', name: 'Weihnachten' });
  assert.equal(verarbeite(a.state, r.eintraege).posten[0].art, 'gleich');
  const b = verarbeite(a.state, block({ ...e, name: 'weihnachten', bis: '2026-12-28', farbe: 'rosa' }).eintraege);
  assert.equal(b.posten[0].art, 'aenderung');
  assert.deepEqual([b.state.ereignisse.length, b.state.ereignisse[0].bis, b.state.ereignisse[0].farbe], [1, '2026-12-28', 'rosa']);
  const m = verarbeite(mit([], [{ art: 'urlaub', von: '2026-12-20', bis: '2027-01-05' }]), block({ ...e, art: 'urlaub' }).eintraege);
  assert.ok(m.posten[0].felder.some((f) => f.feld === 'hinweis'));
});

test('Import ereignis: ungültige Angaben lehnen den ganzen Block ab', () => {
  const gut = { typ: 'ereignis', von: '2026-12-24', bis: '2026-12-27', art: 'krank', name: 'Erkältung' };
  for (const [aenderung, muster] of [[{ art: 'party' }, /muss einer von/], [{ art: 'toString' }, /muss einer von/], [{ bis: '2026-12-20' }, /vor dem Beginn/], [{ von: '2026-02-30' }, /ungültiges Datum/],
    [{ bis: undefined }, /Pflichtfeld "bis"/], [{ name: ' ' }, /Pflichtfeld "name"/], [{ von: null }, /Pflichtfeld "von"/], [{ farbe: 'rot' }, /muss einer von/]]) {
    const r = block({ typ: 'tag', datum: '2026-12-24', kcal: 2000 }, { ...gut, ...aenderung });
    assert.equal(r.ok, false, JSON.stringify(aenderung));
    assert.match(r.fehler.join(), muster);
    assert.deepEqual(r.eintraege, []);
  }
  assert.equal(ereignisFehler(gut), null);
  for (const art of Object.keys(EREIGNIS_ARTEN)) { assert.equal(block({ ...gut, art }).ok, true); assert.ok(EREIGNIS_FARBEN[EREIGNIS_ARTEN[art].farbe]); }
});

test('Ereignisse ändern keine Bewertung, stehen in stand.md und ältere Stände laufen weiter', () => {
  const s = mit([FEST]);
  const ohne = stand();
  for (const d of [START, '2026-12-25']) assert.deepEqual(tagBewertung(s, d, HEUTE), tagBewertung(ohne, d, HEUTE));
  assert.deepEqual(exportDaten(s, HEUTE, 56).ereignisse, [{ von: FEST.von, bis: FEST.bis, art: FEST.art, name: FEST.name }]);
  assert.deepEqual(ergaenze(stand(), HEUTE).ereignisse, []);
  assert.equal(phasenTage(FEST, '2026-12-26', '2026-12-31'), 2);
  assert.equal(phasenTage(FEST, '2027-01-01', '2027-01-31'), 0);
});
