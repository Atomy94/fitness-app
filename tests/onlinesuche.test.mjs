// Online-Suche bei Open Food Facts (nachgebaute Antworten, erfundene Werte) und Fehlwert-Regel
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sucheOnline, suchWoerter, produktArt, fehlwertRegel, holeProdukt, SUCHEN_JE_MINUTE } from '../js/core/barcode.js';
import { neuesLebensmittel, suche } from '../js/core/lebensmittel.js';

const CODE = '4001234567891';
const antwort = (status, json) => ({ status, ok: status < 300, json: async () => json });
const treffer = (name, kcal, mehr = {}) => ({ code: CODE, product_name: name, brands: ['xx:Test_Marke', 'xx:Zwei'], quantity: '500 g', nutriments: kcal === null ? {} : { 'energy-kcal_100g': kcal }, ...mehr });
const frage = (url) => new URL(url).searchParams;

test('Suche: eine Anfrage, deutsche Produkte, höchstens 20, nur Suchtext und App-Kennung', async () => {
  const rufe = [];
  const r = await sucheOnline(' Test-Skyr! ', { version: '9.9', fetch: async (url, o) => { rufe.push({ url, o }); return antwort(200, { hits: [treffer('A', null), treffer('B', 60), ...Array.from({ length: 30 }, (_, i) => treffer(`C${i}`, 70))] }); } });
  assert.equal(rufe.length, 1);
  assert.equal(new URL(rufe[0].url).origin, 'https://search.openfoodfacts.org');
  assert.deepEqual([frage(rufe[0].url).get('q'), frage(rufe[0].url).get('langs'), frage(rufe[0].url).get('page_size')], ['test skyr countries:"en:germany"', 'de', '20']);
  assert.deepEqual(rufe[0].o.headers, { 'X-User-Agent': 'Fitness-App/9.9' });
  assert.deepEqual([rufe[0].o.credentials, rufe[0].o.referrerPolicy], ['omit', 'no-referrer']);
  assert.equal(r.treffer.length, 20);
  assert.equal(r.treffer[0].produkt.name, 'B');
  assert.equal(r.treffer.at(-1).produkt.name, 'A'); // ohne Kalorien ans Ende
  assert.deepEqual([r.treffer[0].marken, r.treffer[0].packung, r.treffer[0].produkt.marke, r.treffer[0].produkt.barcode], ['Test Marke, Zwei', '500 g', 'Test Marke', CODE]);
});

test('Ohne deutsche Treffer einmal ohne Land, sonst „leer“; deutscher Name geht vor', async () => {
  const q = [];
  const r = await sucheOnline('x1', { version: '1', fetch: async (url) => { q.push(frage(url).get('q')); return antwort(200, { hits: q.length === 1 ? [] : [treffer('Oats', 370, { product_name_de: 'Haferflocken' })] }); } });
  assert.deepEqual(q, ['x1 countries:"en:germany"', 'x1']);
  assert.equal(r.treffer[0].produkt.name, 'Haferflocken');
  assert.equal((await sucheOnline('x1', { version: '1', fetch: async () => antwort(200, { hits: [] }) })).art, 'leer');
  assert.equal((await sucheOnline(' !? ', { version: '1', fetch: () => assert.fail('keine Anfrage') })).art, 'leer');
  assert.equal(suchWoerter('Müsli: "ja!" AND (1,5 %)'), 'müsli ja and 1 5');
});

test('429, ohne Netz, Störung; eigenes Limit von 10 je Minute', async () => {
  const art = async (fetch) => (await sucheOnline('x', { version: '1', fetch })).art;
  assert.equal(await art(async () => antwort(429, {})), 'warten');
  assert.equal(await art(async () => { throw new TypeError('Load failed'); }), 'offline');
  assert.equal(await art(async () => { throw Object.assign(new Error(), { name: 'TimeoutError' }); }), 'stoerung');
  assert.equal(await art(async () => antwort(503, {})), 'stoerung');
  assert.equal(await art(async () => antwort(200, { errors: [] })), 'stoerung');
  const zeiten = [];
  let zeit = 0, rufe = 0;
  const los = async () => (await sucheOnline('x', { version: '1', zeiten, jetzt: () => zeit, fetch: async () => { rufe++; return antwort(200, { hits: [treffer('A', 1)] }); } })).art;
  for (let i = 0; i < SUCHEN_JE_MINUTE; i++) assert.equal(await los(), 'gefunden');
  assert.deepEqual([await los(), rufe], ['warten', 10]);
  zeit = 60000;
  assert.equal(await los(), 'gefunden');
});

test('Fehlwert-Regel: tierisch und Öl fehlend = 0, pflanzlich und unbekannt leer', async () => {
  assert.equal(produktArt(['en:dairies', 'en:lean-quark']), 'tierisch');
  assert.equal(produktArt(['en:plant-based-foods', 'en:olive-oils']), 'oel');
  assert.equal(produktArt(['en:plant-based-foods', 'en:cereals']), null);
  assert.equal(produktArt(['en:meats', 'en:meat-analogues']), null);
  assert.equal(produktArt(undefined), null);
  const regel = (werte, k) => { const l = { ...werte }; return { ...fehlwertRegel(l, k), l }; };
  const quark = regel({ kcal: 66, fett_g: 0.2, zucker_g: 4 }, ['en:dairies']);
  assert.deepEqual(quark.felder, ['kh_g', 'ballaststoffe_g', 'salz_g']);
  assert.deepEqual([quark.l.ballaststoffe_g, quark.l.zucker_g, quark.l.eiweiss_g, quark.l.ges_fett_g], [0, 4, undefined, undefined]); // Eiweiß und Fett sind nie einfach 0
  assert.equal(regel({ kcal: 820, fett_g: 91 }, ['en:olive-oils']).l.eiweiss_g, 0);
  assert.deepEqual(regel({ kcal: 370 }, ['en:plant-based-foods']).l, { kcal: 370 });
  assert.deepEqual(regel({}, ['en:eggs']).l, {}); // ohne Nährwerttabelle nichts erfinden
  // Gilt auch beim Scannen
  const r = await holeProdukt(CODE, { version: '1', fetch: async () => antwort(200, { status: 1, product: { product_name: 'Testquark', categories_tags: ['en:dairies'], nutriments: { 'energy-kcal_100g': 66 } } }) });
  assert.deepEqual([r.regel.art, r.produkt.ballaststoffe_g], ['tierisch', 0]);
});

test('Gespeicherter Treffer ist offline findbar; gesucht wird nur auf Knopfdruck', async () => {
  const r = await sucheOnline('x', { version: '1', fetch: async () => antwort(200, { hits: [treffer('Testskyr', 60)] }) });
  const l = neuesLebensmittel(r.treffer[0].produkt);
  assert.deepEqual([l.quelle, suche([l], 'testskyr marke')[0]?.id], ['Open Food Facts', l.id]);
  const essen = readFileSync('js/ui/essen.js', 'utf8');
  assert.equal(essen.match(/onlineSuchen\(/g).length, 1);
  assert.match(essen, /onclick: online \}/);
});
