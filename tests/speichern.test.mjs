// Speichern bei getrennter Datenbank-Verbindung (iOS trennt sie manchmal im Hintergrund). Alle Werte sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import './dom-nachbau.mjs';

const banken = {};
let verbindungen = [], kaputt = false;
globalThis.indexedDB = { open(name) {
  const m = (banken[name] ||= new Map());
  const db = { getrennt: false, createObjectStore() {}, transaction() {
    if (db.getrennt || kaputt) throw new Error('The database connection is closing.');
    const neu = [];
    const tx = { objectStore: () => ({
      get: (k) => { const a = {}; queueMicrotask(() => { a.result = structuredClone(m.get(k)); a.onsuccess(); }); return a; },
      put: (v, k) => neu.push(() => m.set(k, v)), delete: (k) => neu.push(() => m.delete(k)), clear: () => neu.push(() => m.clear()) }) };
    // abbruch: Die Verbindung geht verloren, während der Vorgang schon läuft
    setImmediate(() => { if (db.abbruch) { db.getrennt = true; tx.error = null; tx.onabort(); } else { neu.forEach((f) => f()); tx.oncomplete(); } });
    return tx;
  } };
  verbindungen.push(db);
  const anfrage = { result: db };
  queueMicrotask(() => anfrage.onsuccess());
  return anfrage;
} };
globalThis.localStorage = { getItem: () => null, setItem() {} };

const { S, laden, verbinde, speichern, speichereEntwurf, setzeState } = await import('../js/store.js');
const db = await import('../js/db.js');
const meldungen = [];
verbinde({ zeichne() {}, meldung: (t) => meldungen.push(t) });
await laden();
const echt = banken['fitness-app'];

test('Getrennte Verbindung: Eingabe wird trotzdem gespeichert, ohne Meldung', async () => {
  for (const art of ['getrennt', 'abbruch']) {
    verbindungen.at(-1)[art] = true;
    const vorher = verbindungen.length, tag = art === 'getrennt' ? '2026-11-09' : '2026-11-10';
    S.state.tage[tag] = { schritte: 7000 };
    assert.equal(await speichern('tage'), true);
    assert.equal(echt.get('tage')[tag].schritte, 7000, art);
    assert.equal(verbindungen.length, vorher + 1, 'genau einmal neu geöffnet');
  }
  verbindungen.at(-1).getrennt = true;
  S.entwurf = { einheit: 'Kraft A' };
  assert.equal(await speichereEntwurf(), true);
  assert.equal(echt.get('entwurf').einheit, 'Kraft A');
  verbindungen.at(-1).getrennt = true;
  assert.equal((await db.lies('fitness-app', ['entwurf'])).entwurf.einheit, 'Kraft A');
  assert.deepEqual(meldungen, []);
});

test('Speichern geht gar nicht: Meldung auch beim Training, kein Import-Erfolg, danach geht es weiter', async () => {
  kaputt = true;
  const vorher = S.state;
  assert.equal(await speichern('tage'), false);
  assert.equal(await speichereEntwurf(), false);
  await assert.rejects(setzeState({ ...structuredClone(S.state), tage: {} }), /nichts geändert/);
  assert.equal(S.state, vorher);
  assert.equal(meldungen.length, 3);
  assert.ok(meldungen.every((t) => /fehlgeschlagen/.test(t) && !/neu öffnen/.test(t)));
  kaputt = false;
  S.state.tage['2026-11-11'] = { schritte: 8000 };
  assert.equal(await speichern('tage'), true);
  assert.equal(echt.get('tage')['2026-11-11'].schritte, 8000);
});
