// Barcodes prüfen und vereinheitlichen, Produkte bei Open Food Facts abfragen oder nach Text suchen, Barcodes für später
// merken. Reine Logik (fetch wird übergeben). Übertragen werden nur Barcode-Nummer bzw. Suchtext und die Kennung der App.

import { WERTE_100G } from './lebensmittel.js';
import { runde } from './zahl.js';

export const OFF_ADRESSE = 'https://world.openfoodfacts.org';
export const OFF_SUCHE = 'https://search.openfoodfacts.org';
export const OFF_FELDER = 'product_name,product_name_de,brands,quantity,serving_size,nutriments,categories_tags';
export const HOECHSTENS_TREFFER = 20;
export const SUCHEN_JE_MINUTE = 10; // Limit von Open Food Facts
export const FORMATE = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/** Prüfziffer von EAN-8, UPC-A, EAN-13 und EAN-14. */
export function pruefzifferStimmt(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const z = [...code].reverse().map(Number);
  return z.reduce((a, n, i) => a + n * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

/** Kurzform UPC-E (8 Ziffern) → UPC-A (12 Ziffern); null, wenn es keine ist. */
export function upcELang(code) {
  const m = /^([01])(\d{6})(\d)$/.exec(code);
  if (!m) return null;
  const [, start, d, pruef] = m;
  const e = d[5];
  const mitte = e <= '2' ? `${d.slice(0, 2)}${e}0000${d.slice(2, 5)}` : e === '3' ? `${d.slice(0, 3)}00000${d.slice(3, 5)}` : e === '4' ? `${d.slice(0, 4)}00000${d[4]}` : `${d.slice(0, 5)}0000${e}`;
  const lang = `${start}${mitte}${pruef}`;
  return pruefzifferStimmt(lang) ? lang : null;
}

/**
 * Gescannte oder getippte Nummer in einheitlicher Form: EAN-13 oder EAN-8 (UPC bekommt eine führende 0 → 13 Stellen).
 * null bei Tippfehlern (Prüfziffer) und allem, was kein Produkt-Barcode ist.
 */
export function barcodeNorm(text, format = null) {
  let s = String(text ?? '').replace(/[\s-]/g, '');
  if (s.length === 8 && (format === 'upc_e' || !pruefzifferStimmt(s))) s = upcELang(s) || '';
  if (!pruefzifferStimmt(s)) return null;
  if (s.length === 12) return `0${s}`;
  return s.length === 14 && s[0] === '0' ? s.slice(1) : s;
}

const ohneNullen = (code) => String(code || '').replace(/^0+/, '');
/** Gespeichertes Lebensmittel mit diesem Barcode (UPC mit und ohne führende 0 ist dasselbe Produkt). */
export const findeBarcode = (liste, code) => liste.find((l) => l.barcode && ohneNullen(l.barcode) === ohneNullen(code)) || null;

// ---------- Open Food Facts ----------

const AUS_NUTRIMENTS = { fett_g: 'fat', ges_fett_g: 'saturated-fat', kh_g: 'carbohydrates', zucker_g: 'sugars', ballaststoffe_g: 'fiber', eiweiss_g: 'proteins', salz_g: 'salt' };
const zahl = (x) => { const n = typeof x === 'string' && x.trim() ? Number(x) : x; return typeof n === 'number' && Number.isFinite(n) ? n : null; };

/** Gewicht aus "400 g", "6 x 50 g", "1 Riegel (45 g)", "0,5 l"; Milliliter zählen wie Gramm, weil die Werte dann pro 100 ml gelten. */
export function grammAusText(text) {
  const m = String(text || '').match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|l)(?![a-zäöü])/i);
  if (!m) return null;
  // „1.000 g“ ist ein Kilo, „1.000 kg“ ebenfalls: Tausenderpunkte gibt es nur bei g und ml
  const zahl = /^(g|ml)$/i.test(m[3]) ? m[2].replace(/^([1-9]\d{0,2})[.,](\d{3})$/, '$1$2') : m[2];
  const g = Number(m[1] || 1) * Number(zahl.replace(',', '.')) * { kg: 1000, g: 1, ml: 1, cl: 10, dl: 100, l: 1000 }[m[3].toLowerCase()];
  return g > 0 && g <= 10000 ? runde(g, 1) : null;
}

// Fehlwert-Regel (Wunsch des Nutzers): Auf tierischen Produkten und Ölen fehlt oft, was ohnehin 0 ist (meist Ballaststoffe).
const TIERISCH = new Set(['dairies', 'milks', 'cheeses', 'fermented-milk-products', 'meats', 'meats-and-their-products', 'poultries', 'seafood', 'fishes', 'fishes-and-their-products', 'eggs', 'eggs-and-their-products'].map((k) => `en:${k}`));
const OELE = new Set(['en:vegetable-oils', 'en:olive-oils']);
const NULL_WENN_FEHLT = { tierisch: ['kh_g', 'zucker_g', 'ballaststoffe_g', 'salz_g'], oel: ['kh_g', 'zucker_g', 'ballaststoffe_g', 'eiweiss_g', 'salz_g'] };

/** 'oel', 'tierisch' oder null (pflanzlich, gemischt oder ohne Kategorie). */
export function produktArt(kategorien) {
  const k = Array.isArray(kategorien) ? kategorien : [];
  if (k.some((x) => OELE.has(x))) return 'oel';
  return !k.some((x) => /^en:plant-based|substitutes|analogues|alternatives/.test(x)) && k.some((x) => TIERISCH.has(x)) ? 'tierisch' : null;
}

/**
 * Setzt fehlende Werte auf 0 (ändert l). Ergebnis: { art, felder }. Kalorien, Fett, gesättigte Fette und bei tierischen Produkten
 * Eiweiß sind dort nie 0: Sie bleiben leer. Ohne Kalorien fehlt die ganze Nährwerttabelle, dann bleibt alles leer.
 */
export function fehlwertRegel(l, kategorien) {
  const art = typeof l.kcal === 'number' ? produktArt(kategorien) : null;
  const felder = art ? NULL_WENN_FEHLT[art].filter((f) => typeof l[f] !== 'number') : [];
  for (const f of felder) l[f] = 0;
  return { art, felder };
}

/** Antwort von Open Food Facts → Vorgabe für ein Lebensmittel. Unbekannte und unmögliche Werte bleiben weg (nicht 0). */
export function produktAus(produkt, code) {
  const n = produkt.nutriments || {};
  const roh = Object.fromEntries(Object.entries(AUS_NUTRIMENTS).map(([f, name]) => [f, zahl(n[`${name}_100g`])]));
  const kj = zahl(n['energy-kj_100g']);
  roh.kcal = zahl(n['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184);
  const l = { name: String(produkt.product_name_de || produkt.product_name || '').trim().slice(0, 120), marke: String(produkt.brands || '').split(',')[0].trim().slice(0, 60), barcode: code, quelle: 'Open Food Facts', portionen: [] };
  for (const [f, , , stellen, max] of WERTE_100G) if (roh[f] !== null && roh[f] >= 0 && roh[f] <= max) l[f] = runde(roh[f], Math.max(stellen, 1));
  const portion = grammAusText(produkt.serving_size), packung = grammAusText(produkt.quantity);
  if (portion) l.portionen.push({ name: '1 Portion', gramm: portion });
  if (packung && packung !== portion) l.portionen.push({ name: '1 Packung', gramm: packung });
  return l;
}

/** Kennung nach den Regeln von Open Food Facts: App/Version (Kontakt). Der Kontakt ist freiwillig. */
export function offKennung(version, kontakt) {
  const k = String(kontakt || '').replace(/[^\x20-\x7e]|[()]/g, '').trim();
  return `Fitness-App/${version}${k ? ` (${k})` : ''}`;
}

function ergebnis(roh, code) {
  const produkt = produktAus(roh, code);
  return { art: 'gefunden', produkt, regel: fehlwertRegel(produkt, roh.categories_tags) };
}

const abfrage = (version, kontakt, wartezeit) => ({
  headers: { 'X-User-Agent': offKennung(version, kontakt) }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(wartezeit),
});

/**
 * Fragt ein Produkt ab. Ergebnis: { art: 'gefunden', produkt, regel (Fehlwert-Regel) } · { art: 'unbekannt' } · { art: 'offline' } · { art: 'stoerung' }.
 * Browser lassen "User-Agent" nicht setzen; Open Food Facts nimmt die Kennung dafür als "X-User-Agent" an.
 */
export async function holeProdukt(code, { fetch, version, kontakt = '', wartezeit = 10000 }) {
  let antwort;
  try {
    antwort = await fetch(`${OFF_ADRESSE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FELDER}`, abfrage(version, kontakt, wartezeit));
  } catch (e) {
    return { art: e && e.name === 'TimeoutError' ? 'stoerung' : 'offline' };
  }
  if (antwort.status === 404) return { art: 'unbekannt' };
  if (!antwort.ok) return { art: 'stoerung' };
  try {
    const json = await antwort.json();
    return json.status === 0 || !json.product ? { art: 'unbekannt' } : ergebnis(json.product, code);
  } catch { return { art: 'stoerung' }; }
}

/** Suchtext ohne Zeichen, die in der Suchsprache eine Bedeutung haben (auch "ja!" und AND/OR/NOT). */
export const suchWoerter = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Marken aus der Suche: ["xx:Aldi_bio"] → "Aldi bio" */
const markenText = (b) => (Array.isArray(b) ? b : String(b || '').split(',')).map((m) => String(m).replace(/^[a-z]{2}:/, '').replace(/_/g, ' ').trim()).filter(Boolean).join(', ');

/**
 * Textsuche, zuerst nur Produkte aus Deutschland; ohne Treffer noch einmal ohne Land. Ergebnis:
 * { art: 'gefunden', treffer: [{ produkt (wie holeProdukt), marken, packung }] } · 'leer' · 'warten' (Limit) · 'offline' · 'stoerung'.
 * zeiten: Zeitpunkte der letzten Anfragen, wird ergänzt. Treffer ohne Kalorien stehen am Ende.
 */
export async function sucheOnline(text, { fetch, version, kontakt = '', wartezeit = 10000, zeiten = [], jetzt = Date.now }) {
  const worte = suchWoerter(text);
  if (!worte) return { art: 'leer' };
  for (const land of [' countries:"en:germany"', '']) {
    while (zeiten.length && jetzt() - zeiten[0] >= 60000) zeiten.shift();
    if (zeiten.length >= SUCHEN_JE_MINUTE) return { art: 'warten' };
    zeiten.push(jetzt());
    const frage = new URLSearchParams({ q: worte + land, langs: 'de', boost_phrase: 'true', page_size: HOECHSTENS_TREFFER, fields: 'code,product_name,product_name_de,brands,quantity,serving_size,nutriments' });
    let antwort;
    try {
      antwort = await fetch(`${OFF_SUCHE}/search?${frage}`, abfrage(version, kontakt, wartezeit));
    } catch (e) {
      return { art: e && e.name === 'TimeoutError' ? 'stoerung' : 'offline' };
    }
    if (antwort.status === 429) return { art: 'warten' };
    if (!antwort.ok) return { art: 'stoerung' };
    let hits;
    try { hits = (await antwort.json()).hits; } catch { return { art: 'stoerung' }; }
    if (!Array.isArray(hits)) return { art: 'stoerung' };
    const treffer = hits.slice(0, HOECHSTENS_TREFFER).map((x) => {
      const marken = markenText(x.brands);
      return { produkt: produktAus({ ...x, brands: marken }, barcodeNorm(x.code) || ''), marken, packung: String(x.quantity || '').trim().slice(0, 30) };
    }).filter((x) => x.produkt.name);
    const ohne = (x) => (typeof x.produkt.kcal === 'number' ? 0 : 1);
    if (treffer.length) return { art: 'gefunden', treffer: treffer.sort((a, b) => ohne(a) - ohne(b)) };
  }
  return { art: 'leer' };
}

// ---------- Für später merken ----------

export const gemerkte = (einstellungen) => einstellungen.gemerkteBarcodes || [];
/** Merkt einen Barcode (jeden einmal, höchstens 50). */
export function merke(einstellungen, code) {
  einstellungen.gemerkteBarcodes = [code, ...gemerkte(einstellungen).filter((c) => c !== code)].slice(0, 50);
}
export function vergiss(einstellungen, code) {
  einstellungen.gemerkteBarcodes = gemerkte(einstellungen).filter((c) => ohneNullen(c) !== ohneNullen(code));
}
