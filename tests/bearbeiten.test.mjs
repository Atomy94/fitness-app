// Gespeicherte Krafteinheit bearbeiten: Sätze, Notizen, Zeiten, Neuberechnung (js/core/bearbeiten.js, js/ui/bearbeiten.js)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './dom-nachbau.mjs';
import { bearbeitung, passtZu, istGeaendert, satzArt, neuerSatz, bearbeitungFehler, uebernehme } from '../js/core/bearbeiten.js';
import { uebungsVerlaeufe, markiereRekorde } from '../js/core/kraft.js';
import { kraftIndex } from '../js/core/kraftindex.js';
import { exportDaten, standDatei } from '../js/core/claude-dateien.js';
import { zeitAuswertung } from '../js/core/satzzeit.js';
import { heute, plusTage } from '../js/core/datum.js';
import { stand, kraft } from './hilfe.mjs';

globalThis.location = { hash: '' };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
globalThis.indexedDB = { open() { const a = {}; queueMicrotask(() => { a.error = new Error('kein Speicher'); a.onerror(); }); return a; } };
const { S, verbinde } = await import('../js/store.js');
const { trainingScreen } = await import('../js/ui/training.js');
console.error = () => {}; // der Speicher fehlt hier absichtlich
const meldungen = [];
verbinde({ zeichne: () => {}, meldung: (t) => meldungen.push(t) });

const D = heute();
const zeit = (start, dauer, pause) => ({ start: `${D}T${start}`, dauer_sek: dauer, pause_sek: pause });
const live = () => kraft(D, 'Kraft A', { id: 'live', start: `${D}T17:00:00`, ende: `${D}T17:20:00`, dauer_min: 20, uebungen: [
  { name: 'Liegestütze', pause_geplant_sek: 60, saetze: [{ wdh: 10, kg: 0, ...zeit('17:00:00', 40, 62) }, { wdh: 99, kg: 0, ...zeit('17:02:00', 41, 70) }], notiz: 'zügig' },
  { name: 'Kurzhantel-Rudern', saetze: [{ wdh: 10, kg: 16, ...zeit('17:05:00', 30, null) }] },
  { name: 'Seitstütz', saetze: [{ sek: 40 }] }] });
let s;
beforeEach(() => {
  s = stand();
  s.trainings = [kraft(plusTage(D, -14), 'Kraft A', { uebungen: [{ name: 'Liegestütze', saetze: [{ wdh: 10, kg: 0 }, { wdh: 10, kg: 0 }] }] }), live()];
  S.state = s; S.entwurf = null; meldungen.length = 0;
});
const t = () => s.trainings[1];

test('Satz ändern: nur der Wert ändert sich, alle Zeiten bleiben', () => {
  const vorher = structuredClone(t());
  const b = bearbeitung(t());
  assert.equal(istGeaendert(b), false);
  b.uebungen[0].saetze[1].wdh = 9;
  assert.equal(t().uebungen[0].saetze[1].wdh, 99, 'vor dem Speichern bleibt die Einheit unberührt');
  assert.equal(bearbeitungFehler(b), '');
  uebernehme(t(), b);
  vorher.uebungen[0].saetze[1].wdh = 9;
  assert.deepEqual(t(), vorher);
});

test('Satz hinzufügen ohne Zeiten, Satz löschen lässt die übrigen Zeiten stehen', () => {
  const b = bearbeitung(t());
  b.uebungen[0].saetze.push(neuerSatz(b.uebungen[0].saetze.at(-1)));
  assert.deepEqual(b.uebungen[0].saetze[2], { wdh: 99, kg: 0 });
  b.uebungen[0].saetze.splice(1, 1);
  uebernehme(t(), b);
  assert.deepEqual(t().uebungen[0].saetze, [{ wdh: 10, kg: 0, ...zeit('17:00:00', 40, 62) }, { wdh: 99, kg: 0 }]);
  const a = zeitAuswertung(t());
  assert.deepEqual([a.satzSek, a.pauseSek, a.gesamtSek, t().dauer_min], [70, 62, 1200, 20]);
  assert.deepEqual(neuerSatz({ sek: 40, dauer_sek: 41 }), { sek: 40 });
  assert.deepEqual(neuerSatz(undefined), { wdh: null, kg: 0 });
});

test('Übung ohne Sätze entfällt, die ganze Einheit nicht; fehlende Werte werden gemeldet', () => {
  const b = bearbeitung(t());
  b.uebungen[2].saetze = [];
  assert.equal(bearbeitungFehler(b), '');
  b.uebungen[1].saetze[0].wdh = null;
  assert.match(bearbeitungFehler(b), /Kurzhantel-Rudern, Satz 1: Bitte die Wiederholungen/);
  b.uebungen[1].saetze[0].wdh = 12;
  uebernehme(t(), b);
  assert.deepEqual(t().uebungen.map((u) => u.name), ['Liegestütze', 'Kurzhantel-Rudern']);
  const leer = bearbeitung(t());
  leer.uebungen.forEach((u) => { u.saetze = []; });
  assert.match(bearbeitungFehler(leer), /Mindestens ein Satz/);
  // Übung, die schon ohne Sätze importiert wurde, bleibt samt Notiz
  t().uebungen.push({ name: 'Dehnen', saetze: [], notiz: 'locker' });
  uebernehme(t(), bearbeitung(t()));
  assert.equal(t().uebungen.at(-1).notiz, 'locker');
});

test('Art der Sätze und veraltete Arbeitskopie', () => {
  assert.deepEqual([satzArt([{ sek: 3 }]), satzArt([{ wdh: 3, band: 'rot' }]), satzArt([{ wdh: 3, kg: 2 }]), satzArt([])], ['sek', 'band', 'kg', 'kg']);
  const b = bearbeitung(t());
  assert.ok(passtZu(b, t()));
  t().uebungen[0].saetze[0].wdh = 11; // z. B. durch einen Import
  assert.equal(passtZu(b, t()), false);
});

// ---------- Oberfläche ----------
const text = (k) => (k.tag === null ? k.text : k.kinder.map(text).join(' '));
const zeige = (...a) => { const r = trainingScreen(a); r.knoten.alle((k) => k.tag === 'div').forEach((k) => { k.querySelector = () => null; }); return r; };
const knopf = (el, name) => el.alle((k) => k.tag === 'button' && (text(k).includes(name) || k.attrs['aria-label'] === name))[0];
const eingabe = (el, i, wert) => { const f = el.alle((k) => k.tag === 'input')[i]; f.classList = { toggle() {} }; f.value = wert; f.hoerer.change(); };

test('Knopf „Bearbeiten“ → ändern → speichern: Bestwert, Kraft-Index, stand.md und nächster Vorschlag stimmen', () => {
  const detail = zeige('einheit', 'live').knoten;
  assert.ok(detail.alle((k) => k.tag === 'a' && k.attrs.href === '#training/bearbeiten/live' && text(k).includes('Bearbeiten')).length);
  const lies = () => {
    const v = uebungsVerlaeufe(s).find((x) => x.key === 'liegestütze');
    return { rekorde: markiereRekorde(v.eintraege)[1].rekorde.map((r) => r.text), index: Math.round(kraftIndex(s, D).at(-1).index), exportiert: exportDaten(s, D, 28).trainings.flatMap((x) => x.uebungen).filter((u) => u.name === 'Liegestütze').at(-1).saetze[1].wdh };
  };
  const vorher = lies();
  assert.deepEqual([vorher.rekorde, vorher.exportiert], [['99 Wdh.'], 99]);

  const { knoten, zurueck } = zeige('bearbeiten', 'live');
  assert.equal(zurueck, 'training/einheit/live');
  eingabe(knoten, 3, '12'); // Liegestütze, Satz 2: kg, Wdh., kg, [Wdh.]
  assert.match(text(zeige('einheit', 'live').knoten), /noch nicht gespeichert/);
  knopf(knoten, 'Änderungen speichern').hoerer.click();
  assert.equal(location.hash, '#training/einheit/live');
  assert.deepEqual(meldungen, ['Änderungen gespeichert']);

  const nachher = lies();
  assert.deepEqual([nachher.rekorde, nachher.exportiert], [['12 Wdh.'], 12]);
  assert.ok(nachher.index < vorher.index, `${nachher.index} < ${vorher.index}`);
  assert.doesNotMatch(standDatei(s, D), /"wdh": ?99/);

  // Die nächste Einheit schlägt die korrigierten Werte vor
  const start = zeige('start', 'Kraft A', plusTage(D, 1)).knoten;
  knopf(start, 'Sätze eintragen');
  s.einstellungen.plan.einheiten['Kraft A'] = [{ name: 'Liegestütze', saetze: 2, wdh: '8-15', kg: null }];
  globalThis.window.scrollTo = () => {};
  knopf(zeige('start', 'Kraft A', plusTage(D, 1)).knoten, 'Sätze eintragen').hoerer.click();
  assert.deepEqual(S.entwurf.uebungen[0].saetze.map((x) => x.wdh), [10, 12]);
});

test('Satz löschen, hinzufügen und Notiz in der Oberfläche; Abbrechen ohne Änderung fragt nicht', async () => {
  let k = zeige('bearbeiten', 'live').knoten;
  await knopf(k, 'Abbrechen').hoerer.click();
  assert.equal(location.hash, '#training/einheit/live');
  k = zeige('bearbeiten', 'live').knoten;
  knopf(k, 'Satz 2 löschen').hoerer.click();
  k.alle((x) => x.tag === 'button' && text(x).includes('+ Satz'))[1].hoerer.click();
  const notiz = k.alle((x) => x.tag === 'label' && text(x).includes('Notiz zur Übung'))[0].alle((x) => ['input', 'textarea'].includes(x.tag))[0];
  notiz.value = 'sauber'; notiz.hoerer.change();
  knopf(k, 'Änderungen speichern').hoerer.click();
  assert.deepEqual(t().uebungen.map((u) => u.saetze.length), [1, 2, 1]);
  assert.equal(t().uebungen[0].notiz, 'sauber');
});

test('Ersetzte Einheiten und Cardio haben keinen Knopf „Bearbeiten“', () => {
  s.trainings.push(kraft(D, 'Kraft B', { id: 'ersatz', ersetzt: true }), { id: 'c', typ: 'cardio', datum: D, art: 'Laufband', dauer_min: 30 });
  for (const id of ['ersatz', 'c']) assert.doesNotMatch(zeige('einheit', id).knoten.outerHTML, /training\/bearbeiten/);
  assert.match(text(zeige('bearbeiten', 'weg').knoten), /gibt es nicht mehr/);
});
