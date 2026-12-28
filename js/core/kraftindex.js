// Kraft-Index: ein Wert pro Woche, ob du insgesamt stärker wirst, auch wenn Übungen und Varianten wechseln.
// Reine Logik (in Node testbar). Zuordnung und Faktoren stehen in einstellungen.kraftIndex (Startwerte: kraftfamilien.js).
//
// Leistung eines Satzes:  Gewicht  kg × (1 + Wdh./30) (Epley) · Körpergewicht  Wdh. · Halten  Sekunden · Band  Wdh. × Bandfaktor,
//                         jeweils × Variantenfaktor
// Familie:                bester Satz der Woche in Prozent der Basis (Durchschnitt der ersten 2 Wochen)
// Kraft-Index:            Durchschnitt der Familien, die in der Woche trainiert wurden. Basis = 100.
// Verglichen wird nur innerhalb einer Gruppe (Gerät). Kommt später eine neue Gruppe dazu, startet sie auf dem Stand,
// den die Familie zuletzt hatte; danach zählt ihre Steigerung.

import { montag, plusTage } from './datum.js';
import { uebungsSchluessel, uebungsName } from './state.js';
import { satzAnzeige } from './kraft.js';

export const BASIS_WOCHEN = 2;
/** Eine Einheit zählt als Krafteinheit, wenn sie mindestens so viele zugeordnete Übungen hat (sonst z. B. Haltungsübungen). */
export const UEBUNGEN_JE_EINHEIT = 3;
export const MIN_EINHEITEN = 2, MIN_FAMILIEN = 3;

const schnitt = (w) => w.reduce((a, b) => a + b, 0) / w.length;
const glatt = (s) => String(s || '').trim().toLowerCase();

/** Nachschlagen der Zuordnung über den Übungsnamen. */
function zuordnung(einstellungen) {
  const m = new Map(((einstellungen.kraftIndex || {}).uebungen || []).map((u) => [uebungsSchluessel(u.name), u]));
  return (name) => m.get(uebungsSchluessel(name)) || null;
}

/** Hinweis der Übung im Plan der Einheit („je Hand“, „ohne Band“). */
function planNotiz(einstellungen, einheit, name) {
  const key = uebungsSchluessel(name);
  const u = (((einstellungen.plan || {}).einheiten || {})[einheit] || []).find((x) => uebungsSchluessel(x.name) === key);
  return (u && u.notiz) || '';
}

/** Leistung eines Satzes: { art: 'kg' | 'wdh' | 'sek', wert } oder null, wenn nicht berechenbar. */
export function satzLeistung(satz, z, { bandFaktoren = {}, notiz = '' } = {}) {
  const f = z.faktor > 0 ? z.faktor : 1;
  if (z.band || satz.band) {
    const band = satz.band || (/ohne band/i.test(notiz) ? 'ohne' : null);
    const [, bf] = Object.entries(bandFaktoren).find(([k]) => glatt(k) === glatt(band)) || [];
    return bf > 0 && satz.wdh > 0 ? { art: 'wdh', wert: satz.wdh * bf * f } : null;
  }
  if (satz.wdh > 0 && satz.kg > 0) return { art: 'kg', wert: satz.kg * (z.doppelt || /je hand/i.test(notiz) ? 2 : 1) * (1 + satz.wdh / 30) * f };
  if (satz.wdh > 0) return { art: 'wdh', wert: satz.wdh * f };
  if (satz.sek > 0) return { art: 'sek', wert: satz.sek * f };
  return null;
}

/**
 * Alle Wochen mit Krafttraining, älteste zuerst:
 * [{ woche (Montag), index (null ohne auswertbare Familie), einheiten, wenigDaten, laeuft,
 *    familien: { Name: { index, uebung, satz, text } } }]
 */
export function kraftIndex(state, heuteIso) {
  const e = state.einstellungen;
  const k = e.kraftIndex || {};
  const finde = zuordnung(e);
  const wochen = new Map();
  for (const t of (state.trainings || []).filter((x) => x.typ === 'kraft' && !x.ersetzt && x.datum <= heuteIso)) {
    const mo = montag(t.datum);
    if (!wochen.has(mo)) wochen.set(mo, { einheiten: 0, beste: {} }); // beste: Familie → Gruppe|Art → bester Satz
    const w = wochen.get(mo);
    const zugeordnet = new Set();
    for (const u of t.uebungen || []) {
      const z = finde(u.name);
      if (!z || !z.familie) continue;
      zugeordnet.add(uebungsSchluessel(u.name));
      const notiz = planNotiz(e, t.einheit, u.name);
      for (const satz of u.saetze || []) {
        const l = satzLeistung(satz, z, { bandFaktoren: k.bandFaktoren, notiz });
        if (!l) continue;
        const fam = (w.beste[z.familie] ||= {});
        const key = `${z.gruppe || z.name}|${l.art}`;
        if (!fam[key] || l.wert > fam[key].wert) fam[key] = { wert: l.wert, uebung: uebungsName(u.name), satz };
      }
    }
    if (zugeordnet.size >= UEBUNGEN_JE_EINHEIT) w.einheiten += 1;
  }
  const liste = [...wochen].map(([woche, w]) => ({ woche, ...w })).sort((a, b) => (a.woche < b.woche ? -1 : 1));

  const familien = new Set(liste.flatMap((w) => Object.keys(w.beste)));
  const index = {}; // Familie → Woche → Ergebnis
  for (const f of familien) {
    const vor = liste.filter((w) => w.beste[f]);
    const basis = {};
    let stand = 100;
    index[f] = {};
    vor.forEach((w, i) => {
      let bester = null;
      for (const [key, b] of Object.entries(w.beste[f])) {
        if (!basis[key]) basis[key] = { roh: schnitt(vor.filter((x) => x.beste[f][key]).slice(0, BASIS_WOCHEN).map((x) => x.beste[f][key].wert)), stand: i < BASIS_WOCHEN ? 100 : stand };
        const p = (b.wert / basis[key].roh) * basis[key].stand;
        if (!bester || p > bester.index) bester = { index: p, uebung: b.uebung, satz: b.satz, text: `${satzAnzeige(b.satz)}${b.satz.band ? ` (Band ${b.satz.band})` : ''}` };
      }
      index[f][w.woche] = bester;
      stand = bester.index;
    });
  }
  const reihenfolge = [...(k.familien || []), ...[...familien].filter((f) => !(k.familien || []).includes(f))];
  return liste.map((w) => {
    const fam = Object.fromEntries(reihenfolge.filter((f) => w.beste[f]).map((f) => [f, index[f][w.woche]]));
    const werte = Object.values(fam).map((x) => x.index);
    return { woche: w.woche, index: werte.length ? schnitt(werte) : null, einheiten: w.einheiten, wenigDaten: w.einheiten < MIN_EINHEITEN || werte.length < MIN_FAMILIEN, laeuft: plusTage(w.woche, 6) >= heuteIso, familien: fam };
  });
}

/** Übungen aus Plan und Trainings, die noch keiner Familie zugeordnet sind (und nicht als „zählt nicht“ markiert). */
export function nichtZugeordnet(state) {
  const finde = zuordnung(state.einstellungen);
  const namen = new Map();
  const merke = (n) => { const key = uebungsSchluessel(n); if (key && !finde(n) && !namen.has(key)) namen.set(key, uebungsName(n)); };
  for (const l of Object.values((state.einstellungen.plan || {}).einheiten || {})) for (const u of l || []) { merke(u.name); if (u.schwer) merke(u.schwer.name); }
  for (const t of state.trainings || []) if (t.typ === 'kraft') for (const u of t.uebungen || []) merke(u.name);
  return [...namen.values()].sort((a, b) => a.localeCompare(b, 'de'));
}

/** Sätze von Bandübungen, die nicht zählen, weil das Band fehlt oder keinen Faktor hat: [{ datum, uebung, saetze }] */
export function saetzeOhneBand(state) {
  const e = state.einstellungen;
  const finde = zuordnung(e);
  return (state.trainings || []).filter((t) => t.typ === 'kraft').flatMap((t) => (t.uebungen || []).map((u) => {
    const z = finde(u.name);
    if (!z || !z.familie || !z.band) return null;
    const opt = { bandFaktoren: e.kraftIndex.bandFaktoren, notiz: planNotiz(e, t.einheit, u.name) };
    const n = (u.saetze || []).filter((s) => s.wdh > 0 && !satzLeistung(s, z, opt)).length;
    return n ? { datum: t.datum, uebung: uebungsName(u.name), saetze: n } : null;
  }).filter(Boolean)).sort((a, b) => (a.datum < b.datum ? -1 : 1));
}

/** Für stand.md und Export. */
export const kraftIndexFuerClaude = (state, heuteIso) => kraftIndex(state, heuteIso).filter((w) => w.index !== null).map((w) => ({
  woche_ab: w.woche, index: Math.round(w.index), krafteinheiten: w.einheiten, ...(w.wenigDaten ? { wenig_daten: true } : {}), ...(w.laeuft ? { laeuft: true } : {}),
  familien: Object.fromEntries(Object.entries(w.familien).map(([f, x]) => [f, Math.round(x.index)])),
}));
