// Datensicherheit beim Dropbox-Abgleich: der echte Abgleich (js/cloud.js) mit nachgebauter Dropbox und zwei Geräten.
// Alle Werte sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom-nachbau.mjs';
import { umfang, deutlichKleiner, fruehere, ueberzaehlig, tagesKopie, tagesName, istEigene, hindernis, autoNachtragen } from '../js/core/schutz.js';
import { sicherungText } from '../js/core/claude-dateien.js';
import { heute, plusTage } from '../js/core/datum.js';

// ---------- Browser-Ersatz ----------
let banken = {}; // Datenbanken des gerade benutzten Geräts
const bank = (n) => (banken[n] ||= new Map());
globalThis.indexedDB = { open(name) {
  const anfrage = { result: { createObjectStore() {}, transaction() {
    const m = bank(name);
    const tx = { objectStore: () => ({
      get: (k) => { const a = {}; queueMicrotask(() => { a.result = structuredClone(m.get(k)); a.onsuccess(); }); return a; },
      put: (v, k) => m.set(k, structuredClone(v)), delete: (k) => m.delete(k), clear: () => m.clear() }) };
    setImmediate(() => tx.oncomplete && tx.oncomplete());
    return tx;
  } } };
  queueMicrotask(() => anfrage.onsuccess());
  return anfrage;
} };
const ls = {};
globalThis.localStorage = { getItem: (k) => ls[k] ?? null, setItem: (k, v) => { ls[k] = String(v); } };
globalThis.location = { hash: '', hostname: 'localhost', search: '' };

// ---------- Nachgebaute Dropbox ----------
const H = '/sicherung/fitness-sicherung.json';
let box, nr = 0;
/** hook(aktion, pfad): läuft VOR der Ausführung einer Anfrage, damit ein Test mittendrin eingreifen kann. */
function neueBox() { box = { dateien: {}, log: [], hook: null }; }
const lege = (pfad, inhalt, zeit = new Date().toISOString()) => { box.dateien[pfad] = { inhalt, zeit, rev: `r${++nr}` }; return box.dateien[pfad].rev; };
const antwort = (json, status = 200) => ({ ok: status < 300, status, json: async () => json, text: async () => (typeof json === 'string' ? json : JSON.stringify(json)) });
const konflikt = (s) => antwort({ error_summary: s }, 409);
globalThis.fetch = async (url, o) => {
  const aktion = url.split('/').pop();
  const arg = JSON.parse(o.headers['Dropbox-API-Arg'] || o.body);
  const pfad = arg.path || arg.from_path;
  if (box.hook) await box.hook(aktion, pfad);
  box.log.push(`${aktion} ${pfad}`);
  const f = box.dateien[pfad];
  if (aktion === 'list_folder') return antwort({ entries: Object.entries(box.dateien).filter(([p]) => p.startsWith(`${pfad}/`)).map(([p, x]) => ({ '.tag': 'file', name: p.split('/').pop(), path_lower: p, size: x.inhalt.length, server_modified: x.zeit, rev: x.rev })) });
  if (aktion === 'download') return f ? antwort(f.inhalt) : konflikt('path/not_found/');
  if (aktion === 'upload') {
    if ((arg.mode === 'add' && f) || (arg.mode.update && (!f || f.rev !== arg.mode.update))) return konflikt('path/conflict/file/');
    return antwort({ rev: lege(pfad, new TextDecoder().decode(o.body)) });
  }
  if (aktion === 'copy_v2' || aktion === 'move_v2') {
    if (!f) return konflikt('from_lookup/not_found/');
    if (box.dateien[arg.to_path]) return konflikt('to/conflict/file/');
    box.dateien[arg.to_path] = { ...f, rev: `r${++nr}` };
    if (aktion === 'move_v2') delete box.dateien[pfad];
    return antwort({});
  }
  if (aktion === 'delete_v2') delete box.dateien[pfad];
  return antwort({});
};
const namen = (ordner) => Object.keys(box.dateien).filter((p) => p.startsWith(`${ordner}/`)).map((p) => p.split('/').pop()).sort();
const gesichert = (pfad = H) => JSON.parse(box.dateien[pfad].inhalt);
const uploads = () => box.log.filter((x) => /^(upload|copy|move|delete)/.test(x));

// ---------- Zwei Geräte ----------
const { S, laden, setzeState, wechsleModus, allesLoeschen, speichern, speichereCloud, verbinde } = await import('../js/store.js');
const cloud = await import('../js/cloud.js');
const { cloudScreen } = await import('../js/ui/cloud.js');
const meldungen = [];
verbinde({ zeichne: () => {}, meldung: (t) => meldungen.push(t) });
const geraete = {};
let jetziges = null;
/** Wechselt zu einem Gerät (eigene Datenbank, eigener Speicher); beim ersten Mal ist es leer, aber mit der Dropbox verbunden. */
async function nimm(name) {
  if (jetziges) geraete[jetziges] = { banken, S: { ...S } };
  jetziges = name;
  if (geraete[name]) { banken = geraete[name].banken; Object.assign(S, geraete[name].S); return; }
  banken = {};
  Object.assign(S, { state: null, cloud: null, eingang: [], modus: 'echt', entwurf: null });
  await laden();
  S.cloud = { appKey: 'k', refreshToken: 'r', accessToken: 'a', ablauf: Date.now() + 1e9, letzterAbgleich: null, liesmichVersion: 0 };
  await speichereCloud();
}
/** App schließen und neu öffnen. */
async function neustart() { S.cloud = null; S.eingang = []; S.state = null; await laden(); }
function beginn() { neueBox(); for (const k of Object.keys(geraete)) delete geraete[k]; jetziges = null; ls['fitness-modus'] = 'echt'; }

const D = '2026-11-16';
/** Erfundener Stand mit n Tagen und t Trainings, aufbauend auf dem leeren Stand. */
async function fuelle(n = 20, t = 4) {
  const s = structuredClone(S.state);
  for (let i = 0; i < n; i++) s.tage[plusTage(D, i)] = { datum: plusTage(D, i), schritte: 5000 + i };
  for (let i = 0; i < t; i++) s.trainings.push({ id: `t${i}`, typ: 'kraft', datum: plusTage(D, i), einheit: 'Kraft A', uebungen: [] });
  await setzeState(s);
}
const gleiche = () => cloud.abgleichen();
const auto = (datum, felder) => `FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: [{ typ: 'tag', datum, ...felder }] })}`;

// ---------- 1. Neues Gerät ----------
test('Neues Gerät: vorhandene Sicherung wird nicht überschrieben, Wiederherstellen holt sie', async () => {
  beginn();
  await nimm('A'); await fuelle();
  assert.equal((await gleiche()).ok, true);
  const vorher = { ...box.dateien };
  await nimm('B');
  box.log = [];
  let r = await gleiche();
  assert.equal(r.sperre.art, 'neu');
  assert.deepEqual([r.sperre.umfang.tage, r.sperre.umfang.trainings, r.sperre.lokal.gesamt], [20, 4, 0]);
  assert.deepEqual(uploads(), []);
  assert.deepEqual(box.dateien, vorher);
  r = await gleiche(); // auch beim nächsten Mal nicht
  assert.deepEqual(uploads(), []);
  await neustart(); // die Frage übersteht einen Neustart
  assert.equal(S.cloud.sperre.art, 'neu');
  assert.match(cloudScreen().knoten.outerHTML, /Wiederherstellen/);

  r = await cloud.standHolen();
  assert.equal(r.abgleich.ok, true);
  assert.equal(Object.keys(S.state.tage).length, 20);
  assert.equal(S.cloud.sperre, null);
  assert.equal(namen('/sicherung').filter((n) => /ersetzt/.test(n)).length, 0); // ein leerer Stand wird nicht aufgehoben
});

test('Neues Gerät mit eigenen Daten: „Behalten“ hebt die alte Sicherung auf', async () => {
  beginn();
  await nimm('A'); await fuelle(20); await gleiche();
  await nimm('B'); await fuelle(3, 0);
  assert.equal((await gleiche()).sperre.art, 'neu');
  assert.equal((await cloud.standBehalten()).abgleich.ok, true);
  assert.equal(umfang(gesichert().daten).tage, 3);
  const alt = namen('/sicherung').filter((n) => /ersetzt/.test(n));
  assert.equal(alt.length, 1);
  assert.equal(umfang(gesichert(`/sicherung/${alt[0]}`).daten).tage, 20);
});

test('Leere Dropbox: leere App lädt keine Sicherung hoch, mit Daten schon', async () => {
  beginn();
  await nimm('A');
  assert.equal((await gleiche()).ok, true);
  assert.equal(box.dateien[H], undefined);
  assert.equal(S.state.einstellungen.letzteSicherung ?? null, null);
  await fuelle(2, 0); await gleiche();
  assert.equal(umfang(gesichert().daten).tage, 2);
});

test('Hauptdatei fehlt, aber ältere Sicherungen sind da: neues Gerät fragt, Holen geht', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  box.dateien['/sicherung/fitness-sicherung-2026-11-20.json'] = box.dateien[H]; delete box.dateien[H];
  await nimm('B');
  const r = await gleiche();
  assert.deepEqual([r.sperre.art, r.sperre.lesbar, r.sperre.fruehereDa], ['neu', false, true]);
  await cloud.standHolen('fitness-sicherung-2026-11-20.json');
  assert.equal(umfang(gesichert().daten).tage, 20);
});

test('Unlesbare Sicherung wird nicht überschrieben, Holen meldet einen Fehler und ändert nichts', async () => {
  beginn();
  lege(H, '{ kaputt');
  await nimm('B'); await fuelle(3);
  assert.equal((await gleiche()).sperre.lesbar, false);
  await assert.rejects(cloud.standHolen(), /nicht lesbar/);
  assert.equal(umfang(S.state).tage, 3);
  assert.equal(box.dateien[H].inhalt, '{ kaputt');
  await cloud.standBehalten();
  assert.equal(umfang(gesichert().daten).tage, 3);
  assert.equal(Object.values(box.dateien).some((f) => f.inhalt === '{ kaputt'), true);
});

// ---------- Umstieg und dasselbe Gerät ----------
test('Umstieg von 1.60: Das bisherige iPhone wird erkannt, ohne Frage', async () => {
  beginn();
  await nimm('A'); await fuelle();
  const zeit = '2026-12-01T10:00:00.000Z';
  lege(H, sicherungText(S.state, zeit));
  S.cloud.letzterAbgleich = zeit;
  S.state.tage[D].schritte = 9999;
  assert.equal((await gleiche()).ok, true);
  assert.equal(gesichert().daten.tage[D].schritte, 9999);
  // Lädt ein Gerät mit alter Version hoch, wird gefragt
  lege(H, sicherungText({ ...S.state, trainings: [] }, '2026-12-02T10:00:00.000Z'));
  assert.equal((await gleiche()).sperre.art, 'anderes');
});

test('Antwort nach dem Hochladen verloren, trennen und neu verbinden: dasselbe Gerät wird nicht gefragt', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  delete S.cloud.rev; delete S.cloud.umfang;
  assert.equal((await gleiche()).ok, true);
  await cloud.trennen();
  assert.ok(S.cloud.geraet);
  S.cloud = { ...S.cloud, refreshToken: 'r', accessToken: 'a', ablauf: Date.now() + 1e9, letzterAbgleich: null };
  S.state.tage[D].schritte = 1;
  assert.equal((await gleiche()).ok, true);
  assert.equal(gesichert().daten.tage[D].schritte, 1);
});

test('Zweites iPhone aus der iCloud-Sicherung (gleiche Kennung) gilt trotzdem als anderes Gerät', () => {
  const c = { geraet: 'x', versuch: 't1', rev: 'r1' };
  assert.equal(istEigene(c, { rev: 'r2' }, { geraet: 'x', erstellt: 't2', daten: { tage: {} } }, { tage: { a: { schritte: 1 } } }), false);
  assert.equal(istEigene(c, { rev: 'r2' }, { geraet: 'x', erstellt: 't1', daten: { tage: {} } }, {}), true);
});

// ---------- 2. Leerer oder kleinerer Stand ----------
test('„Alle Daten löschen“: Die Sicherung bleibt, der leere Stand geht nie von selbst hoch', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  const vorher = { ...box.dateien };
  await allesLoeschen();
  box.log = [];
  assert.equal((await gleiche()).sperre.art, 'kleiner');
  await neustart(); await gleiche();
  await fuelle(2, 0); // ein paar neue Einträge ändern daran nichts
  assert.equal((await gleiche()).sperre.art, 'kleiner');
  assert.deepEqual(uploads(), []);
  assert.deepEqual(box.dateien, vorher);
  await cloud.standHolen();
  assert.equal(umfang(S.state).tage, 20);
});

test('Löschen mitten im Abgleich: weder die Sicherung noch das Gerät bekommt einen falschen Stand', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  box.hook = async (a, p) => { if (a === 'list_folder' && p === '/erledigt') return; if (a === 'list_folder' && p === '/eingang') { box.hook = null; await allesLoeschen(); } };
  assert.equal((await gleiche()).sperre.art, 'kleiner');
  assert.equal(umfang(gesichert().daten).tage, 20);
  assert.equal(umfang(S.state).gesamt, 0);
  assert.equal(Object.keys(bank('fitness-app').get('tage')).length, 0);
});

test('Leerer Stand nur nach ausdrücklicher Wahl; die alte Sicherung bleibt daneben erhalten', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche(); await allesLoeschen(); await gleiche();
  assert.equal((await cloud.standBehalten()).abgleich.ok, true);
  assert.equal(umfang(gesichert().daten).gesamt, 0);
  const alt = namen('/sicherung').find((n) => /ersetzt/.test(n));
  assert.equal(umfang(gesichert(`/sicherung/${alt}`).daten).tage, 20);
  assert.equal((await gleiche()).ok, true); // danach keine weitere Frage
});

test('Grenze: ab 5 fehlenden Einträgen und über 10 %, ganzer Bereich ab 3, alles weg immer', () => {
  const u = (tage, trainings = 0) => umfang({ tage: Object.fromEntries(Array.from({ length: tage }, (_, i) => [i, { schritte: 1 }])), trainings: Array(trainings).fill({}) });
  assert.equal(deutlichKleiner(u(100), u(90)), false);
  assert.equal(deutlichKleiner(u(100), u(89)), true);
  assert.equal(deutlichKleiner(u(10), u(6)), false);
  assert.equal(deutlichKleiner(u(10), u(5)), true);
  assert.equal(deutlichKleiner(u(100, 3), u(100, 0)), true);
  assert.equal(deutlichKleiner(u(100, 2), u(100, 0)), false);
  assert.equal(deutlichKleiner(u(1), u(0)), true);
  assert.equal(deutlichKleiner(u(0), u(0)), false);
  assert.equal(deutlichKleiner(u(5), u(50)), false);
  assert.equal(umfang({ tage: { a: { datum: 'a' } }, essen: { a: [{}, {}] } }).gesamt, 2); // leerer Tag zählt nicht
});

// ---------- 3. Datierte Sicherungen ----------
test('Datierte Sicherung: der Stand von gestern bleibt beim ersten Abgleich heute erhalten, einmal pro Tag', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  const gestern = plusTage(heute(), -1);
  box.dateien[H].zeit = `${gestern}T12:00:00Z`;
  S.state.tage[D].schritte = 1;
  await gleiche();
  assert.equal(gesichert(`/sicherung/${tagesName(gestern)}`).daten.tage[D].schritte, 5000);
  assert.equal(gesichert().daten.tage[D].schritte, 1);
  await gleiche();
  assert.deepEqual(namen('/sicherung'), [tagesName(gestern), 'fitness-sicherung.json']);
});

test('Es bleiben die letzten 14; fremde Dateien im Ordner werden nie gelöscht', async () => {
  beginn();
  await nimm('A'); await fuelle();
  for (let i = 0; i < 16; i++) lege(`/sicherung/${tagesName(plusTage('2026-11-01', i))}`, 'x');
  for (let i = 10; i < 26; i++) lege(`/sicherung/fitness-sicherung-2026-11-01_1200${i}-ersetzt.json`, 'x');
  lege('/sicherung/meine-notiz.json', 'x'); lege('/sicherung/fitness-sicherung-2026-11-01 (1).json', 'x');
  S.cloud.letzterAbgleich = '2026-11-20T10:00:00Z';
  assert.equal((await gleiche()).ok, true);
  const da = namen('/sicherung');
  assert.equal(da.filter((n) => /^fitness-sicherung-\d{4}-\d\d-\d\d\.json$/.test(n)).length, 14);
  assert.equal(da.filter((n) => /ersetzt/.test(n)).length, 14);
  assert.ok(!da.includes(tagesName('2026-11-02')) && da.includes(tagesName('2026-11-03')) && da.includes('meine-notiz.json') && da.includes('fitness-sicherung-2026-11-01 (1).json'));
  assert.equal(ueberzaehlig(da.map((name) => ({ name }))).length, 0);
});

test('Ältere Sicherung holen: Der bisherige Stand wird einmal aufgehoben, danach kein Einspruch', async () => {
  beginn();
  await nimm('A'); await fuelle(3, 0); await gleiche();
  box.dateien[`/sicherung/${tagesName('2026-11-20')}`] = { ...box.dateien[H] };
  await fuelle(20); await gleiche();
  assert.deepEqual((await cloud.fruehereSicherungen()).map((x) => x.datum), ['2026-11-20']);
  assert.equal((await cloud.standHolen(tagesName('2026-11-20'))).abgleich.ok, true);
  assert.equal(umfang(S.state).tage, 3);
  assert.equal(umfang(gesichert().daten).tage, 3);
  const alt = namen('/sicherung').filter((n) => /ersetzt/.test(n));
  assert.equal(alt.length, 1);
  assert.equal(umfang(gesichert(`/sicherung/${alt[0]}`).daten).tage, 20);
});

test('Datum der Kopie: Berliner Tag, nicht von heute, nicht doppelt; Reihenfolge neueste zuerst', () => {
  const h = (geaendert) => [{ name: 'fitness-sicherung.json', geaendert }];
  assert.equal(tagesKopie(h('2026-12-01T23:30:00Z'), '2026-12-03'), tagesName('2026-12-02'));
  assert.equal(tagesKopie(h('2026-12-01T23:30:00Z'), '2026-12-02'), null);
  assert.equal(tagesKopie([...h('2026-12-01T10:00:00Z'), { name: tagesName('2026-12-01') }], '2026-12-02'), null);
  assert.equal(tagesKopie([], '2026-12-02'), null);
  assert.deepEqual(fruehere([{ name: tagesName('2026-12-01') }, { name: 'x.json' }, { name: 'fitness-sicherung-2026-12-01_101112-ersetzt.json' }, { name: tagesName('2026-12-02') }]).map((x) => [x.datum, x.art, x.uhrzeit]),
    [['2026-12-02', 'tag', null], ['2026-12-01', 'tag', null], ['2026-12-01', 'ersetzt', '10:11']]);
});

// ---------- 4. Nur Echtdaten ----------
test('Wechsel auf Testdaten an jeder Stelle des Abgleichs: nie Testdaten in der Dropbox, echte Daten unverändert', async () => {
  for (let stelle = 1; stelle <= 40; stelle++) {
    beginn();
    await nimm('A'); await fuelle();
    S.state.einstellungen.autoImportOhneVorschau = true;
    await speichern(); await gleiche();
    lege('/eingang/import-auto-2026-11-17.txt', auto('2026-11-17', { schritte: 7777 }));
    let n = 0;
    box.hook = async () => { if (++n === stelle) { box.hook = null; await wechsleModus('demo'); } };
    await gleiche();
    const fertig = !!box.hook;
    box.hook = null;
    if (!fertig) assert.equal(S.modus, 'demo');
    for (const [p, f] of Object.entries(box.dateien)) if (p.startsWith('/sicherung/')) assert.ok(JSON.parse(f.inhalt).daten.tage[D], `Stelle ${stelle}: ${p}`);
    assert.deepEqual(Object.keys(bank('fitness-app').get('tage')).length, 20, `Stelle ${stelle}`);
    if (S.modus === 'demo') { await wechsleModus('echt'); }
    assert.equal((await gleiche()).ok, true, `Stelle ${stelle}`);
    assert.equal(gesichert().daten.tage['2026-11-17'].schritte, 7777, `Stelle ${stelle}`);
    assert.deepEqual(namen('/eingang'), []);
    if (fertig) { assert.ok(stelle > 10); return; }
  }
  assert.fail('Abgleich mit mehr als 40 Anfragen');
});

test('Im Testdaten-Modus startet kein Abgleich und keine Entscheidung', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche(); await wechsleModus('demo');
  box.log = [];
  assert.equal((await gleiche()).ok, false);
  await assert.rejects(cloud.standHolen());
  assert.deepEqual(box.log, []);
  await wechsleModus('echt');
});

// ---------- 5. Zweites Gerät und Auto-Importe ----------
test('Anderes Gerät hat hochgeladen: nachfragen, nichts überschreiben; beide Entscheidungen verlieren nichts', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  await nimm('B'); await gleiche(); await cloud.standHolen();
  S.state.tage[D].schritte = 222; await gleiche();
  await nimm('A'); S.state.tage[D].schritte = 111;
  box.log = [];
  let r = await gleiche();
  assert.equal(r.sperre.art, 'anderes');
  assert.deepEqual(uploads(), []);
  assert.match(cloudScreen().knoten.outerHTML, /anderes Gerät/);
  await cloud.standBehalten();
  assert.equal(gesichert().daten.tage[D].schritte, 111);
  const ersetzt = () => namen('/sicherung').filter((n) => /ersetzt/.test(n)).map((n) => gesichert(`/sicherung/${n}`).daten.tage[D].schritte);
  assert.deepEqual(ersetzt(), [222]);
  assert.equal((await gleiche()).ok, true);

  await new Promise((ok) => { setTimeout(ok, 1100); }); // anderer Dateiname (Sekunde)
  await nimm('B');
  assert.equal((await gleiche()).sperre.art, 'anderes');
  await cloud.standHolen();
  assert.equal(S.state.tage[D].schritte, 111);
  assert.deepEqual(ersetzt(), [222, 222]);
});

test('Anderes Gerät ist während des Abgleichs schneller: Konflikt wird erkannt', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  const fremd = structuredClone(S.state); fremd.tage[D].schritte = 333;
  lege('/eingang/import-auto-2026-11-17.txt', auto('2026-11-17', { schritte: 7777 }));
  S.state.einstellungen.autoImportOhneVorschau = true; S.state.tage[D].schritte = 1;
  box.hook = async (a, p) => { if (a === 'upload' && p === H) { box.hook = null; lege(H, sicherungText(fremd, 'x', { geraet: 'anderes' })); } };
  assert.equal((await gleiche()).sperre.art, 'anderes');
  assert.equal(gesichert().daten.tage[D].schritte, 333);
  assert.deepEqual(namen('/eingang'), ['import-auto-2026-11-17.txt']); // bleibt für das Gerät, das am Ende gilt
});

test('Auto-Import: Die Datei wird erst verschoben, wenn die Sicherung mit dem Wert liegt', async () => {
  beginn();
  await nimm('A'); await fuelle(); S.state.einstellungen.autoImportOhneVorschau = true; await gleiche();
  lege('/eingang/import-auto-2026-11-17.txt', auto('2026-11-17', { schritte: 7777 }));
  box.hook = async (a, p) => { if (a === 'upload' && p === H) throw new TypeError('kein Netz'); };
  assert.equal((await gleiche()).ok, false);
  assert.deepEqual(namen('/eingang'), ['import-auto-2026-11-17.txt']);
  box.hook = null; box.log = [];
  assert.equal((await gleiche()).ok, true);
  assert.deepEqual(namen('/erledigt'), ['import-auto-2026-11-17.txt']);
  assert.ok(box.log.indexOf(`upload ${H}`) < box.log.findIndex((x) => x.startsWith('move_v2')));
  assert.equal(gesichert().daten.tage['2026-11-17'].schritte, 7777);
});

test('Auto-Importe auf zwei Geräten: beim Behalten werden die des anderen nachgetragen, Handwerte bleiben', async () => {
  beginn();
  await nimm('A'); await fuelle(); S.state.einstellungen.autoImportOhneVorschau = true; await gleiche();
  await nimm('B'); await gleiche(); await cloud.standHolen();
  lege('/eingang/import-auto-2026-11-17.txt', auto('2026-11-17', { schritte: 7777, bauch_cm: 95 }));
  lege('/eingang/import-auto-2026-11-18.txt', auto('2026-11-18', { schritte: 8888 }));
  await gleiche();
  await nimm('A');
  Object.assign(S.state.tage['2026-11-18'], { schritte: 1234, herkunft: { schritte: 'manuell' } });
  lege('/eingang/import-auto-2026-11-19.txt', auto('2026-11-19', { schritte: 9999 }));
  assert.equal((await gleiche()).sperre.art, 'anderes');
  assert.deepEqual(namen('/eingang'), ['import-auto-2026-11-19.txt']);
  const r = await cloud.standBehalten();
  assert.equal(r.nachgetragen, 1);
  const t = gesichert().daten.tage;
  assert.deepEqual([t['2026-11-17'].schritte, t['2026-11-18'].schritte, t['2026-11-19'].schritte], [7777, 1234, 9999]);
  assert.equal(gesichert().daten.messungen.find((m) => m.datum === '2026-11-17').bauch_cm, 95);
});

test('Von Hand übernommene Datei: bleibt bis zur Sicherung liegen und kommt nach „Stand holen“ wieder', async () => {
  beginn();
  await nimm('A'); await fuelle(); await gleiche();
  lege('/eingang/import-auto-2026-11-17.txt', auto('2026-11-17', { schritte: 7777 }));
  await gleiche();
  assert.equal(S.eingang.length, 1);
  await cloud.erledigeNachSicherung(S.eingang[0]);
  assert.deepEqual([S.eingang.length, namen('/eingang').length], [0, 1]);
  const fremd = structuredClone(S.state); fremd.tage[D].schritte = 333;
  lege(H, sicherungText(fremd, 'x', { geraet: 'anderes' }));
  await neustart();
  assert.equal((await gleiche()).sperre.art, 'anderes');
  await cloud.standHolen();
  assert.equal(S.eingang.length, 1); // Wert fehlt im geholten Stand: Datei wird wieder angeboten
  await cloud.erledigeNachSicherung(S.eingang[0]);
  await gleiche();
  assert.deepEqual([S.eingang.length, namen('/eingang').length, namen('/erledigt').length, S.cloud.erledigen.length], [0, 0, 1, 0]);
});

test('Nachtragen ohne Auto-Werte ändert nichts; Hindernis-Regeln', () => {
  const s = { tage: {} };
  assert.deepEqual(autoNachtragen(s, { tage: { [D]: { schritte: 1, herkunft: { schritte: 'manuell' } } } }), { state: s, tage: 0 });
  const voll = { gesamt: 20 }, leer = { gesamt: 0 };
  assert.equal(hindernis({ c: { rev: 'a' }, haupt: {}, eigen: false, basis: leer, lokal: voll }), null);
  assert.equal(hindernis({ c: { rev: 'a' }, haupt: {}, eigen: false, basis: null, lokal: voll }), 'anderes');
  assert.equal(hindernis({ c: {}, haupt: null, eigen: false, fruehereDa: false, basis: null, lokal: leer }), null);
});
