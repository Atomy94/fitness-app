// Lebensmittel: Vollständigkeit, Mengen, Portionen, Rezept-Anteile, Suche, Import, lebensmittel.md (erfundene Werte)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { neuesLebensmittel, pruefeVollstaendig, fehlendeWerte, barcodeLesen, parseMenge, einheitName, portionsGramm, alsAuswahl, berechne, suche, mischePortionen, WERT_FELDER } from '../js/core/lebensmittel.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { lebensmittelDatei, sicherungText, DATEI } from '../js/core/claude-dateien.js';
import { ergaenze, leererState, SAMMLUNGEN } from '../js/core/state.js';
import { demoState } from '../js/core/demo.js';

const block = (eintraege) => `${KOPF}\n${JSON.stringify({ eintraege })}`;
const VOLL = { kcal: 90, fett_g: 0.3, ges_fett_g: 0.1, kh_g: 20, zucker_g: 16, ballaststoffe_g: 2, eiweiss_g: 1.1, salz_g: 0 };
const nah = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} statt ${b}`);

test('Unvollständig, solange einer der 8 Werte fehlt; 0 ist ein Wert', () => {
  const l = neuesLebensmittel({ name: 'Banane', ...VOLL });
  assert.equal(l.unvollstaendig, false);
  delete l.salz_g;
  pruefeVollstaendig(l);
  assert.equal(l.unvollstaendig, true);
  assert.deepEqual(fehlendeWerte(l), ['salz_g']);
  assert.deepEqual(WERT_FELDER, ['kcal', 'fett_g', 'ges_fett_g', 'kh_g', 'zucker_g', 'ballaststoffe_g', 'eiweiss_g', 'salz_g']);
});

test('Mengen: Komma, Brüche, gemischte Zahlen, Unsinn', () => {
  for (const [text, wert] of [['120', 120], ['1,5', 1.5], ['1.5', 1.5], ['1.200', 1200], ['1/6', 1 / 6], [' 1 / 6 ', 1 / 6], ['½', 0.5], ['1½', 1.5], ['1 1/2', 1.5], ['⅙', 1 / 6], ['11/2', 5.5], [2, 2]]) nah(parseMenge(text), wert);
  for (const text of ['', ' ', '0', '-2', '1/0', '0/4', 'abc', '1/2/3', '/6', '1/', null, undefined, NaN]) assert.equal(parseMenge(text), null, String(text));
});

test('Portionen: Gramm, Stück und halbe Dose', () => {
  const a = alsAuswahl(neuesLebensmittel({ name: 'Banane', ...VOLL, portionen: [{ name: '1 Stück', gramm: 120 }, { name: 'Handvoll', gramm: 30 }] }));
  assert.deepEqual(a.einheiten.map((e) => e.name), ['Stück', 'Handvoll', 'g']);
  nah(berechne(a, 2, 'Stück').werte.kcal, 216);
  assert.equal(berechne(a, 2, 'Stück').gramm, 240);
  nah(berechne(a, 150, 'g').werte.kh_g, 30);
  assert.equal(berechne(a, 1, 'Dose'), null);
  assert.equal(berechne(a, null, 'g'), null);
  assert.equal(einheitName('½ Dose'), '½ Dose');
});

test('Unvollständiges Lebensmittel: bekannte Werte zählen, fehlende werden genannt und nicht als 0 gerechnet', () => {
  const r = berechne(alsAuswahl(neuesLebensmittel({ name: 'Keks', kcal: 400, eiweiss_g: 6 })), 50, 'g');
  assert.deepEqual(r.werte, { kcal: 200, eiweiss_g: 3 });
  assert.deepEqual(r.fehlt, ['fett_g', 'ges_fett_g', 'kh_g', 'zucker_g', 'ballaststoffe_g', 'salz_g']);
});

test('Rezepte: Anteil eines Topfs, Gramm und Portion', () => {
  const chili = { id: 'r1', name: 'Chili', bezug: '100g', kcal: 80, topf_g: 3000 };
  const a = alsAuswahl(chili, 'rezept');
  assert.deepEqual(a.einheiten.map((e) => e.name), ['Topf', 'g']);
  const sechstel = berechne(a, parseMenge('1/6'), 'Topf');
  nah(sechstel.gramm, 500); nah(sechstel.werte.kcal, 400);
  nah(berechne(a, 583, 'g').werte.kcal, 466.4);
  // pro Portion, Gewicht steht im Text
  const salat = alsAuswahl({ id: 'r2', name: 'Salat', bezug: 'portion', portion: '1 Dose (400 g)', kcal: 480, topf_g: 1600 }, 'rezept');
  assert.deepEqual(salat.einheiten.map((e) => e.name), ['Portion', 'Topf', 'g']);
  nah(berechne(salat, 0.5, 'Portion').werte.kcal, 240);
  nah(berechne(salat, 200, 'g').werte.kcal, 240);
  nah(berechne(salat, 0.25, 'Topf').werte.kcal, 480);
  // pro Portion ohne Gewicht: nur Portionen möglich, Gramm wäre geraten
  const shake = alsAuswahl({ id: 'r3', name: 'Shake', bezug: 'portion', portion: '300 ml', kcal: 120, topf_g: 900 }, 'rezept');
  assert.deepEqual(shake.einheiten.map((e) => e.name), ['Portion']);
  const p = berechne(shake, 2, 'Portion');
  assert.equal(p.gramm, null); assert.equal(p.werte.kcal, 240);
  assert.equal(portionsGramm({ portion: '2 große Teller' }), null);
  assert.equal(portionsGramm({ portion: '350 g', portion_g: 340 }), 340);
});

test('Suche: Umlaute egal, Tippfehler erlaubt, beste Treffer zuerst', () => {
  const l = (name, marke = '', barcode = '') => ({ name, marke, barcode });
  const liste = [l('Milchreis'), l('Reis roh'), l('Hüttenkäse', 'Beispielhof'), l('Haferflocken'), l('Magerquark', 'Beispielhof'), l('Äpfel'), l('Eier', '', '4001234567890'), l('Süßkartoffel'), l('Quinoa')];
  const namen = (t) => suche(liste, t).map((x) => x.name);
  assert.deepEqual(namen('reis'), ['Reis roh', 'Milchreis']);
  for (const t of ['Hüttenkäse', 'huttenkase', 'huettenkaese', 'hüttenkäse beispielhof', 'beispielhof hütten', 'käse']) assert.equal(namen(t)[0], 'Hüttenkäse', t);
  assert.deepEqual(namen('aepfel'), ['Äpfel']);
  assert.deepEqual(namen('suesskart'), ['Süßkartoffel']);
  for (const t of ['haferflokcen', 'haverflocken', 'haferfloken', 'hafrf']) assert.equal(namen(t)[0], 'Haferflocken', t);
  assert.equal(namen('margerquark')[0], 'Magerquark');
  assert.deepEqual(namen('qui'), ['Quinoa']);
  assert.deepEqual(namen('4001234567890'), ['Eier']);
  assert.deepEqual(namen('schokolade'), []);
  assert.deepEqual(namen('xyz'), []);
  assert.equal(namen('').length, liste.length);
});

test('Suche bleibt bei 2.000 Lebensmitteln schnell genug zum Tippen', () => {
  const liste = Array.from({ length: 2000 }, (_, i) => ({ name: `Beispielprodukt ${i} Haferflocken zart`, marke: `Marke ${i % 50}` }));
  const t0 = performance.now();
  assert.equal(suche(liste, 'haferflokcen zart').length, 2000);
  assert.ok(performance.now() - t0 < 1000);
});

test('Barcode: 8 bis 14 Ziffern, Leerzeichen und Striche egal', () => {
  assert.equal(barcodeLesen('4 001234-567890'), '4001234567890');
  assert.equal(barcodeLesen('12345670'), '12345670');
  for (const t of ['1234567', '123456789012345', '40012345678X0', '', null]) assert.equal(barcodeLesen(t), null);
});

test('Import lebensmittel: neu, ergänzen, unverändert, gleiche Namen verschiedener Marken', () => {
  const alt = leererState('2026-12-28');
  const imp = (st, e) => { const r = leseImport(block([].concat(e))); assert.equal(r.ok, true, r.fehler.join()); return verarbeite(st, r.eintraege); };
  let r = imp(alt, { typ: 'lebensmittel', name: 'Skyr', marke: 'Beispielhof', barcode: '4001234567890', kcal: 63, eiweiss_g: '10,8', portionen: [{ name: '1 Becher', gramm: 450 }] });
  assert.equal(alt.lebensmittel.length, 0, 'Vorschau ändert den Stand nicht');
  let l = r.state.lebensmittel[0];
  assert.deepEqual([r.posten[0].art, l.quelle, l.eiweiss_g, l.unvollstaendig, l.barcode], ['neu', 'Claude', 10.8, true, '4001234567890']);
  assert.ok(r.posten[0].felder.every((f) => typeof f.neu !== 'object'), 'Vorschau zeigt lesbaren Text');
  // gleicher Name + gleiche Marke: ergänzt; null ändert nichts; Quelle bleibt
  l.quelle = 'eigen';
  r = imp(r.state, { typ: 'lebensmittel', name: 'skyr', marke: 'beispielhof', kcal: null, fett_g: 0.2, ges_fett_g: 0.1, kh_g: 4, zucker_g: 4, ballaststoffe_g: 0, salz_g: 0.1, portionen: [{ name: '1 EL', gramm: 30 }] });
  l = r.state.lebensmittel[0];
  assert.deepEqual([r.state.lebensmittel.length, r.posten[0].art, l.name, l.kcal, l.unvollstaendig, l.quelle], [1, 'aenderung', 'Skyr', 63, false, 'eigen']);
  assert.deepEqual(l.portionen, [{ name: '1 Becher', gramm: 450 }, { name: '1 EL', gramm: 30 }]);
  r = imp(r.state, { typ: 'lebensmittel', name: 'Skyr', marke: 'Beispielhof', fett_g: 0.2, portionen: [{ name: '1 EL', gramm: 30 }] });
  assert.equal(r.posten[0].art, 'gleich');
  r = imp(r.state, { typ: 'lebensmittel', name: 'Skyr', marke: 'Andere', ...VOLL });
  assert.equal(r.state.lebensmittel.length, 2);
  // gleicher Barcode bei anderem Produkt: Hinweis in der Vorschau
  r = imp(r.state, { typ: 'lebensmittel', name: 'Quark', barcode: 4001234567890, ...VOLL });
  assert.ok(r.posten[0].felder.some((f) => f.feld === 'hinweis' && /Skyr/.test(f.neu)));
});

test('Import lebensmittel: Fehler verwerfen den ganzen Block', () => {
  const gut = { typ: 'lebensmittel', name: 'Reis', ...VOLL };
  for (const [e, muster] of [
    [{ typ: 'lebensmittel', kcal: 100 }, /Pflichtfeld "name"/],
    [{ ...gut, kcal: 1200 }, /außerhalb/],
    [{ ...gut, fett_g: -1 }, /außerhalb/],
    [{ ...gut, barcode: '12ab' }, /Barcode/],
    [{ ...gut, portionen: [{ name: '1 Stück' }] }, /gramm/],
    [{ ...gut, portionen: [{ gramm: 5 }] }, /name/],
    [{ ...gut, portionen: 'Stück' }, /Liste/],
  ]) {
    const r = leseImport(block([gut, e]));
    assert.equal(r.ok, false); assert.equal(r.eintraege.length, 0);
    assert.match(r.fehler.join(' '), muster);
  }
});

test('Import rezept: Topf- und Portionsgewicht', () => {
  const r = verarbeite(leererState('2026-12-28'), leseImport(block([{ typ: 'rezept', name: 'Chili', bezug: '100g', kcal: 80, topf_g: 3000, portion_g: 500 }])).eintraege);
  assert.deepEqual([r.state.rezepte[0].topf_g, r.state.rezepte[0].portion_g], [3000, 500]);
});

test('lebensmittel.md und Sicherung enthalten alle Lebensmittel; ältere Stände bekommen eine leere Liste', () => {
  const s = demoState('2026-11-25');
  s.lebensmittel.push(neuesLebensmittel({ name: 'Testkeks', kcal: 400 }));
  const text = lebensmittelDatei(s, '2026-11-25');
  for (const l of s.lebensmittel) assert.ok(text.includes(l.name), l.name);
  assert.match(text, /Testkeks[^\n]*400[^\n]*fehlt/);
  assert.equal(DATEI.lebensmittel, '/lebensmittel.md');
  assert.ok(SAMMLUNGEN.includes('lebensmittel'));
  assert.equal(JSON.parse(sicherungText(s, 'x')).daten.lebensmittel.length, s.lebensmittel.length);
  const alt = ergaenze({ tage: {}, rezepte: [], einstellungen: { start: '2026-01-05', plan: {} } }, '2026-11-14');
  assert.deepEqual(alt.lebensmittel, []);
});

test('Sicherheitsregel: nur eigene Dateien, Dropbox und Open Food Facts, keine eingebetteten Skripte oder Stile', () => {
  const html = readFileSync('index.html', 'utf8');
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const regel = Object.fromEntries(csp.split(';').map((r) => r.trim().split(/\s+/)).map(([n, ...w]) => [n, w]));
  assert.deepEqual(regel['default-src'], ["'none'"]);
  assert.deepEqual(regel['script-src'], ["'self'", "'wasm-unsafe-eval'"]);
  assert.deepEqual(regel['style-src'], ["'self'"]);
  assert.deepEqual(regel['connect-src'], ["'self'", 'https://api.dropboxapi.com', 'https://content.dropboxapi.com', 'https://world.openfoodfacts.org', 'https://search.openfoodfacts.org']);
  assert.ok(!/'unsafe|\*/.test(csp)); // 'wasm-unsafe-eval' erlaubt nur WebAssembly (Barcode-Erkennung)
  assert.ok(!/<script(?![^>]*src=)|\sstyle=|\son\w+=/.test(html));
});
