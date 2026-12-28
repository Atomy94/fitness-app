// Parallelbetrieb: Yazio-Tageswerte (Import) und App-Tageswerte (Einträge) nebeneinander. Reine Logik.

import { WERTE_100G, WERT_FELDER } from './lebensmittel.js';
import { eintraegeAm, summe, quelleAm } from './essen.js';
import { runde } from './zahl.js';
import { plusTage } from './datum.js';

const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const stellen = Object.fromEntries(WERTE_100G.map(([f]) => [f, f === 'kcal' ? 0 : f === 'salz_g' ? 2 : 1]));

/** Uhrzeiten der Einträge: { zeiten: [{ zeit: 'HH:MM', anzahl }], nachgetragen (an einem anderen Tag erfasst), vonClaude (importiert) } */
export function eintragZeiten(eintraege, datum) {
  const zeiten = new Map();
  let nachgetragen = 0, vonClaude = 0;
  for (const e of eintraege) {
    if (e.quelle === 'Claude') { vonClaude++; continue; }
    const [tag, zeit] = String(e.erstellt || '').split('T');
    if (tag !== datum || !zeit) { nachgetragen++; continue; }
    const hm = zeit.slice(0, 5);
    zeiten.set(hm, (zeiten.get(hm) || 0) + 1);
  }
  return { zeiten: [...zeiten].sort(([a], [b]) => (a < b ? -1 : 1)).map(([zeit, anzahl]) => ({ zeit, anzahl })), nachgetragen, vonClaude };
}

/** Ein Tag: { datum, quelle, anzahl, zeiten, nachgetragen, hatYazio, felder: { kcal: { yazio, app, diff, mindestens } } }; diff = App − Yazio */
export function vergleichTag(state, datum) {
  const tag = (state.tage || {})[datum] || {};
  const eintraege = eintraegeAm(state, datum);
  const s = summe(eintraege);
  const felder = Object.fromEntries(WERT_FELDER.map((f) => {
    const yazio = typeof tag[f] === 'number' ? tag[f] : null;
    const app = s.werte[f] ?? null;
    return [f, { yazio, app, diff: yazio === null || app === null ? null : runde(app - yazio, stellen[f]), mindestens: s.mindestens.includes(f) }];
  }));
  return { datum, quelle: quelleAm(state, datum), anzahl: eintraege.length, ...eintragZeiten(eintraege, datum), hatYazio: WERT_FELDER.some((f) => felder[f].yazio !== null), felder };
}

/** Erster Tag mit eigenen Einträgen; null ohne Einträge. */
export const ersterTag = (state) => Object.keys(state.essen || {}).sort()[0] || null;

/**
 * Alle Tage von "ab" bis heute (neuester zuerst) und je Nährwert die durchschnittliche Abweichung:
 * schnitt[feld] = { diff (mit Vorzeichen), betrag (ohne), tage }. In den Durchschnitt kommen nur abgeschlossene Tage
 * mit beiden Werten; „mind.“-Werte nicht, weil dort ein Eintrag fehlt und die Abweichung nichts aussagt.
 */
export function vergleich(state, heuteIso, ab = null) {
  const von = ab || ersterTag(state);
  const tage = [];
  if (von) for (let d = heuteIso; d >= von; d = plusTage(d, -1)) tage.push(vergleichTag(state, d));
  const fertig = tage.filter((t) => t.datum < heuteIso);
  const schnitt = Object.fromEntries(WERT_FELDER.map((f) => {
    const l = fertig.map((t) => t.felder[f]).filter((x) => x.diff !== null && !x.mindestens).map((x) => x.diff);
    return [f, { diff: mittel(l), betrag: mittel(l.map(Math.abs)), tage: l.length }];
  }));
  const mitEintrag = fertig.filter((t) => t.anzahl);
  return { von, tage, schnitt, fertigeTage: fertig.length, tageMitEintrag: mitEintrag.length, eintraegeSchnitt: mittel(mitEintrag.map((t) => t.anzahl)) };
}
