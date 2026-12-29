// „An Claude schicken“: Tagestext (js/core/tagestext.js) und Kopieren/Teilen (js/ui/schicken.js)
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom-nachbau.mjs';
import { tagesText, restZeile } from '../js/core/tagestext.js';
import { stand, kraft, cardio, DI, MI } from './hilfe.mjs';

globalThis.location = { hash: '' };
const geraet = {};
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: geraet });
const { verbinde } = await import('../js/store.js');
const { anClaude, schickenKnopf } = await import('../js/ui/schicken.js');
const meldungen = [];
verbinde({ zeichne: () => {}, meldung: (t) => meldungen.push(t) });

const eintrag = (mahlzeit, name, extra = {}) => ({ id: name, mahlzeit, name, menge: 200, einheit: 'g', gramm: 200, werte: { kcal: 120, fett_g: 1, ges_fett_g: 0.5, kh_g: 8, zucker_g: 7.5, ballaststoffe_g: 0, eiweiss_g: 22, salz_g: 0.2 }, ...extra });

test('Voller Tag: alles aus der Vorgabe steht im Text', () => {
  const s = stand();
  s.tage[DI] = { datum: DI, gewicht_kg: 90, schlaf_h: 7.5, schlaf_qualitaet: 4, schritte: 6500 };
  s.essen = { [DI]: [eintrag('Snacks', 'Skyr'), eintrag('Frühstück', 'Brötchen', { marke: 'Bäcker', menge: 2, einheit: 'Stück', gramm: 120 })] };
  s.messungen = [{ id: 'm', datum: DI, bauch_cm: 101.5 }];
  s.trainings = [kraft(DI, 'Kraft A', { dauer_min: 32, uebungen: [
    { name: 'Kurzhantel-Rudern', saetze: [{ kg: 16, wdh: 12 }, { kg: 18, wdh: 10 }], notiz: 'sauber' },
    { name: 'Klimmzüge', saetze: [{ band: 'rot', wdh: 6 }] }, { name: 'Seitstütz', saetze: [{ sek: 40 }, { sek: 35 }] }] }),
  cardio(DI, 'Laufband', 30, { km: 3.2, puls_schnitt: 120, puls_max: 141 })];
  const t = tagesText(s, DI, { uhrzeit: '20:15' });
  for (const z of ['TAGESSTAND Dienstag, 10. November 2026, Stand 20:15 Uhr (Tag läuft noch)', 'Modus: Normal', 'Gewicht: 90,0 kg', 'Bauchumfang: 101,5 cm', 'Qualität 4 von 5', 'Schritte: 6.500 (Ziel 5.000)', 'NÄHRWERTE (aus der App)',
    '- Kohlenhydrate: 16 g (kein Ziel)', '- Zucker: 15 g (kein Ziel)', '- Brötchen (Bäcker), 2 Stück (120 g), 120 kcal', '- Skyr, 200 g, 120 kcal',
    'Kraft A · 32 Min.', '- Kurzhantel-Rudern: 16 kg × 12 · 18 kg × 10 (sauber)', '- Klimmzüge: Band rot × 6', '- Seitstütz: 40 / 35 Sek.', 'Laufband\n- Dauer: 30 Min.\n- Ø-Puls: 120\n- Max. Puls: 141\n- Strecke: 3,2 km']) assert.ok(t.includes(z), `fehlt: ${z}\n${t}`);
  for (const n of ['Kalorien', 'Fett', 'Gesättigte Fette', 'Kohlenhydrate', 'Zucker', 'Ballaststoffe', 'Eiweiß', 'Salz']) assert.match(t, new RegExp(`^- ${n}: .+\\(.+\\)$`, 'm'));
  assert.match(t, /^- Salz: .+\nVerbleibend: [\d.]+ kcal bis Ziel \(max\. [\d.]+ bis grün\), \d+ g Eiweiß$/m, 'direkt nach den Nährwerten');
  assert.ok(t.indexOf('Frühstück:') < t.indexOf('Snacks:'));
  assert.doesNotMatch(t, /undefined|null|NaN|Testdaten/);
});

test('Leerer Tag, Bauch nur wenn heute gemessen, Import-Quelle, Modus und Testdaten', () => {
  const s = stand();
  s.messungen = [{ id: 'm', datum: DI, bauch_cm: 101 }];
  let t = tagesText(s, MI);
  assert.match(t, /Gewicht: –/); assert.match(t, /Schlaf: –/); assert.match(t, /Keine Einträge in der App/);
  assert.doesNotMatch(t, /Bauchumfang: |undefined|null|NaN|\(aus/);
  s.tage[MI] = { datum: MI, kcal: 1500, ernaehrung_quelle: 'import' };
  s.essen = { [MI]: [eintrag('Mittagessen', 'Chili')] };
  s.einstellungen.modi = [{ art: 'minimal', von: MI, bis: MI }];
  t = tagesText(s, MI, { testdaten: true });
  assert.match(t, /Modus: Minimalversion \(bis 11\.11\.2026\)/);
  assert.match(t, /NÄHRWERTE \(aus dem Import\)/); assert.match(t, /Kalorien: 1\.500 kcal/); assert.match(t, /zählen heute nicht mit/); assert.match(t, /erfundene Testdaten/);
});

test('Verbleibend: bis Ziel und Obergrenze, drüber, erreicht, fehlende und unvollständige Werte', () => {
  const zeile = (tag) => restZeile({ tag, ziele: { kcal: { ziel: 2200, max: 2450 }, eiweiss: { ziel: 160 } } });
  assert.equal(zeile({ kcal: 1325, eiweiss_g: 94 }), 'Verbleibend: 875 kcal bis Ziel (max. 1.125 bis grün), 66 g Eiweiß');
  assert.equal(zeile({ kcal: 1324.6, eiweiss_g: 93.6 }), 'Verbleibend: 875 kcal bis Ziel (max. 1.125 bis grün), 66 g Eiweiß');
  assert.equal(zeile({}), 'Verbleibend: 2.200 kcal bis Ziel (max. 2.450 bis grün), 160 g Eiweiß');
  assert.equal(zeile({ kcal: 2300, eiweiss_g: 165 }), 'Verbleibend: 0 kcal bis Ziel (100 drüber, max. 150 bis grün), Eiweißziel erreicht');
  assert.equal(zeile({ kcal: 2500, eiweiss_g: 160 }), 'Verbleibend: 0 kcal (50 über der Obergrenze grün), Eiweißziel erreicht');
  assert.equal(zeile({ kcal: 2200 }), 'Verbleibend: 0 kcal bis Ziel (max. 250 bis grün)');
  assert.match(zeile({ kcal: 1000, eiweiss_g: 50, mindestens: ['kcal'] }), /höchstens/);
});

test('Training: fehlende Werte ergeben keine Zeile, geschätzte Strecke mit „ca.“, Geplantes bleibt geplant', () => {
  const s = stand();
  assert.match(tagesText(s, DI), /TRAINING\nNoch nichts eingetragen, geplant: /);
  s.trainings = [cardio(DI, 'Laufband', 30), cardio(DI, 'Spaziergang', 45, { km: 4, km_geschaetzt: true }),
    kraft(DI, 'Kraft A', { uebungen: [{ name: 'Goblet Squat', saetze: [{ kg: 16, wdh: 12 }, { kg: 16, wdh: 10 }] }, { name: 'Dips', saetze: [] }] })];
  const t = tagesText(s, DI);
  assert.match(t, /\nLaufband\n- Dauer: 30 Min\.\nSpaziergang\n- Dauer: 45 Min\.\n- Strecke: ca\. 4 km\n/);
  assert.match(t, /- Goblet Squat: 16 kg × 12 \/ 10/);
  assert.doesNotMatch(t, /Puls|Dips|geplant|undefined|null|NaN/);
});

let kopiert, geteilt, ablauf;
beforeEach(() => {
  kopiert = null; geteilt = null; ablauf = []; meldungen.length = 0;
  geraet.clipboard = { writeText: async (t) => { ablauf.push('kopieren'); kopiert = t; } };
  geraet.share = async (d) => { ablauf.push('teilen'); geteilt = d; };
});

test('Teilen: kopiert und teilt sofort im selben Antippen, nur Text', async () => {
  const p = anClaude('Hallo');
  assert.deepEqual(ablauf, ['kopieren', 'teilen'], 'beides ohne Warten gestartet');
  await p;
  assert.deepEqual([kopiert, geteilt, meldungen], ['Hallo', { text: 'Hallo' }, []]);
});

test('Ohne Teilen-Menü oder bei Abbruch: kopiert mit Hinweis; geht beides nicht, wird das gesagt', async () => {
  delete geraet.share;
  await anClaude('A');
  geraet.share = async () => { throw new Error('AbortError'); };
  await anClaude('B');
  assert.deepEqual([kopiert, meldungen], ['B', ['Kopiert – in Claude einfügen', 'Kopiert – in Claude einfügen']]);
  geraet.clipboard = undefined; delete geraet.share; meldungen.length = 0;
  const { createElement } = document;
  document.createElement = (n) => Object.assign(createElement.call(document, n), { select() {}, remove() {} }); // Ersatzweg über ein Textfeld
  await anClaude('C');
  document.createElement = createElement;
  assert.deepEqual(meldungen, ['Teilen und Kopieren nicht möglich']);
});

test('Knopf baut den Text erst beim Antippen; nichts geht an einen Server', async () => {
  let n = 1;
  const k = schickenKnopf(() => `Stand ${n}`);
  n = 2;
  await k.hoerer.click({});
  assert.equal(kopiert, 'Stand 2');
  for (const f of ['js/ui/schicken.js', 'js/core/tagestext.js']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /fetch\(|XMLHttp|sendBeacon|https?:/);
});
