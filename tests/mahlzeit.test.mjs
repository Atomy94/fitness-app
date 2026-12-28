// Importtyp "mahlzeit" und Mahlzeiten in stand.md (erfundene Werte)
import test from 'node:test';
import assert from 'node:assert/strict';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { neuesLebensmittel } from '../js/core/lebensmittel.js';
import { tagWerte, setzeQuelle } from '../js/core/essen.js';
import { exportDaten, standDatei } from '../js/core/claude-dateien.js';
import { vergleichTag } from '../js/core/vergleich.js';
import { stand, MO, DI } from './hilfe.mjs';

const T = `${MO}T20:00:00`;
function basis() {
  const s = stand();
  s.lebensmittel = [
    neuesLebensmittel({ id: 'sk', name: 'Skyr natur', kcal: 60, fett_g: 0.2, ges_fett_g: 0.1, kh_g: 4, zucker_g: 4, ballaststoffe_g: 0, eiweiss_g: 11, salz_g: 0.1, portionen: [{ name: '1 Becher', gramm: 450 }] }),
    neuesLebensmittel({ id: 'b1', name: 'Brot', marke: 'Eins', kcal: 200 }), neuesLebensmittel({ id: 'b2', name: 'Brot', marke: 'Zwei', kcal: 250 }),
  ];
  s.rezepte = [{ id: 'ch', name: 'Chili Meal Prep', bezug: '100g', kcal: 100, eiweiss_g: 8, topf_g: 3000 }, { id: 'sh', name: 'Shake', bezug: 'portion', portion: 'ein Glas', kcal: 120 }];
  s.essen = {}; s.vorlagen = [];
  return s;
}
const lies = (...eintraege) => leseImport(`${KOPF}\n${JSON.stringify({ eintraege })}`);
const mahl = (eintraege, x = {}) => ({ typ: 'mahlzeit', datum: MO, mahlzeit: 'Abendessen', eintraege, ...x });
const los = (s, ...e) => { const r = lies(...e); assert.deepEqual(r.fehler, []); return verarbeite(s, r.eintraege, { jetzt: T }); };

test('gültig: Beispiel aus der Vorgabe, Zuordnung zu Rezept und Lebensmittel, Vorschau', () => {
  const s = basis();
  const r = los(s, mahl([{ name: 'chili  meal prep', gramm: 583 }, { name: 'Skyr natur', gramm: 50 }]));
  assert.deepEqual([r.fehler, r.posten[0].art, r.posten[0].titel], [[], 'neu', 'Abendessen, 09.11.2026']);
  assert.deepEqual(r.posten[0].felder.map((f) => f.neu), ['Chili Meal Prep, 583 g · 583 kcal', 'Skyr natur, 50 g · 30 kcal']);
  const t = tagWerte(r.state, MO);
  assert.deepEqual([t.kcal, t.eiweiss_g, t.ernaehrung_quelle, t.mindestens.includes('fett_g')], [613, 52.1, 'app', true]);
  assert.deepEqual(s.essen, {}); // erst „Übernehmen“ speichert
  assert.deepEqual([r.state.essen[MO][0].erstellt, vergleichTag(r.state, MO).vonClaude], [T, 2]);
});

test('Menge mit Einheit: Brüche, Portionen, Topf', () => {
  const r = los(basis(), mahl([{ name: 'Chili Meal Prep', menge: '1/6', einheit: 'Topf' }, { name: 'Skyr natur', menge: '0,5', einheit: '1 becher' }, { name: 'Shake', menge: 2, einheit: 'Portion' }], { mahlzeit: 'snacks' }));
  assert.deepEqual(r.fehler, []);
  assert.deepEqual(r.state.essen[MO].map((e) => [Math.round(e.werte.kcal), e.mahlzeit]), [[500, 'Snacks'], [135, 'Snacks'], [240, 'Snacks']]);
});

test('unbekannter Name: Fehler mit Vorschlag, nichts gespeichert, auch die übrigen Einträge nicht', () => {
  const s = basis();
  const r = los(s, { typ: 'tag', datum: MO, kcal: 2000 }, mahl([{ name: 'Skyr natur', gramm: 50 }, { name: 'Skyr naturell', gramm: 50 }]));
  assert.equal(r.fehler.length, 1);
  assert.match(r.fehler[0], /„Skyr naturell“: kein Lebensmittel oder Rezept/);
  assert.equal(r.state, s);
  assert.deepEqual([s.essen, s.tage[MO]?.kcal], [{}, undefined]);
  assert.match(los(s, mahl([{ name: 'Brot', gramm: 50 }])).fehler[0], /mehrmals.*Eins, Zwei/);
  assert.equal(los(s, mahl([{ name: 'Brot', marke: 'zwei', gramm: 100 }])).state.essen[MO][0].werte.kcal, 250);
  assert.match(los(s, mahl([{ name: 'Shake', gramm: 100 }])).fehler[0], /kein bekanntes Gewicht.*Portion/);
  assert.match(los(s, mahl([{ name: 'Skyr natur', menge: 1, einheit: 'Dose' }])).fehler[0], /Becher, g/);
});

test('eigene Nährwerte legen ein neues Lebensmittel an; bei bekanntem Namen gelten die gespeicherten', () => {
  const s = basis();
  const r = los(s, mahl([{ name: 'Reis gekocht', gramm: 200, kcal: 130, eiweiss_g: 2.7 }, { name: 'reis gekocht', gramm: 50 }, { name: 'Skyr natur', gramm: 100, kcal: 900 }]));
  assert.deepEqual(r.fehler, []);
  const neu = r.state.lebensmittel.at(-1);
  assert.deepEqual([neu.name, neu.quelle, neu.kcal, neu.unvollstaendig, r.state.lebensmittel.length], ['Reis gekocht', 'Claude', 130, true, 4]);
  assert.deepEqual(r.state.essen[MO].map((e) => Math.round(e.werte.kcal)), [260, 65, 60]);
  assert.ok(r.posten[0].felder.some((f) => f.feld === 'hinweis' && /gespeicherten Nährwerte/.test(f.neu)));
});

test('Lebensmittel und Rezept aus demselben Block, auch wenn sie nach der Mahlzeit stehen', () => {
  const r = los(basis(), mahl([{ name: 'Testquark', gramm: 100 }]), { typ: 'lebensmittel', name: 'Testquark', kcal: 70 });
  assert.deepEqual([r.fehler, r.posten.map((p) => p.typ), r.state.essen[MO][0].werte.kcal], [[], ['mahlzeit', 'lebensmittel'], 70]);
});

test('derselbe Import zweimal trägt nichts doppelt ein; zwei gleiche in einem Import zählen beide', () => {
  const zwei = mahl([{ name: 'Skyr natur', gramm: 50 }, { name: 'Skyr natur', gramm: 50 }]);
  const einmal = los(basis(), zwei).state;
  assert.equal(einmal.essen[MO].length, 2);
  const nochmal = los(einmal, zwei);
  assert.deepEqual([nochmal.posten[0].art, nochmal.state.essen[MO].length], ['gleich', 2]);
  assert.equal(los(einmal, mahl([{ name: 'Skyr natur', gramm: 60 }])).state.essen[MO].length, 3);
});

test('ungültige Angaben werden beim Prüfen abgelehnt', () => {
  const f = (e) => lies(e).fehler.join(' ');
  assert.match(f(mahl([{ name: 'X', gramm: 5 }], { mahlzeit: 'Brunch' })), /unbekannte Mahlzeit/);
  assert.match(f(mahl([])), /mindestens einem Eintrag/);
  assert.match(f(mahl([{ gramm: 5 }])), /braucht einen "name"/);
  assert.match(f(mahl([{ name: 'X' }])), /genau eine Mengenangabe/);
  assert.match(f(mahl([{ name: 'X', gramm: 5, menge: 1, einheit: 'g' }])), /genau eine Mengenangabe/);
  assert.match(f(mahl([{ name: 'X', gramm: -5 }])), /außerhalb/);
  assert.match(f(mahl([{ name: 'X', menge: '1/0', einheit: 'Topf' }])), /Bruch/);
  assert.match(f(mahl([{ name: 'X', menge: 1 }])), /einheit/);
  assert.match(f(mahl([{ name: 'X', gramm: 5, fett_g: 500 }])), /pro 100 g/);
  assert.match(f({ typ: 'mahlzeit', datum: MO, eintraege: [{ name: 'X', gramm: 5 }] }), /"mahlzeit" fehlt/);
  assert.match(f(mahl([{ name: 'X', gramm: 5 }], { datum: '2026-13-01' })), /Datum/);
});

test('Tag wechselt von Yazio zur App: Hinweis in der Vorschau', () => {
  const s = basis();
  s.tage[MO] = { datum: MO, kcal: 2100 };
  const e = mahl([{ name: 'Skyr natur', gramm: 50 }]);
  const hinweis = (r) => r.posten[0].felder.some((f) => f.feld === 'hinweis');
  assert.equal(hinweis(los(s, e)), true);
  setzeQuelle(s.einstellungen, 'import', MO);
  assert.equal(hinweis(los(s, e)), false);
});

test('stand.md: Mahlzeiten, Summe der 8 Werte und Yazio-Werte daneben', () => {
  const s = basis();
  s.tage[MO] = { datum: MO, kcal: 2100 };
  s.tage[DI] = { datum: DI, kcal: 1900 };
  const st = los(s, mahl([{ name: 'Chili Meal Prep', menge: '1/6', einheit: 'Topf' }, { name: 'Brot', marke: 'Eins', gramm: 33.33 }])).state;
  const [mo, di] = exportDaten(st, DI, 7).tage;
  assert.deepEqual(mo.mahlzeiten, { Abendessen: [{ name: 'Chili Meal Prep', gramm: 500, menge: '1/6 Topf', kcal: 500, eiweiss_g: 40 }, { name: 'Brot', marke: 'Eins', gramm: 33.3, kcal: 67, eiweiss_g: null }] });
  assert.deepEqual([mo.app_tagessumme.kcal, mo.app_tagessumme.mindestens, mo.yazio_tageswerte], [567, ['eiweiss_g'], { kcal: 2100 }]);
  assert.deepEqual([di.mahlzeiten, di.app_tagessumme, di.yazio_tageswerte], [undefined, undefined, undefined]);
  const text = standDatei(st, MO, '20:00', '1');
  assert.match(text, /## Essen heute[\s\S]*- Abendessen: Chili Meal Prep, 1\/6 Topf \(500 g\): 500 kcal, 40 g Eiweiß[\s\S]*Summe:\*\* Kalorien 567 kcal[\s\S]*Eiweiß mind\. 40/);
  assert.doesNotMatch(standDatei(st, DI, '20:00', '1'), /## Essen heute/);
});
