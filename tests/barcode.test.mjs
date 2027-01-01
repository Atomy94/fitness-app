// Barcodes prüfen, Open Food Facts lesen (nachgebaute Antworten, erfundene Werte), Verhalten ohne Netz, Merkliste
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { barcodeNorm, pruefzifferStimmt, upcELang, findeBarcode, produktAus, grammAusText, holeProdukt, offKennung, merke, vergiss, gemerkte } from '../js/core/barcode.js';
import { neuesLebensmittel, fehlendeWerte } from '../js/core/lebensmittel.js';

const CODE = '4001234567891';
const antwort = (status, json) => async () => ({ status, ok: status < 300, json: async () => json });
const NUTRI = { 'energy-kcal_100g': 250, fat_100g: '5.25', 'saturated-fat_100g': 1.2, carbohydrates_100g: 40, sugars_100g: 0, fiber_100g: 6, proteins_100g: 9.04, salt_100g: 1.234 };

test('Barcodes: Prüfziffer, UPC-A und UPC-E, Leerzeichen, Tippfehler', () => {
  assert.equal(barcodeNorm('4 001234 567891'), CODE);
  assert.equal(barcodeNorm('4001234567892'), null);
  assert.equal(barcodeNorm('036000291452', 'upc_a'), '0036000291452');
  assert.equal(barcodeNorm('96385074', 'ean_8'), '96385074');
  assert.equal(upcELang('04252614'), '042100005264');
  assert.equal(barcodeNorm('04252614', 'upc_e'), '0042100005264');
  assert.equal(upcELang('01234532'), null);
  for (const x of ['', 'Skyr', '123', '400123456789', null]) assert.equal(barcodeNorm(x), null, String(x));
  assert.equal(pruefzifferStimmt('12345'), false);
  const l = [neuesLebensmittel({ name: 'A', barcode: '036000291452' }), neuesLebensmittel({ name: 'ohne' })];
  assert.equal(findeBarcode(l, '0036000291452').name, 'A');
  assert.equal(findeBarcode(l, CODE), null);
});

test('Open Food Facts: alle 8 Werte, Marke, Portionen; 0 ist ein Wert', () => {
  const p = produktAus({ product_name: ' Testbrot ', brands: 'Marke A, Marke B', quantity: '500 g', serving_size: '1 Scheibe (50 g)', nutriments: NUTRI }, CODE);
  assert.deepEqual(p, { name: 'Testbrot', marke: 'Marke A', barcode: CODE, quelle: 'Open Food Facts', kcal: 250, fett_g: 5.3, ges_fett_g: 1.2, kh_g: 40, zucker_g: 0, ballaststoffe_g: 6, eiweiss_g: 9, salz_g: 1.23, portionen: [{ name: '1 Portion', gramm: 50 }, { name: '1 Packung', gramm: 500 }] });
  assert.equal(neuesLebensmittel(p).unvollstaendig, false);
});

test('kJ → kcal, fehlende und unmögliche Werte bleiben unbekannt', () => {
  assert.equal(produktAus({ nutriments: { 'energy-kj_100g': 1046 } }, CODE).kcal, 250);
  assert.equal(produktAus({ nutriments: { 'energy-kj_100g': 1046, 'energy-kcal_100g': 0 } }, CODE).kcal, 0);
  const l = neuesLebensmittel(produktAus({ product_name: 'X', nutriments: { fat_100g: 500, proteins_100g: -1, salt_100g: 'viel', sugars_100g: 3 } }, CODE));
  assert.deepEqual([l.zucker_g, l.unvollstaendig, fehlendeWerte(l).length], [3, true, 7]);
  assert.doesNotThrow(() => produktAus({}, CODE));
});

test('Mengenangaben auf Packungen', () => {
  assert.deepEqual(['400 g', '400g', '6 x 50 g', '0,5 l', '1.5 kg', '33 cl', '250 ml', 'ein Glas', '', '3 gute'].map(grammAusText), [400, 400, 300, 500, 1500, 330, 250, null, null, null]);
  // Tausenderpunkt nur bei g und ml
  assert.deepEqual(['1.000 g', '1,000 g', '2 x 1.500 ml', '1.000 kg', '0.125 g', '0.500 l', '62.5 g'].map(grammAusText), [1000, 1000, 3000, 1000, 0.1, 500, 62.5]);
});

test('Abfrage: nur Barcode und App-Kennung, richtige Adresse', async () => {
  let ruf;
  const r = await holeProdukt(CODE, { version: '9.9.9', fetch: async (url, o) => { ruf = { url, o }; return antwort(200, { status: 1, product: { product_name: 'Testbrot', nutriments: NUTRI } })(); } });
  assert.equal(r.art, 'gefunden');
  assert.equal(ruf.url, `https://world.openfoodfacts.org/api/v2/product/${CODE}.json?fields=product_name,product_name_de,brands,quantity,serving_size,nutriments,categories_tags`);
  assert.deepEqual(ruf.o.headers, { 'X-User-Agent': 'Fitness-App/9.9.9' });
  assert.deepEqual([ruf.o.credentials, ruf.o.referrerPolicy], ['omit', 'no-referrer']);
  assert.equal(offKennung('1.0', 'kontakt@example.org\n(ü)'), 'Fitness-App/1.0 (kontakt@example.org)');
});

test('Nicht gefunden, Störung, ohne Netz und Zeitüberschreitung', async () => {
  const hole = async (fetch) => (await holeProdukt(CODE, { version: '1', fetch })).art;
  assert.equal(await hole(antwort(404, {})), 'unbekannt');
  assert.equal(await hole(antwort(200, { status: 0 })), 'unbekannt');
  assert.equal(await hole(antwort(503, {})), 'stoerung');
  assert.equal(await hole(async () => ({ status: 200, ok: true, json: async () => { throw new SyntaxError(); } })), 'stoerung');
  assert.equal(await hole(async () => { throw new TypeError('Load failed'); }), 'offline');
  assert.equal(await hole(async () => { throw Object.assign(new Error(), { name: 'TimeoutError' }); }), 'stoerung');
});

test('Barcodes für später merken: jeder einmal, neuester zuerst, nach dem Speichern weg', () => {
  const e = {};
  assert.deepEqual(gemerkte(e), []);
  merke(e, CODE); merke(e, '0036000291452'); merke(e, CODE);
  assert.deepEqual(gemerkte(e), [CODE, '0036000291452']);
  vergiss(e, '036000291452');
  assert.deepEqual(gemerkte(e), [CODE]);
});

test('Barcode-Erkennung liegt lokal und unverändert bei, mit Lizenz', () => {
  const summe = createHash('sha256').update(readFileSync('js/fremd/zxing_reader.wasm')).digest('hex');
  assert.ok(readFileSync('js/fremd/zxing-exported.js', 'utf8').includes(summe)); // passt zur mitgelieferten JS-Datei
  assert.match(readFileSync('js/fremd/LIZENZEN.txt', 'utf8'), /MIT License[\s\S]*Apache License/);
  assert.match(readFileSync('js/scanner.js', 'utf8'), /locateFile: \(\) => new URL\('\.\/fremd\/zxing_reader\.wasm'/); // nie vom CDN
});
