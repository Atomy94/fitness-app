// Lebensmittel: Nährwerte pro 100 g, Portionen, Mengen (Komma und Brüche), Suche. Reine Logik.
// Ein Lebensmittel: { id, name, marke, barcode, quelle, 8 Nährwerte pro 100 g, portionen: [{ name, gramm }], unvollstaendig }
// Rezepte lassen sich genauso auswählen: alsAuswahl() bringt beide auf dieselbe Form.

import { parseZahl } from './zahl.js';

export const QUELLEN = ['eigen', 'Open Food Facts', 'Claude'];

/** Die 8 Werte in fester Reihenfolge: [Feld, Bezeichnung, Einheit, Nachkommastellen, größter sinnvoller Wert pro 100 g] */
export const WERTE_100G = [
  ['kcal', 'Kalorien', 'kcal', 0, 950],
  ['fett_g', 'Fett', 'g', 1, 100],
  ['ges_fett_g', 'davon gesättigt', 'g', 1, 100],
  ['kh_g', 'Kohlenhydrate', 'g', 1, 100],
  ['zucker_g', 'davon Zucker', 'g', 1, 100],
  ['ballaststoffe_g', 'Ballaststoffe', 'g', 1, 100],
  ['eiweiss_g', 'Eiweiß', 'g', 1, 100],
  ['salz_g', 'Salz', 'g', 2, 100],
];
export const WERT_FELDER = WERTE_100G.map(([f]) => f);

let zaehler = 0;
const id = () => `l-${Date.now().toString(36)}-${++zaehler}-${Math.random().toString(36).slice(2, 7)}`;

export function neuesLebensmittel(vorgabe = {}) {
  return pruefeVollstaendig({ id: id(), name: '', marke: '', barcode: '', quelle: 'eigen', portionen: [], ...vorgabe });
}

/** Felder, für die kein Wert vorliegt (0 ist ein Wert). */
export const fehlendeWerte = (l) => WERT_FELDER.filter((f) => typeof l[f] !== 'number');

/** Setzt "unvollstaendig" passend zu den vorhandenen Werten. Nach jeder Änderung aufrufen. */
export function pruefeVollstaendig(l) {
  l.unvollstaendig = fehlendeWerte(l).length > 0;
  return l;
}

/** "4 001234-567890" → "4001234567890"; null, wenn es keine Barcode-Nummer ist (8 bis 14 Ziffern). */
export function barcodeLesen(text) {
  const s = String(text ?? '').replace(/[\s-]/g, '');
  return /^\d{8,14}$/.test(s) ? s : null;
}

// ---------- Mengen ----------

const BRUCH_ZEICHEN = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };

/** Liest "120", "1,5", "1/6", "½", "1 1/2" oder "1½". null bei leerer oder ungültiger Eingabe und bei 0. */
export function parseMenge(text) {
  if (typeof text === 'number') return Number.isFinite(text) && text > 0 ? text : null;
  if (typeof text !== 'string') return null;
  const s = text.replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (z) => ` ${BRUCH_ZEICHEN[z]}`).replace(/⁄/g, '/').trim();
  const m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const nenner = Number(m[3]);
    const wert = nenner ? Number(m[1] || 0) + Number(m[2]) / nenner : 0;
    return wert > 0 ? wert : null;
  }
  const n = parseZahl(s);
  return n !== null && n > 0 ? n : null;
}

/** "1 Stück" → "Stück"; andere Namen bleiben ("½ Dose", "Handvoll"). */
export const einheitName = (portion) => String(portion || '').trim().replace(/^1\s+(?=\S)/, '');

const grammAus = (text) => {
  const m = String(text || '').match(/(\d+(?:[.,]\d+)?)\s*g(?![a-zäöü])/i);
  return m ? parseZahl(m[1]) : null;
};

/** Gewicht einer Rezept-Portion: eingetragen (portion_g) oder aus dem Text ("1 Dose (400 g)"). */
export const portionsGramm = (r) => (r.portion_g > 0 ? r.portion_g : grammAus(r.portion) || null);

/**
 * Lebensmittel oder Rezept in einheitlicher Form:
 * { art, id, name, marke, zusatz, werte (pro 100 g oder pro Portion), bezug, einheiten: [{ name, gramm|null, portionen|null }] }
 * Die erste Einheit ist die naheliegendste. "g" fehlt nur bei Rezepten pro Portion ohne bekanntes Gewicht.
 */
export function alsAuswahl(x, art = 'lebensmittel') {
  const werte = Object.fromEntries(WERT_FELDER.filter((f) => typeof x[f] === 'number').map((f) => [f, x[f]]));
  if (art === 'lebensmittel') {
    return { art, id: x.id, name: x.name, marke: x.marke || '', werte, bezug: '100g',
      einheiten: [...(x.portionen || []).filter((p) => p.name && p.gramm > 0).map((p) => ({ name: einheitName(p.name), gramm: p.gramm })), { name: 'g', gramm: 1 }] };
  }
  const proPortion = x.bezug !== '100g';
  const pg = portionsGramm(x);
  const einheiten = [];
  if (proPortion || pg) einheiten.push({ name: 'Portion', gramm: pg, portionen: 1 });
  if (x.topf_g > 0 && (!proPortion || pg)) einheiten.push({ name: 'Topf', gramm: x.topf_g });
  if (!proPortion || pg) einheiten.push({ name: 'g', gramm: 1 });
  return { art, id: x.id, name: x.name, marke: '', werte, bezug: proPortion ? 'portion' : '100g', portionGramm: pg, einheiten };
}

/**
 * Nährwerte einer Menge: { gramm (null = unbekannt), werte: { nur bekannte }, fehlt: [Felder] }.
 * Unbekannte Einheit oder Menge → null.
 */
export function berechne(auswahl, menge, einheit) {
  const e = auswahl.einheiten.find((x) => x.name === einheit);
  if (!e || !(menge > 0)) return null;
  const gramm = e.gramm ? menge * e.gramm : null;
  let faktor;
  if (auswahl.bezug === '100g') faktor = gramm / 100;
  else faktor = e.portionen ? menge * e.portionen : gramm / auswahl.portionGramm;
  return {
    gramm,
    werte: Object.fromEntries(Object.entries(auswahl.werte).map(([f, v]) => [f, v * faktor])),
    fehlt: WERT_FELDER.filter((f) => auswahl.werte[f] === undefined),
  };
}

// ---------- Suche ----------

const einfach = (t) => String(t || '').toLowerCase().replace(/ß/g, 'ss');
const ohneZeichen = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const woerter = (t) => t.split(/[^a-z0-9]+/).filter(Boolean);
/** Zwei Schreibweisen: "käse" → "kase" und "kaese". So findet sowohl "kase" als auch "kaese" den Käse. */
const formen = (text) => {
  const t = einfach(text);
  return [...new Set([ohneZeichen(t), ohneZeichen(t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'))])];
};

/** Kleinste Zahl von Tippfehlern zwischen a und dem ANFANG von b (Vertauschung zählt als einer), höchstens max + 1. */
function fehlerAmAnfang(a, b, max) {
  const breite = Math.min(b.length, a.length + max);
  let vor = null;
  let alt = Array.from({ length: breite + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const neu = [i];
    for (let j = 1; j <= breite; j++) {
      neu[j] = Math.min(alt[j] + 1, neu[j - 1] + 1, alt[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (vor && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) neu[j] = Math.min(neu[j], vor[j - 2] + 1);
    }
    if (Math.min(...neu) > max) return max + 1;
    vor = alt; alt = neu;
  }
  return Math.min(...alt);
}

/** Güte eines Suchworts gegen die Wörter eines Namens: 0 = Wortanfang, 1 = im Wort, 2+ = Tippfehler, null = kein Treffer */
function wortGuete(such, namen) {
  if (namen.some((w) => w.startsWith(such))) return 0;
  if (such.length >= 2 && namen.some((w) => w.includes(such))) return 1;
  const max = such.length >= 8 ? 2 : such.length >= 4 ? 1 : 0;
  if (!max) return null;
  const f = Math.min(...namen.map((w) => fehlerAmAnfang(such, w, max)));
  return f <= max ? 1 + f : null;
}

/**
 * Sucht in Lebensmitteln und Rezepten (Name, Marke, Barcode). Jedes Suchwort muss passen, die Reihenfolge ist egal.
 * liste: [{ name, marke, barcode }]. Ohne Suchtext: alle nach Name.
 */
export function suche(liste, text) {
  const nachName = (a, b) => String(a.name).localeCompare(String(b.name), 'de');
  if (!String(text || '').trim()) return [...liste].sort(nachName);
  const code = barcodeLesen(text);
  const anfragen = formen(text).map(woerter).filter((w) => w.length);
  const treffer = [];
  for (const x of liste) {
    if (code && x.barcode === code) { treffer.push([-1, x]); continue; }
    const namen = formen(x.name).map(woerter);
    const alles = [...new Set([...namen.flat(), ...formen(x.marke).flatMap(woerter)])];
    let beste = null, unscharf = true;
    for (const anfrage of anfragen) {
      const g = anfrage.map((w) => wortGuete(w, alles));
      if (g.includes(null)) continue;
      if (g.every((x) => x < 2)) unscharf = false;
      // Beginnt schon der Name mit dem ersten Suchwort, steht der Treffer weiter oben ("Reis" vor "Milchreis")
      const punkte = g.reduce((a, b) => a + b * 10, 0) + (namen.some((n) => n[0] && n[0].startsWith(anfrage[0])) ? 0 : 5);
      if (beste === null || punkte < beste) beste = punkte;
    }
    if (beste !== null) treffer.push([beste, x, unscharf]);
  }
  // Tippfehler-Treffer nur zeigen, wenn nichts genau passt (sonst fände „reis“ auch „Beispiel“)
  const genau = treffer.filter(([, , unscharf]) => !unscharf);
  return (genau.length ? genau : treffer).sort((a, b) => a[0] - b[0] || nachName(a[1], b[1])).map(([, x]) => x);
}

// ---------- Zusammenführen ----------

const schluessel = (name, marke) => `${String(name || '').trim().toLowerCase()}|${String(marke || '').trim().toLowerCase()}`;

/** Vorhandenes Lebensmittel mit gleichem Namen und gleicher Marke (Groß-/Kleinschreibung egal). */
export const findeLebensmittel = (liste, name, marke, ausserId = null) => liste.find((l) => l.id !== ausserId && schluessel(l.name, l.marke) === schluessel(name, marke)) || null;

/** Ergänzt Portionen: gleicher Name ersetzt die Grammzahl, neue kommen dazu. */
export function mischePortionen(alt, neu) {
  const aus = (alt || []).map((p) => ({ ...p }));
  for (const p of neu || []) {
    const da = aus.find((x) => einheitName(x.name).toLowerCase() === einheitName(p.name).toLowerCase());
    if (da) da.gramm = p.gramm; else aus.push({ ...p });
  }
  return aus;
}
