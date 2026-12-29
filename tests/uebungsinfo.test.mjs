// Übungsinfos: Import uebung_info, Zuordnung über Namen und Aliase, uebungen.md, Sicherung (erfundene Werte)
import './dom-nachbau.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { MUSKELN, uebungsinfo, alleUebungen, fehltBei, istBildPfad } from '../js/core/uebungsinfo.js';
import { uebungenDatei, sicherungText, DATEI } from '../js/core/claude-dateien.js';
import { ergaenze, SAMMLUNGEN } from '../js/core/state.js';
import { UEBUNGSBILDER, bilderEintragen } from '../js/core/uebungsbilder.js';
import { readFileSync, readdirSync } from 'node:fs';
import { demoState } from '../js/core/demo.js';
import { stand, kraft, MO } from './hilfe.mjs';

const { vorschauKarte } = await import('../js/ui/vorschau.js');
const lies = (...eintraege) => leseImport(`${KOPF}\n${JSON.stringify({ eintraege: eintraege.map((e) => ({ typ: 'uebung_info', ...e })) })}`);
const rein = (state, ...eintraege) => { const r = lies(...eintraege); assert.equal(r.ok, true, r.fehler.join('\n')); return verarbeite(state, r.eintraege); };
const VOLL = {
  name: 'Liegestütze', aliase: ['Liegestütze mit Pause'], bilder: ['bilder/uebungen/liegestuetze-1.jpg', 'bilder/uebungen/liegestuetze-2.jpg'],
  muskeln_haupt: ['Brust', 'trizeps'], muskeln_hilf: ['vordere Schulter'], tipps: ['Gerade bleiben.', 'Langsam senken.'], fehler: 'Hüfte hängt durch.', quelle_bild: 'Free Exercise DB',
};

test('Import uebung_info: alle Felder, Vorschau, zweimal = unverändert', () => {
  const alt = stand();
  const { state, posten, fehler } = rein(alt, VOLL);
  assert.deepEqual(fehler, []);
  const { id, ...info } = state.uebungsinfos[0];
  assert.ok(id);
  assert.deepEqual(info, { ...VOLL, muskeln_haupt: ['Brust', 'Trizeps'] });
  assert.equal(alt.uebungsinfos, undefined, 'der alte Stand bleibt unberührt');
  assert.equal(posten[0].art, 'neu');
  assert.equal(posten[0].titel, 'Übungsinfo „Liegestütze“');
  assert.deepEqual(posten[0].felder.map((f) => f.feld), ['aliase', 'bilder', 'muskeln_haupt', 'muskeln_hilf', 'tipps', 'fehler', 'quelle_bild']);
  assert.equal(rein(state, VOLL).posten[0].art, 'gleich');
  const html = vorschauKarte({ ergebnis: lies(VOLL), ersetzen: {}, state: stand() }).outerHTML;
  assert.match(html, /Hauptmuskeln: .*Brust, Trizeps/);
  assert.match(html, /Typischer Fehler: .*Hüfte hängt durch/);
});

test('Gleicher Name: genannte Felder ersetzen, andere bleiben, leere Liste löscht, null ändert nichts', () => {
  const { state } = rein(stand(), VOLL);
  const r = rein(state, { name: 'liegestütze', tipps: ['Neu.', 'Auch neu.'], muskeln_hilf: [], fehler: null });
  assert.equal(r.state.uebungsinfos.length, 1);
  const i = r.state.uebungsinfos[0];
  assert.deepEqual([i.name, i.tipps, i.muskeln_hilf, i.fehler, i.muskeln_haupt], ['Liegestütze', ['Neu.', 'Auch neu.'], [], 'Hüfte hängt durch.', ['Brust', 'Trizeps']]);
  assert.equal(r.posten[0].art, 'aenderung');
  assert.deepEqual(r.posten[0].felder[1], { feld: 'tipps', alt: 'Gerade bleiben. · Langsam senken.', neu: 'Neu. · Auch neu.' });
  // Ein bisheriger Hilfsmuskel wird Hauptmuskel: steht danach nur dort
  const h = rein(state, { name: 'Liegestütze', muskeln_haupt: ['Brust', 'vordere Schulter'] }).state.uebungsinfos[0];
  assert.deepEqual([h.muskeln_haupt, h.muskeln_hilf], [['Brust', 'vordere Schulter'], []]);
});

test('Ungültig: unbekannter Muskel, fehlender Name, Internet-Bild, zu viele Tipps, Muskel doppelt', () => {
  const f = (e) => { const r = lies(VOLL, e); assert.equal(r.ok, false); assert.deepEqual(r.eintraege, []); return r.fehler.join('\n'); };
  assert.match(f({ name: 'X', muskeln_haupt: ['Bauch'] }), /unbekannter Muskel "Bauch"\. Erlaubt: Brust, vordere Schulter/);
  assert.match(f({ name: 'X', muskeln_hilf: ['Brust', 'chest'] }), /"muskeln_hilf"\[2\]: unbekannter Muskel "chest"/);
  assert.match(f({ tipps: ['a'] }), /Pflichtfeld "name" fehlt/);
  assert.match(f({ name: 'X', bilder: ['https://example.com/a.jpg'] }), /keine Internet-Adresse/);
  assert.match(f({ name: 'X', tipps: ['a', 'b', 'c', 'd', 'e'] }), /höchstens 4/);
  assert.match(f({ name: 'X', tipps: 'a' }), /muss eine Liste sein/);
  assert.match(f({ name: 'X', muskeln_haupt: ['Brust'], muskeln_hilf: ['Brust'] }), /nur einmal/);
  for (const p of ['../a.jpg', '/a.jpg', '//b.de/a.jpg', 'data:image/png;base64,x', 'a.svg', 'a b.jpg']) assert.equal(istBildPfad(p), false, p);
  assert.equal(new Set(MUSKELN).size, 20);
});

test('Zuordnung: Name, Schreibweise, Alias; ähnliche Namen werden nicht geraten; eigener Name geht vor', () => {
  let s = rein(stand(), VOLL).state;
  const name = (n) => uebungsinfo(s, n)?.name ?? null;
  assert.equal(name('LIEGESTÜTZE (langsam)'), 'Liegestütze');
  assert.equal(name('Liegestütze mit Pause, 3 Sek.'), 'Liegestütze');
  assert.equal(name('Liegestütze (Studio)'), null);
  assert.equal(name(''), null);
  const r = rein(s, { name: 'Liegestütze mit Pause', tipps: ['Unten halten.', 'Atmen.'] });
  s = r.state;
  assert.equal(name('Liegestütze mit Pause'), 'Liegestütze mit Pause');
  assert.deepEqual(s.uebungsinfos[0].aliase, []);
  assert.match(r.posten[0].felder.at(-1).neu, /gehörte bisher zu „Liegestütze“/);
  // Alias, den es als eigene Info schon gibt: Hinweis, die eigene gilt weiter
  const z = rein(s, { name: 'Liegestütze', aliase: ['Liegestütze', 'Liegestütze mit Pause'] });
  assert.deepEqual(z.state.uebungsinfos[0].aliase, ['Liegestütze mit Pause']);
  assert.match(z.posten[0].felder.at(-1).neu, /eigene Info/);
  assert.equal(uebungsinfo(z.state, 'Liegestütze mit Pause').name, 'Liegestütze mit Pause');
});

test('uebungen.md: alle Übungen aller Einheiten je einmal, mit dem, was fehlt', () => {
  let s = stand();
  s.einstellungen.plan.einheiten = { 'Kraft A': [{ name: 'Liegestütze', schwer: { name: 'Liegestütze mit Pause' } }, { name: 'Dead Bug' }], 'Gym A': [{ name: 'Liegestütze' }, { name: 'Beinpresse' }] };
  s.trainings = [kraft(MO, 'Alt', { uebungen: [{ name: 'Beinpresse', saetze: [] }, { name: 'Alte Übung', saetze: [] }] })];
  s = rein(s, VOLL, { name: 'Dead Bug', muskeln_haupt: ['gerade Bauchmuskeln'] }, { name: 'Tippfehlr', fehler: 'x' }).state;
  assert.deepEqual(alleUebungen(s).map((x) => [x.name, x.einheiten.join('+'), x.info?.name ?? null]), [
    ['Liegestütze', 'Kraft A+Gym A', 'Liegestütze'], ['Liegestütze mit Pause', 'Kraft A', 'Liegestütze'], ['Dead Bug', 'Kraft A', 'Dead Bug'], ['Beinpresse', 'Gym A', null], ['Alte Übung', '', null]]);
  assert.deepEqual(fehltBei(null), ['Bilder', 'Muskeln', 'Tipps', 'typischer Fehler']);
  const t = uebungenDatei(s, '2026-12-29');
  assert.equal(DATEI.uebungen, '/uebungen.md');
  assert.match(t, /4 Übungen in den Einheiten, davon 2 vollständig/);
  assert.ok(t.includes('| Liegestütze | Kraft A, Gym A | Liegestütze | ja | ja | ja | ja |'));
  assert.ok(t.includes('| Dead Bug | Kraft A | Dead Bug | fehlt | ja | fehlt | fehlt |'));
  assert.ok(t.includes('| Beinpresse | Gym A | keine | fehlt | fehlt | fehlt | fehlt |'));
  assert.match(t, /Nur in gespeicherten Trainings[\s\S]*Alte Übung/);
  assert.match(t, /### Dead Bug[\s\S]*Fehlt noch: Bilder, Tipps, typischer Fehler/);
  assert.equal(t.match(/passt zu keiner Übung/g).length, 1);
  assert.match(uebungenDatei(stand(), '2026-12-29'), /\(noch keine\)/);
});

test('Sammlung: in der Sicherung, ältere Stände bekommen sie dazu, Testdaten sind gültig', () => {
  assert.ok(SAMMLUNGEN.includes('uebungsinfos'));
  const alt = ergaenze(stand(), '2026-12-29').uebungsinfos; // ältere Stände bekommen die Sammlung mit den Fotos
  assert.equal(alt.length, UEBUNGSBILDER.length);
  assert.equal(JSON.parse(sicherungText(rein(stand(), VOLL).state, 'x')).daten.uebungsinfos[0].name, 'Liegestütze');
  const demo = demoState('2026-12-29');
  assert.ok(demo.uebungsinfos.length);
  for (const { id, ...i } of demo.uebungsinfos) assert.equal(rein(demo, i).posten[0].art, 'gleich');
});

test('Fotos: jede Datei ist da, klein, offline gespeichert und wird benutzt', () => {
  const benutzt = [...new Set(UEBUNGSBILDER.flatMap((x) => x.bilder))].sort();
  const dateien = readdirSync('bilder/uebungen').map((f) => `bilder/uebungen/${f}`).sort();
  assert.deepEqual(benutzt, dateien);
  const sw = readFileSync('sw.js', 'utf8').split('const BILDER = [')[1].split('];')[0];
  assert.deepEqual([...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).sort(), dateien);
  let summe = 0;
  for (const d of dateien) {
    const b = readFileSync(d);
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', d);
    assert.ok(istBildPfad(d) && b.length < 60000, d);
    summe += b.length;
  }
  assert.ok(summe < 2e6);
  assert.match(readFileSync('js/ui/mehr.js', 'utf8'), /Übungsfotos: Free Exercise DB \(Public Domain\)/);
  const namen = UEBUNGSBILDER.flatMap((x) => [x.name, ...x.aliase]);
  assert.equal(new Set(namen).size, namen.length);
});

test('Fotos eintragen: Varianten, Wiederholen ändert nichts, Vorhandenes bleibt, geleert bleibt geleert', () => {
  const s = ergaenze(stand(), '2026-12-29');
  const fotos = (st, n) => uebungsinfo(st, n)?.bilder ?? null;
  assert.deepEqual(fotos(s, 'Liegestütze'), ['bilder/uebungen/liegestuetze-1.webp', 'bilder/uebungen/liegestuetze-2.webp']);
  assert.match(fotos(s, 'Liegestütze Füße erhöht mit Pause')[0], /fuesse-erhoeht/);
  assert.equal(uebungsinfo(s, 'Beinbeuger Maschine').quelle_bild, 'Free Exercise DB');
  for (const n of ['Hollow Hold', 'Hampelmänner', 'Rudern mit Band (Türanker)']) assert.equal(fotos(s, n), null, n);
  const vorher = JSON.stringify(s.uebungsinfos);
  bilderEintragen(s);
  assert.equal(JSON.stringify(s.uebungsinfos), vorher);
  assert.equal(new Set(s.uebungsinfos.map((i) => i.id)).size, s.uebungsinfos.length);
  // Infos von Claude: Fotos kommen dazu, Texte bleiben; eine Variante mit eigener Info bekommt sie auch
  const c = ergaenze(rein(stand(), { name: 'Goblet Squat', tipps: ['A.', 'B.'] }, { name: 'Dips ohne Band', fehler: 'X' }, { name: 'Seitheben', bilder: [] }, { name: 'Latzug', bilder: ['bilder/uebungen/dips-1.webp'], quelle_bild: '' }).state, '2026-12-29');
  assert.deepEqual([uebungsinfo(c, 'Goblet Squat').tipps, fotos(c, 'Goblet Squat').length], [['A.', 'B.'], 2]);
  assert.deepEqual([uebungsinfo(c, 'Dips ohne Band').fehler, fotos(c, 'Dips ohne Band').length], ['X', 2]);
  assert.deepEqual(fotos(c, 'Seitheben'), []);
  assert.deepEqual(fotos(c, 'Latzug'), ['bilder/uebungen/dips-1.webp']);
  // Eine Übung, die schon als Alias zugeordnet ist, bekommt keine zweite Info
  const a = ergaenze(rein(stand(), { name: 'Meine Kniebeuge', aliase: ['Goblet Squat'] }).state, '2026-12-29');
  assert.equal(uebungsinfo(a, 'Goblet Squat').name, 'Meine Kniebeuge');
});
