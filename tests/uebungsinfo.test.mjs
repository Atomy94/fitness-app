// Übungsinfos: Import uebung_info, Zuordnung über Namen und Aliase, uebungen.md, Sicherung (erfundene Werte)
import './dom-nachbau.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { MUSKELN, uebungsinfo, alleUebungen, fehltBei, istBildPfad } from '../js/core/uebungsinfo.js';
import { uebungenDatei, sicherungText, DATEI } from '../js/core/claude-dateien.js';
import { ergaenze, SAMMLUNGEN } from '../js/core/state.js';
import { UEBUNGSBILDER, VORSCHAUBILDER, vorschaubild, bilderEintragen } from '../js/core/uebungsbilder.js';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { demoState } from '../js/core/demo.js';
import { stand, kraft, MO } from './hilfe.mjs';

const { uebungsBilder, bildVollbild } = await import('../js/ui/uebungsbild.js');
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

test('Bilder: jede Datei ist da, klein, offline gespeichert und wird benutzt', () => {
  const benutzt = [...new Set([...UEBUNGSBILDER.flatMap((x) => x.bilder), ...VORSCHAUBILDER])].sort();
  const dateien = readdirSync('bilder/uebungen', { recursive: true }).map((f) => `bilder/uebungen/${String(f).replaceAll('\\', '/')}`).filter((f) => f.includes('.')).sort();
  assert.deepEqual(benutzt, dateien);
  const swText = readFileSync('sw.js', 'utf8');
  const sw = swText.split('const BILDER = [')[1].split('];')[0];
  assert.deepEqual([...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).sort(), dateien);
  assert.match(swText, /\.then\(raeumeBilder\)/, 'alte Bilder werden vom Gerät entfernt');
  let summe = 0;
  for (const d of dateien) {
    const b = readFileSync(d);
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', d);
    assert.ok(istBildPfad(d) && b.length < 120000, d);
    summe += b.length;
  }
  assert.ok(summe < 2e6);
  assert.ok(UEBUNGSBILDER.every((x) => x.bilder.length === 1 && x.bilder[0].includes('/eigene/')));
  for (const f of ['js/ui/mehr.js', 'js/core/uebungsbilder.js', 'sw.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /free.exercise/i, `${f}: kein Foto mehr, also auch kein Quellenhinweis`);
  const namen = UEBUNGSBILDER.flatMap((x) => [x.name, ...x.aliase]);
  assert.equal(new Set(namen).size, namen.length);
  assert.equal(UEBUNGSBILDER.length, 39);
});

const fotos = (st, n) => uebungsinfo(st, n)?.bilder ?? null;
const eigen = (datei) => [`bilder/uebungen/eigene/${datei}.webp`];

test('Bilder eintragen: Varianten, Wiederholen ändert nichts, Texte bleiben, geleert bleibt geleert', () => {
  const s = ergaenze(stand(), '2026-12-29');
  assert.deepEqual(fotos(s, 'Liegestütze (Studio)'), eigen('liegestuetze'));
  assert.deepEqual(fotos(s, 'Liegestütze Füße erhöht mit Pause'), eigen('liegestuetze-fuesse-erhoeht'));
  assert.deepEqual(fotos(s, 'Anderthalb-Goblet-Squat'), eigen('goblet-squat'));
  assert.deepEqual(fotos(s, 'Hollow Hold'), eigen('hollow-hold'));
  assert.equal(uebungsinfo(s, 'Beinbeuger Maschine').quelle_bild, 'eigene Illustration');
  assert.deepEqual(fotos(s, 'Rudern vorgebeugt'), eigen('rudern-langhantel'));
  assert.deepEqual(fotos(s, 'Schulterdrücken'), eigen('schulterdruecken-kurzhanteln'));
  assert.deepEqual(fotos(s, 'Hampelmänner'), eigen('hampelmaenner'));
  assert.equal(fotos(s, 'Fantasieübung'), null);
  const vorher = JSON.stringify(s.uebungsinfos);
  bilderEintragen(s);
  assert.equal(JSON.stringify(s.uebungsinfos), vorher);
  assert.equal(new Set(s.uebungsinfos.map((i) => i.id)).size, s.uebungsinfos.length);
  // Infos von Claude: Bilder kommen dazu, Texte bleiben; eine Variante mit eigener Info bekommt sie auch
  const c = ergaenze(rein(stand(), { name: 'Goblet Squat', tipps: ['A.', 'B.'] }, { name: 'Dips ohne Band', fehler: 'X' }, { name: 'Seitheben', bilder: [] }).state, '2026-12-29');
  assert.deepEqual([uebungsinfo(c, 'Goblet Squat').tipps, fotos(c, 'Goblet Squat')], [['A.', 'B.'], eigen('goblet-squat')]);
  assert.deepEqual([uebungsinfo(c, 'Dips ohne Band').fehler, fotos(c, 'Dips ohne Band')], ['X', eigen('dips')]);
  assert.deepEqual(fotos(c, 'Seitheben'), []);
  // Eine Übung, die schon als Alias zugeordnet ist, bekommt keine zweite Info
  const a = ergaenze(rein(stand(), { name: 'Meine Kniebeuge', aliase: ['Goblet Squat'] }).state, '2026-12-29');
  assert.equal(uebungsinfo(a, 'Goblet Squat').name, 'Meine Kniebeuge');
});

test('Umstieg von 1.50: eigene Bilder ersetzen die Fotos, leere Varianten gehen in der Hauptübung auf', () => {
  const alt = (id, name, datei, mehr = {}) => ({ id, name, aliase: [], bilder: [1, 2].map((n) => `bilder/uebungen/${datei}-${n}.webp`), muskeln_haupt: [], muskeln_hilf: [], tipps: [], fehler: '', quelle_bild: 'Free Exercise DB', ...mehr });
  const s = stand();
  s.uebungsinfos = [
    alt('bild-goblet-squat-12', 'Goblet Squat', 'goblet-squat', { muskeln_haupt: ['Quadrizeps'] }), alt('bild-goblet-squat-23', 'Anderthalb-Goblet-Squat', 'goblet-squat'),
    alt('bild-glute-bridge-12', 'Glute Bridge', 'glute-bridge'), alt('bild-glute-bridge-einbeinig-22', 'Glute Bridge einbeinig', 'glute-bridge-einbeinig', { tipps: ['Becken gerade.'] }),
    alt('bild-seitstuetz-9', 'Seitstütz', 'seitstuetz'), alt('bild-seitstuetz-23', 'Seitstütz mit Beinheben', 'seitstuetz'), alt('x1', 'Fantasieübung', 'dips'),
    alt('bild-ausfallschritt-rueckwaerts-24', 'Ausfallschritt rückwärts', 'ausfallschritt-rueckwaerts', { tipps: ['Großer Schritt.'] }), alt('bild-rudern-langhantel-17', 'Rudern Langhantel', 'rudern-langhantel'),
  ];
  ergaenze(s, '2026-12-29');
  assert.equal(s.uebungsinfos.some((i) => i.name === 'Anderthalb-Goblet-Squat'), false);
  assert.deepEqual([uebungsinfo(s, 'Anderthalb-Goblet-Squat').name, uebungsinfo(s, 'Goblet Squat').muskeln_haupt], ['Goblet Squat', ['Quadrizeps']]);
  assert.deepEqual([uebungsinfo(s, 'Glute Bridge einbeinig').tipps, fotos(s, 'Glute Bridge einbeinig')], [['Becken gerade.'], eigen('glute-bridge')]);
  assert.deepEqual(fotos(s, 'Seitstütz mit Beinheben'), eigen('seitstuetz-beinheben'));
  assert.deepEqual([fotos(s, 'Seitstütz'), uebungsinfo(s, 'Seitstütz').quelle_bild], [eigen('seitstuetz'), 'eigene Illustration']); // seit 1.54
  assert.deepEqual([uebungsinfo(s, 'Ausfallschritt rückwärts').tipps, fotos(s, 'Ausfallschritt rückwärts')], [['Großer Schritt.'], eigen('ausfallschritt-rueckwaerts')]);
  assert.deepEqual([fotos(s, 'Rudern Langhantel'), uebungsinfo(s, 'Rudern Langhantel').quelle_bild], [eigen('rudern-langhantel'), 'eigene Illustration']); // seit 1.66
  assert.deepEqual([fotos(s, 'Fantasieübung'), uebungsinfo(s, 'Fantasieübung').quelle_bild], [[], '']);
  for (const i of s.uebungsinfos) for (const b of i.bilder) assert.ok(existsSync(b), b);
});

test('Umstieg von 1.65: die letzten Fotos werden Illustrationen, Tipps, Muskeln und Fehler bleiben', () => {
  const s = stand();
  const alt = (name, datei, mehr) => ({ id: `bild-${datei}-${name.length}`, name, aliase: [], bilder: [1, 2].map((n) => `bilder/uebungen/${datei}-${n}.webp`), muskeln_haupt: [], muskeln_hilf: [], tipps: [], fehler: '', quelle_bild: 'Free Exercise DB', ...mehr });
  const texte = { muskeln_haupt: ['Beinbeuger'], muskeln_hilf: ['Gesäß'], tipps: ['Rücken gerade.'], fehler: 'Rund werden.' };
  const ohneBild = (name, mehr) => ({ ...alt(name, 'x', mehr), id: name, bilder: [], quelle_bild: '' });
  s.uebungsinfos = [alt('Kreuzheben gestreckt', 'kreuzheben-kurzhantel', texte), alt('Rudern Langhantel', 'rudern-langhantel', texte), alt('Laufband Aufwärmen', 'laufband-gehen'),
    ohneBild('Hampelmänner', texte), ohneBild('Schulterdrücken', texte), ohneBild('Rudern vorgebeugt', texte)];
  ergaenze(s, '2027-01-01');
  for (const [name, datei] of [['Kreuzheben gestreckt', 'kreuzheben-gestreckt'], ['Rudern Langhantel', 'rudern-langhantel'], ['Laufband Aufwärmen', 'laufband-gehen'], ['Hampelmänner', 'hampelmaenner'], ['Schulterdrücken', 'schulterdruecken-kurzhanteln'], ['Rudern vorgebeugt', 'rudern-langhantel']]) {
    const i = uebungsinfo(s, name);
    assert.deepEqual([i.name, i.bilder, i.quelle_bild], [name, eigen(datei), 'eigene Illustration']);
    if (name !== 'Laufband Aufwärmen') assert.deepEqual([i.muskeln_haupt, i.muskeln_hilf, i.tipps, i.fehler], [texte.muskeln_haupt, texte.muskeln_hilf, texte.tipps, texte.fehler], name);
    assert.equal(s.uebungsinfos.filter((x) => x.name === name).length, 1);
  }
});

test('Anzeige: ein Bild in voller Breite mit Vollbild und Zoom, zwei Bilder zum Durchwischen, ohne Bilder nichts', () => {
  const s = ergaenze(stand(), '2026-12-29');
  const eins = uebungsBilder(uebungsinfo(s, 'Latzug'), 'Latzug');
  assert.equal(eins.attrs.class, 'ubilder');
  assert.equal(eins.alle((k) => k.tag === 'img').length, 1);
  assert.doesNotMatch(eins.outerHTML, /figcaption/);
  assert.match(eins.outerHTML, /alt="Latzug: Start und Ende nebeneinander"/);
  assert.match(uebungsBilder(uebungsinfo(s, 'Laufband Aufwärmen'), 'Laufband Aufwärmen').outerHTML, /alt="Laufband Aufwärmen: Ausführung"/); // nur eine Figur
  const zwei = uebungsBilder({ bilder: [...eigen('latzug'), ...eigen('dips')] }, 'X');
  assert.match(zwei.attrs.class, /wischbar/);
  assert.match(zwei.outerHTML, /<figcaption[^>]*>Start<.*<figcaption[^>]*>Ende</);
  assert.equal(uebungsBilder(null, 'X'), null);
  assert.equal(uebungsBilder({ bilder: [] }, 'X'), null);

  const K = Object.getPrototypeOf(document.createElement('i'));
  Object.assign(K, { showModal() { this.open = true; }, close() { this.open = false; this.hoerer.close(); } });
  K.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 200 });
  eins.klasse('ubild')[0].hoerer.click({});
  const d = document.body.klasse('vollbild')[0];
  const img = d.alle((k) => k.tag === 'img')[0], feld = d.klasse('vollbild-feld')[0];
  Object.assign(feld, { scrollLeft: 0, scrollTop: 0 });
  assert.equal(d.open, true);
  feld.hoerer.click({ clientX: 100, clientY: 50 });
  assert.equal(img.style.width, '250%');
  feld.hoerer.click({ clientX: 100, clientY: 50 });
  assert.equal(img.style.width, '100%');
  // Zwei Finger: doppelter Abstand = doppelt so groß, höchstens vierfach; danach zählt das Loslassen nicht als Antippen
  const finger2 = (b) => ({ touches: [{ clientX: 0, clientY: 0 }, { clientX: b, clientY: 0 }], preventDefault() {} });
  feld.hoerer.touchstart(finger2(100));
  feld.hoerer.touchmove(finger2(200));
  assert.equal(img.style.width, '200%');
  feld.hoerer.touchmove(finger2(900));
  assert.equal(img.style.width, '400%');
  feld.hoerer.touchend({ touches: [] });
  feld.hoerer.click({ clientX: 1, clientY: 1 });
  assert.equal(img.style.width, '400%');
  d.alle((k) => k.tag === 'button').at(-1).hoerer.click({});
  assert.equal(document.body.klasse('vollbild').length, 0);
});

const { ausfuehrungInhalt } = await import('../js/ui/ausfuehrung.js');
const inhalt = (mehr) => ausfuehrungInhalt({ name: 'X', aliase: [], bilder: [], muskeln_haupt: [], muskeln_hilf: [], tipps: [], fehler: '', quelle_bild: '', ...mehr }, 'X');
const klartext = (el) => (el.tag === null ? el.text : el.kinder.map(klartext).join(''));

test('Fenster „Ausführung“: alles in der richtigen Reihenfolge', () => {
  const el = inhalt({ bilder: ['bilder/uebungen/eigene/latzug.webp'], muskeln_haupt: ['Latissimus'], muskeln_hilf: ['Bizeps', 'Trapez'], tipps: ['Brust raus.', 'Schultern tief.'], fehler: 'Schwung holen.' });
  assert.deepEqual(el.kinder.map((k) => k.attrs.class || k.tag), ['ubilder', 'muskelkarte', 'mitte', 'tipps', 'p']);
  assert.equal(klartext(el.kinder[2]), 'Haupt: Latissimus · Hilfs: Bizeps, Trapez');
  assert.equal(el.kinder[3].kinder.length, 2);
  assert.equal(klartext(el.kinder[4]), 'Typischer Fehler: Schwung holen.');
});

test('Fenster „Ausführung“: Fehlendes entfällt ohne Lücke, ohne alles kommt der Hinweis', () => {
  assert.deepEqual(inhalt({ muskeln_hilf: ['Waden'], tipps: ['A.'] }).kinder.map((k) => k.attrs.class), ['muskelkarte', 'mitte', 'tipps']);
  assert.equal(klartext(inhalt({ muskeln_hilf: ['Waden'] }).kinder[1]), 'Hilfs: Waden');
  assert.deepEqual(inhalt({ bilder: ['bilder/uebungen/eigene/dips.webp'] }).kinder.map((k) => k.attrs.class), ['ubilder']);
  for (const el of [inhalt({}), ausfuehrungInhalt(null, 'X')]) assert.equal(klartext(el), 'Noch keine Infos – Claude kann sie ergänzen');
});

test('Vorschaubild: zu jeder Übung mit mitgeliefertem Bild, auch über Aliase; sonst null', () => {
  const s = ergaenze(stand(), '2026-12-29');
  for (const { name, aliase, datei } of UEBUNGSBILDER) for (const n of [name, ...aliase]) assert.match(vorschaubild(s, n) || '', new RegExp(`/mini/${datei}\\.webp$`), n);
  assert.equal(new Set(VORSCHAUBILDER).size, UEBUNGSBILDER.length);
  assert.equal(vorschaubild(s, 'Meine Übung'), null);
  assert.equal(vorschaubild(s, 'Gibt es nicht'), null);
});
