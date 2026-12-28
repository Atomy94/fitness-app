// Tempo (kg bzw. cm pro Woche) und Prognose, wann ein Ziel erreicht wäre. Reine Logik, in Node testbar.
// Tempo = Steigung einer Ausgleichsgeraden (lineare Regression) durch die Werte der letzten 4 Wochen.
// Prognose = Spanne aus dem Tempo der letzten 4 und der letzten 8 Wochen.

import { plusTage, diffTage, de } from './datum.js';
import { runde } from './zahl.js';
import { zielWert } from './ziele.js';
import { phasen } from './ereignisse.js';
import { bauchMessungen } from './trends.js';

/** Phasen, deren Tage (und die Tage danach) wegen Wasserschwankungen nicht zählen. */
export const OHNE_REGRESSION = ['urlaub', 'feiertage', 'krank'];
export const TAGE_DANACH = 7;
const KURZ = 28, LANG = 56;
/** Weiter als zwei Jahre voraus ist keine verlässliche Aussage. */
const HOECHSTENS_TAGE = 730;

const REIHE = {
  gewicht: { ziel: 'gewicht_ziel', mindestens: 14, punkte: (state) => Object.values(state.tage || {}).filter((t) => typeof t.gewicht_kg === 'number').map((t) => ({ datum: t.datum, wert: t.gewicht_kg })) },
  bauch: { ziel: 'bauch_ziel', mindestens: 4, punkte: bauchMessungen },
};

/** Ausgleichsgerade durch [{ x, y }]: { steigung, achse } (y = achse + steigung · x) oder null, wenn alle x gleich sind. */
export function regression(punkte) {
  const n = punkte.length;
  if (n < 2) return null;
  const mx = punkte.reduce((a, p) => a + p.x, 0) / n, my = punkte.reduce((a, p) => a + p.y, 0) / n;
  const sxx = punkte.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  if (!sxx) return null;
  const steigung = punkte.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx;
  return { steigung, achse: my - steigung * mx };
}

/** Phase, wegen der ein Tag nicht zählt, sonst null. liste = phasen(state, heute) */
export const ausgeschlossen = (liste, datum) => liste.find((p) => OHNE_REGRESSION.includes(p.art) && datum >= p.von && datum <= plusTage(p.bis, TAGE_DANACH)) || null;

/** Je Datum ein Wert (mehrere Messungen am selben Tag: Mittelwert). */
function jeTag(punkte) {
  const m = new Map();
  for (const p of punkte) m.set(p.datum, [...(m.get(p.datum) || []), p.wert]);
  return [...m].map(([datum, w]) => ({ datum, wert: w.reduce((a, b) => a + b, 0) / w.length })).sort((a, b) => (a.datum < b.datum ? -1 : 1));
}

/** Gerade über die letzten `tage` Tage: { anzahl, proWoche, heute } – proWoche/heute null bei zu wenigen Werten. */
function fenster(punkte, tage, mindestens, heuteIso) {
  const p = punkte.filter((x) => x.datum > plusTage(heuteIso, -tage) && x.datum <= heuteIso);
  // x = Tage bis heute (negativ), dann ist der Achsenabschnitt der Wert der Geraden heute
  const r = p.length >= mindestens ? regression(p.map((x) => ({ x: diffTage(heuteIso, x.datum), y: x.wert }))) : null;
  return { anzahl: p.length, proWoche: r ? r.steigung * 7 : null, heute: r ? r.achse : null };
}

/**
 * Tempo und Prognose einer Reihe ('gewicht' | 'bauch').
 * { ziel, mindestens, kurz, lang, tempo (pro Woche oder null), letzter, erreicht, prognose: { von, bis } | null,
 *   grund: null | 'daten' | 'richtung' | 'fern', ausgelassen: { tage, namen } }
 */
export function tempo(state, reihe, heuteIso) {
  const { ziel: schluessel, mindestens, punkte } = REIHE[reihe];
  const ziel = zielWert(state.ziele, schluessel, heuteIso);
  const liste = phasen(state, heuteIso);
  const alle = jeTag(punkte(state)).filter((p) => p.datum <= heuteIso);
  const drin = alle.filter((p) => !ausgeschlossen(liste, p.datum));
  const raus = alle.filter((p) => p.datum > plusTage(heuteIso, -LANG)).map((p) => ausgeschlossen(liste, p.datum)).filter(Boolean);
  const kurz = fenster(drin, KURZ, mindestens, heuteIso);
  const lang = fenster(drin, LANG, mindestens, heuteIso);
  const letzter = alle.at(-1) || null;
  const aus = { ziel, mindestens, kurz, lang, tempo: kurz.proWoche, letzter, erreicht: false, prognose: null, grund: null, ausgelassen: { tage: raus.length, namen: [...new Set(raus.map((p) => p.name))] } };
  if (kurz.proWoche === null || lang.proWoche === null) return { ...aus, grund: 'daten' };
  if (kurz.heute <= ziel && lang.heute <= ziel) return { ...aus, erreicht: true };
  if (kurz.proWoche >= 0 || lang.proWoche >= 0) return { ...aus, grund: 'richtung' };
  const tage = [kurz, lang].map((f) => Math.max(0, Math.round(((ziel - f.heute) / f.proWoche) * 7))).sort((a, b) => a - b);
  if (tage[1] > HOECHSTENS_TAGE) return { ...aus, grund: 'fern' };
  return { ...aus, prognose: { von: plusTage(heuteIso, tage[0]), bis: plusTage(heuteIso, tage[1]) } };
}

/**
 * Farbe des Gewichtstempos (bewertet wird der angezeigte, auf 0,1 gerundete Wert). Die Grenzen stehen als
 * Abnahme pro Woche in den Zielen: grün zwischen tempo_gruen_min und tempo_gruen_max, rot bei Zunahme, sonst gelb.
 */
export function tempoStatus(state, proWoche, heuteIso) {
  if (proWoche === null) return 'leer';
  const abnahme = -runde(proWoche, 1);
  const [min, max] = ['tempo_gruen_min', 'tempo_gruen_max'].map((k) => Math.abs(zielWert(state.ziele, k, heuteIso))).sort((a, b) => a - b);
  if (abnahme < 0) return 'rot';
  return abnahme >= min && abnahme <= max ? 'gruen' : 'gelb';
}

/** Prognose gegen das Ende des Zielpfads: „3 Wochen vor Plan“, „1–4 Wochen hinter Plan“ … */
export function planVergleich({ von, bis }, planBis) {
  const a = Math.round(diffTage(planBis, von) / 7), b = Math.round(diffTage(planBis, bis) / 7); // negativ = früher
  const wo = (n) => `${n} ${n === 1 ? 'Woche' : 'Wochen'}`;
  const spanne = (x, y) => (x === y ? wo(x) : `${x}–${wo(y)}`);
  if (a === 0 && b === 0) return 'genau im Plan';
  if (b <= 0) return `${spanne(-b, -a)} vor Plan`;
  if (a >= 0) return `${spanne(a, b)} hinter Plan`;
  return `zwischen ${wo(-a)} vor und ${wo(b)} hinter Plan`;
}

/** „10.–24.01.2027“, „28.01.–11.02.2027“, „20.12.2026–10.01.2027“ oder ein einzelnes Datum. */
export function spanneText({ von, bis }) {
  if (von === bis) return de(von);
  const [j, m, t] = von.split('-');
  if (bis.startsWith(`${j}-${m}`)) return `${t}.–${de(bis)}`;
  return `${bis.startsWith(j) ? `${t}.${m}.` : de(von)}–${de(bis)}`;
}

/** Felder für stand.md und Export; null = noch nicht verlässlich. */
export function tempoFuerClaude(state, heuteIso) {
  const g = tempo(state, 'gewicht', heuteIso), b = tempo(state, 'bauch', heuteIso);
  const p = (x, k) => (x.prognose ? x.prognose[k] : null);
  return {
    tempo_gewicht_kg_woche: runde(g.tempo, 2), tempo_bauch_cm_woche: runde(b.tempo, 2),
    prognose_bauch_von: p(b, 'von'), prognose_bauch_bis: p(b, 'bis'), prognose_gewicht_von: p(g, 'von'), prognose_gewicht_bis: p(g, 'bis'),
  };
}
