// Essen erfassen: Tageswerte aus Einträgen, Mengen, Vorlagen, Wiederholen, getrennt von den Yazio-Werten (erfundene Werte)
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAHLZEITEN, mahlzeitJetzt, neuerEintrag, wiederhole, trageEin, ersetzeEintrag, loescheEintrag, mengeText, summe, tagWerte, alleTage, zuletztVerwendet, letzteMenge, favoriten, speichereVorlage, vorlagenFuer, nutzeVorlage, vomVortag, auswahlVon, eintraegeAm } from '../js/core/essen.js';
import { alsAuswahl, neuesLebensmittel, parseMenge } from '../js/core/lebensmittel.js';
import { tagBewertung, naehrwerte, wochenWertung } from '../js/core/bewertung.js';
import { tagWertung, streak } from '../js/core/wertung.js';
import { wochenWerte } from '../js/core/checkin.js';
import { exportDaten, sicherungText } from '../js/core/claude-dateien.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { ergaenze } from '../js/core/state.js';
import { fmt } from '../js/core/zahl.js';
import { stand, MO, DI, MI, SPAETER } from './hilfe.mjs';

const VOLL = { kcal: 100, fett_g: 2, ges_fett_g: 1, kh_g: 10, zucker_g: 5, ballaststoffe_g: 3, eiweiss_g: 8, salz_g: 0.123 };
function basis() {
  const s = stand();
  s.lebensmittel = [
    neuesLebensmittel({ id: 'a', name: 'Alpha', ...VOLL, portionen: [{ name: '1 Stück', gramm: 50 }] }),
    neuesLebensmittel({ id: 'b', name: 'Beta', kcal: 200, eiweiss_g: 20 }), // unvollständig
  ];
  s.rezepte = [{ id: 'r', name: 'Eintopf', bezug: '100g', ...VOLL, topf_g: 3000 }, { id: 'p', name: 'Shake', bezug: 'portion', portion: '300 ml', kcal: 120 }];
  s.essen = {}; s.vorlagen = [];
  return s;
}
const lm = (s, id) => alsAuswahl(s.lebensmittel.find((x) => x.id === id));
const rz = (s, id) => alsAuswahl(s.rezepte.find((x) => x.id === id), 'rezept');
const T = `${MO}T08:00:00`;

test('Tageswerte: Summe aller Einträge, Stück, Gramm und Topf-Anteil', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 2, 'Stück', 'Frühstück', T), neuerEintrag(rz(s, 'r'), parseMenge('1/6'), 'Topf', 'Abendessen', T), neuerEintrag(lm(s, 'a'), parseMenge('12,5'), 'g', 'Snacks', T)]);
  const t = tagWerte(s, MO);
  assert.deepEqual([t.kcal, t.eiweiss_g, t.salz_g, t.ernaehrung_quelle, t.mindestens], [613, 49, 0.75, 'app', undefined]);
  assert.equal(neuerEintrag(lm(s, 'a'), 0, 'g', 'Snacks', T), null);
  assert.equal(neuerEintrag(lm(s, 'a'), 1, 'Dose', 'Snacks', T), null);
});

test('Unvollständige Einträge zählen mit; betroffene Werte tragen „mind.“', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 100, 'g', 'Snacks', T), neuerEintrag(lm(s, 'b'), 100, 'g', 'Snacks', T)]);
  const n = Object.fromEntries(naehrwerte(tagBewertung(s, MO, SPAETER)).map((x) => [x.feld, x]));
  assert.deepEqual([n.kcal.wert, n.kcal.mindestens, n.fett_g.wert, n.fett_g.mindestens], [300, false, 2, true]);
  // kein Eintrag kennt den Wert: unbekannt statt 0
  const nurB = summe([neuerEintrag(lm(s, 'b'), 100, 'g', 'Snacks', T)]);
  assert.equal(nurB.werte.fett_g, undefined);
  assert.equal(nurB.mindestens.includes('fett_g'), false);
});

test('Yazio-Werte und App-Werte vermischen sich nie; ohne Einträge gilt wieder der Import', () => {
  const s = basis();
  s.tage[MO] = { datum: MO, kcal: 2200, eiweiss_g: 170, zucker_g: 40, ungenau: true, schritte: 6000, gewicht_kg: 90 };
  const vorher = structuredClone(s.tage[MO]);
  assert.deepEqual(tagWerte(s, MO), { ...s.tage[MO], ernaehrung_quelle: 'import' });
  trageEin(s, MO, [neuerEintrag(lm(s, 'b'), 100, 'g', 'Snacks', T)]);
  const t = tagWerte(s, MO);
  assert.deepEqual([t.kcal, t.eiweiss_g, t.zucker_g, t.ungenau, t.schritte, t.gewicht_kg], [200, 20, undefined, undefined, 6000, 90]);
  // Import nach dem Eintragen: landet im Tag, ändert die App-Werte nicht, Vorschau weist darauf hin
  const r = verarbeite(s, leseImport(`${KOPF}\n${JSON.stringify({ eintraege: [{ typ: 'tag', datum: MO, kcal: 2300 }] })}`).eintraege);
  assert.equal(r.state.tage[MO].kcal, 2300);
  assert.equal(tagWerte(r.state, MO).kcal, 200);
  assert.ok(r.posten[0].felder.some((f) => f.feld === 'hinweis'));
  assert.deepEqual(s.tage[MO], vorher);
  loescheEintrag(s, MO, s.essen[MO][0].id);
  assert.equal(s.essen[MO], undefined);
  assert.equal(tagWerte(s, MO).kcal, 2200);
});

test('Bewertung, Wochenschnitt, Check-in, Streak und Export nutzen die App-Werte, auch ohne Tageseintrag', () => {
  const s = basis();
  s.tage[DI] = { datum: DI, kcal: 2000, eiweiss_g: 180 };
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 2200, 'g', 'Mittagessen', T)]); // 2.200 kcal, 176 g Eiweiß
  assert.equal(tagBewertung(s, MO, SPAETER).ernaehrung, 'gruen');
  assert.equal(tagWertung(s, MO, SPAETER).teile.kcal, 100);
  assert.equal(wochenWertung(s, MO, SPAETER).kcalSchnitt, 2100);
  assert.equal(wochenWerte(s, MO, SPAETER).kcal, 2100);
  assert.doesNotThrow(() => streak(s, MI));
  assert.deepEqual(alleTage(s).map((t) => [t.datum, t.kcal]), [[MO, 2200], [DI, 2000]]);
  const e = exportDaten(s, DI, 7);
  assert.deepEqual(e.tage.map((t) => [t.datum, t.kcal, t.ernaehrung_quelle]), [[MO, 2200, 'app'], [DI, 2000, 'import']]);
  assert.equal(JSON.parse(sicherungText(s, 'x')).daten.essen[MO].length, 1);
});

test('Eingetragenes bleibt, wenn sich das Lebensmittel ändert; Wiederholen nimmt die neuen Werte', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 2, 'Stück', 'Frühstück', T)]);
  s.lebensmittel[0].kcal = 120;
  assert.equal(tagWerte(s, MO).kcal, 100);
  const neu = wiederhole(s, s.essen[MO][0], 'Snacks', `${DI}T09:00:00`);
  assert.deepEqual([neu.werte.kcal, neu.mahlzeit, neu.erstellt], [120, 'Snacks', `${DI}T09:00:00`]);
  assert.notEqual(neu.id, s.essen[MO][0].id);
  // Portion gibt es nicht mehr: Gramm zählen
  s.lebensmittel[0].portionen = [];
  const g = wiederhole(s, s.essen[MO][0], 'Snacks', T);
  assert.deepEqual([g.menge, g.einheit, g.werte.kcal], [100, 'g', 120]);
  // Lebensmittel gelöscht: festgehaltene Werte, Menge bleibt änderbar
  s.lebensmittel = [];
  const alt = s.essen[MO][0];
  assert.equal(Math.round(wiederhole(s, alt, 'Snacks', T).werte.kcal), 100);
  assert.equal(Math.round(neuerEintrag(auswahlVon(s, alt), 1, 'Stück', 'Snacks', T).werte.kcal), 50);
  // Rezept pro Portion ohne Gewicht, gelöscht
  const p = neuerEintrag(rz(s, 'p'), 2, 'Portion', 'Snacks', T);
  s.rezepte = [];
  assert.equal(neuerEintrag(auswahlVon(s, p), 1, 'Portion', 'Snacks', T).werte.kcal, 120);
});

test('Ändern behält Platz, Kennung und Uhrzeit', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 100, 'g', 'Snacks', T), neuerEintrag(lm(s, 'b'), 100, 'g', 'Snacks', T)]);
  const id = s.essen[MO][0].id;
  ersetzeEintrag(s, MO, id, neuerEintrag(lm(s, 'a'), 50, 'g', 'Abendessen', 'spaeter'));
  assert.deepEqual([s.essen[MO][0].id, s.essen[MO][0].erstellt, s.essen[MO][0].menge, s.essen[MO][0].mahlzeit], [id, T, 50, 'Abendessen']);
});

test('Zuletzt verwendet: diese Mahlzeit zuerst, jedes nur einmal, mit der letzten Menge', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 100, 'g', 'Frühstück', T), neuerEintrag(rz(s, 'r'), 0.25, 'Topf', 'Abendessen', T)]);
  trageEin(s, DI, [neuerEintrag(lm(s, 'a'), 150, 'g', 'Frühstück', T), neuerEintrag(lm(s, 'b'), 30, 'g', 'Snacks', T)]);
  assert.deepEqual(zuletztVerwendet(s, 'Frühstück', MI).map((e) => [e.name, e.menge]), [['Alpha', 150], ['Beta', 30], ['Eintopf', 0.25]]);
  assert.equal(zuletztVerwendet(s, 'Abendessen', MI)[0].name, 'Eintopf');
  assert.deepEqual(letzteMenge(s, 'rezept', 'r'), { menge: 0.25, einheit: 'Topf' });
  assert.equal(letzteMenge(s, 'rezept', 'p'), null);
  s.lebensmittel = s.lebensmittel.filter((x) => x.id !== 'b');
  assert.equal(zuletztVerwendet(s, 'Snacks', MI).some((e) => e.name === 'Beta'), false);
  s.rezepte[0].favorit = true; s.lebensmittel[0].favorit = true;
  assert.deepEqual(favoriten(s).map(({ x }) => x.name), ['Alpha', 'Eintopf']);
});

test('Vorlagen: speichern, überschreiben, sortieren, mit einem Aufruf eintragen', () => {
  const s = basis();
  trageEin(s, MO, [neuerEintrag(lm(s, 'a'), 2, 'Stück', 'Frühstück', T), neuerEintrag(lm(s, 'b'), 50, 'g', 'Frühstück', T)]);
  speichereVorlage(s, 'Mein Frühstück', 'Frühstück', eintraegeAm(s, MO, 'Frühstück'));
  speichereVorlage(s, 'Abendbrot', 'Abendessen', eintraegeAm(s, MO, 'Frühstück').slice(0, 1));
  assert.deepEqual(vorlagenFuer(s, 'Frühstück').map((v) => v.name), ['Mein Frühstück', 'Abendbrot']);
  nutzeVorlage(s, s.vorlagen[0], DI, 'Snacks', `${DI}T10:00:00`);
  assert.deepEqual(eintraegeAm(s, DI, 'Snacks').map((e) => e.name), ['Alpha', 'Beta']);
  assert.equal(new Set([...s.essen[MO], ...s.essen[DI]].map((e) => e.id)).size, 4);
  assert.equal(s.vorlagen[0].zuletzt, `${DI}T10:00:00`);
  speichereVorlage(s, 'mein frühstück', 'Frühstück', eintraegeAm(s, MO, 'Frühstück').slice(0, 1));
  assert.deepEqual([s.vorlagen.length, s.vorlagen[0].eintraege.length], [2, 1]);
  assert.equal(vomVortag(s, DI, 'Frühstück').length, 2);
});

test('Mengentexte und Mahlzeit nach Uhrzeit', () => {
  const m = (menge, einheit, gramm) => mengeText({ menge, einheit, gramm }, fmt);
  assert.deepEqual([m(1 / 6, 'Topf', 500), m(0.5, 'Dose', 127.5), m(1.5, 'Stück', 180), m(583, 'g', 583), m(1, 'Portion', null), m(0.45, 'Topf', 900)],
    ['1/6 Topf (500 g)', '1/2 Dose (128 g)', '1,5 Stück (180 g)', '583 g', '1 Portion', '0,45 Topf (900 g)']);
  assert.deepEqual([60, 7 * 60, 12 * 60, 16 * 60, 19 * 60, 23 * 60].map(mahlzeitJetzt), ['Snacks', 'Frühstück', 'Mittagessen', 'Snacks', 'Abendessen', 'Snacks']);
  assert.ok([60, 700, 1100].every((x) => MAHLZEITEN.includes(mahlzeitJetzt(x))));
});

test('Ältere Stände bekommen leere Einträge und Vorlagen', () => {
  const alt = ergaenze({ tage: {}, rezepte: [], einstellungen: { start: '2026-01-05', plan: {} } }, '2026-11-14');
  assert.deepEqual([alt.essen, alt.vorlagen], [{}, []]);
});
