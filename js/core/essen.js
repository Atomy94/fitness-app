// Essen erfassen: Einträge je Tag und Mahlzeit, Vorlagen, zuletzt verwendet, Tageswerte aus Einträgen. Reine Logik.
// Eintrag:  { id, mahlzeit, art ('lebensmittel'|'rezept'), ref, name, marke, menge, einheit, gramm|null, werte (nur bekannte), erstellt }
// Die Werte werden beim Eintragen festgehalten: Ändert sich später das Lebensmittel, bleiben alte Tage gleich.
// Die Tageswerte aus Yazio (state.tage) werden NIE überschrieben: tagWerte() legt die App-Werte nur beim Lesen darüber.

import { alsAuswahl, berechne, suche, einheitName, WERT_FELDER } from './lebensmittel.js';
import { runde } from './zahl.js';
import { plusTage } from './datum.js';

export const MAHLZEITEN = ['Frühstück', 'Mittagessen', 'Abendessen', 'Snacks'];

let zaehler = 0;
const neueId = (art) => `${art}-${Date.now().toString(36)}-${++zaehler}-${Math.random().toString(36).slice(2, 7)}`;

/** Naheliegende Mahlzeit nach Uhrzeit (Minuten seit Mitternacht, Berlin). */
export function mahlzeitJetzt(minuten) {
  if (minuten < 4 * 60) return 'Snacks';
  if (minuten < 10 * 60 + 30) return 'Frühstück';
  if (minuten < 15 * 60) return 'Mittagessen';
  if (minuten < 17 * 60 + 30) return 'Snacks';
  return minuten < 21 * 60 + 30 ? 'Abendessen' : 'Snacks';
}

export const eintraegeAm = (state, datum, mahlzeit = null) => ((state.essen || {})[datum] || []).filter((e) => !mahlzeit || e.mahlzeit === mahlzeit);

// ---------- Einträge ----------

/** Gespeichertes Lebensmittel oder Rezept zu einem Eintrag; null, wenn es gelöscht wurde. */
export function quelleVon(state, e) {
  const liste = e.art === 'rezept' ? state.rezepte : state.lebensmittel;
  return (liste || []).find((x) => x.id === e.ref) || null;
}

/** Auswahl zum Ändern eines Eintrags: das heutige Lebensmittel oder, wenn gelöscht, die festgehaltenen Werte. */
export function auswahlVon(state, e) {
  const quelle = quelleVon(state, e);
  if (quelle) return alsAuswahl(quelle, e.art);
  const proGramm = e.gramm > 0;
  const teiler = proGramm ? e.gramm / 100 : e.menge;
  const einheiten = proGramm ? [{ name: 'g', gramm: 1 }] : [{ name: e.einheit, gramm: null, portionen: 1 }];
  if (proGramm && e.einheit !== 'g') einheiten.unshift({ name: e.einheit, gramm: e.gramm / e.menge });
  return { art: e.art, id: e.ref, name: e.name, marke: e.marke || '', bezug: proGramm ? '100g' : 'portion', einheiten, werte: Object.fromEntries(Object.entries(e.werte).map(([f, v]) => [f, v / teiler])) };
}

const glatt = (t) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Lebensmittel oder Rezept über den Namen (Groß-/Kleinschreibung egal), z. B. aus einem Import.
 * Ergebnis: { art, x } · { mehrere: [Lebensmittel] } bei gleichem Namen mit verschiedenen Marken · { aehnlich: [Namen] } ohne Treffer.
 */
export function findeNachName(state, name, marke = undefined) {
  const n = glatt(name), alle = state.lebensmittel || [];
  const treffer = marke ? alle.filter((l) => glatt(l.name) === n && glatt(l.marke) === glatt(marke)) : alle.filter((l) => glatt(l.name) === n || (l.marke && glatt(`${l.name} ${l.marke}`) === n));
  const x = treffer.length > 1 ? treffer.find((l) => !l.marke) : treffer[0];
  if (x) return { art: 'lebensmittel', x };
  if (treffer.length) return { mehrere: treffer };
  const rezept = !marke && (state.rezepte || []).find((r) => glatt(r.name) === n);
  if (rezept) return { art: 'rezept', x: rezept };
  return { aehnlich: suche([...alle, ...(state.rezepte || [])], name).slice(0, 3).map((l) => (l.marke ? `${l.name} (${l.marke})` : l.name)) };
}

/** Einheit einer Auswahl über ihren Namen ("topf", "1 Stück" → "Stück"); null, wenn es sie nicht gibt. */
export const einheitVon = (auswahl, text) => (auswahl.einheiten.find((e) => glatt(e.name) === glatt(einheitName(text))) || {}).name || null;

/** Neuer Eintrag aus einer Auswahl; null bei ungültiger Menge oder Einheit. */
export function neuerEintrag(auswahl, menge, einheit, mahlzeit, erstellt) {
  const r = berechne(auswahl, menge, einheit);
  if (!r) return null;
  return { id: neueId('e'), mahlzeit, art: auswahl.art, ref: auswahl.id, name: auswahl.name, marke: auswahl.marke || '', menge, einheit, gramm: r.gramm, werte: r.werte, erstellt };
}

/** Denselben Eintrag noch einmal, mit den heutigen Werten. Gibt es die Portion nicht mehr, zählen die Gramm. */
export function wiederhole(state, e, mahlzeit, erstellt) {
  const a = auswahlVon(state, e);
  return neuerEintrag(a, e.menge, e.einheit, mahlzeit, erstellt)
    || (e.gramm ? neuerEintrag(a, e.gramm, 'g', mahlzeit, erstellt) : null)
    || { ...structuredClone(e), id: neueId('e'), mahlzeit, erstellt };
}

/** Fügt Einträge einem Tag hinzu. */
export function trageEin(state, datum, eintraege) {
  if (!state.essen) state.essen = {};
  state.essen[datum] = [...(state.essen[datum] || []), ...eintraege];
}

export function ersetzeEintrag(state, datum, id, neu) {
  state.essen[datum] = state.essen[datum].map((e) => (e.id === id ? { ...neu, id, erstellt: e.erstellt } : e));
}

export function loescheEintrag(state, datum, id) {
  const rest = eintraegeAm(state, datum).filter((e) => e.id !== id);
  if (rest.length) state.essen[datum] = rest; else delete state.essen[datum]; // ohne Einträge gelten wieder die importierten Werte
}

const BRUCHTEILE = [2, 3, 4, 5, 6, 8];
/** Einfacher Bruch unter 1 als "1/6"; sonst null. */
export function bruchText(menge) {
  const teil = menge < 1 ? BRUCHTEILE.map((n) => [Math.round(menge * n), n]).find(([z, n]) => z > 0 && Math.abs(menge - z / n) < 1e-6) : null;
  return teil ? teil.join('/') : null;
}

/** Menge als Text: "1/6 Topf (500 g)", "2 Stück (240 g)", "583 g" */
export function mengeText(e, fmt) {
  const zahl = bruchText(e.menge) || fmt(e.menge, 2);
  if (e.einheit === 'g') return `${fmt(e.menge, 1)} g`;
  return `${zahl} ${e.einheit}${e.gramm ? ` (${fmt(e.gramm)} g)` : ''}`;
}

// ---------- Summen und Tageswerte ----------

const STELLEN = { kcal: 0, salz_g: 2 };

/** Summe der 8 Werte. mindestens: Felder, bei denen mindestens ein Eintrag keinen Wert hat. Ganz Unbekanntes fehlt in werte. */
export function summe(eintraege) {
  const werte = {};
  const mindestens = [];
  for (const f of WERT_FELDER) {
    const bekannt = eintraege.filter((e) => typeof e.werte[f] === 'number');
    if (bekannt.length) werte[f] = runde(bekannt.reduce((a, e) => a + e.werte[f], 0), STELLEN[f] ?? 1);
    if (bekannt.length && bekannt.length < eintraege.length) mindestens.push(f);
  }
  return { werte, mindestens };
}

/** Einstellung „Ernährungsquelle“: Schlüssel → [Name, Erklärung] */
export const QUELLEN_WAHL = {
  auto: ['Automatisch', 'App, sobald der Tag mindestens einen Eintrag hat, sonst Yazio'],
  import: ['Yazio-Import', 'Immer die importierten Werte; deine Einträge werden nur verglichen'],
  app: ['App', 'Immer deine Einträge; Tage ohne Einträge bleiben leer'],
};

/** Eingestellte Quelle an einem Tag. Gespeichert mit gueltig_ab, damit Umstellen keine vergangenen Tage ändert. */
export function quelleWahl(einstellungen, datum) {
  const l = ((einstellungen || {}).ernaehrungsquelle || []).filter((x) => x.gueltig_ab <= datum).sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? 1 : -1));
  return l.length && QUELLEN_WAHL[l[0].wahl] ? l[0].wahl : 'auto';
}

export function setzeQuelle(einstellungen, wahl, ab) {
  einstellungen.ernaehrungsquelle = [...(einstellungen.ernaehrungsquelle || []).filter((x) => x.gueltig_ab < ab), { gueltig_ab: ab, wahl }];
}

/** Quelle der Nährwerte eines Tages: 'app' oder 'import'. Für Tage mit Einträgen kann sie im Tag festgelegt sein (ernaehrung_quelle). */
export function quelleAm(state, datum) {
  const hatEintraege = eintraegeAm(state, datum).length > 0;
  const fest = ((state.tage || {})[datum] || {}).ernaehrung_quelle;
  if (hatEintraege && (fest === 'app' || fest === 'import')) return fest;
  const wahl = quelleWahl(state.einstellungen, datum);
  return wahl === 'auto' ? (hatEintraege ? 'app' : 'import') : wahl;
}

/** Legt die Quelle für einen einzelnen Tag fest. */
export const setzeTagQuelle = (state, datum, quelle) => { (state.tage[datum] ||= { datum }).ernaehrung_quelle = quelle; };

/**
 * Tageswerte, wie sie angezeigt und bewertet werden: je nach quelleAm() die 8 Nährwerte aus den Einträgen oder aus
 * dem Import. Beides wird nie vermischt; alles andere (Schritte …) bleibt. ernaehrung_quelle steht dabei, sobald Nährwerte da sind.
 */
export function tagWerte(state, datum) {
  const tag = (state.tage || {})[datum] || {};
  if (quelleAm(state, datum) === 'import') {
    const { ernaehrung_quelle, herkunft, ...rest } = tag; // herkunft ist nur für Import und Tagesansicht da
    return WERT_FELDER.some((f) => typeof tag[f] === 'number') ? { ...rest, ernaehrung_quelle: 'import' } : rest;
  }
  const liste = eintraegeAm(state, datum);
  const { ungenau, ernaehrung_quelle, herkunft, ...rest } = tag; // "ungenau" betrifft nur die importierten Werte
  for (const f of WERT_FELDER) delete rest[f];
  const s = summe(liste);
  return { ...rest, datum, ...s.werte, ...(s.mindestens.length ? { mindestens: s.mindestens } : {}), ...(liste.length ? { ernaehrung_quelle: 'app' } : {}) };
}

/** Alle Tage mit Werten oder Einträgen, nach Datum. */
export function alleTage(state) {
  return [...new Set([...Object.keys(state.tage || {}), ...Object.keys(state.essen || {})])].sort().map((d) => tagWerte(state, d));
}

// ---------- Schnellzugriff ----------

const kennung = (e) => `${e.art}|${e.ref}`;

/**
 * Zuletzt verwendet (jedes Lebensmittel einmal, mit der letzten Menge): zuerst, was es zu dieser Mahlzeit gab,
 * dann der Rest; jeweils das Neueste zuerst. Gelöschte Lebensmittel erscheinen nicht.
 */
export function zuletztVerwendet(state, mahlzeit, bis, hoechstens = 12, tage = 60) {
  const ab = plusTage(bis, -tage);
  const passend = new Map(), andere = new Map();
  for (const d of Object.keys(state.essen || {}).filter((x) => x <= bis && x >= ab).sort().reverse()) {
    for (const e of [...state.essen[d]].reverse()) {
      const ziel = e.mahlzeit === mahlzeit ? passend : andere;
      if (!ziel.has(kennung(e)) && quelleVon(state, e)) ziel.set(kennung(e), e);
    }
  }
  for (const [k, e] of andere) if (!passend.has(k)) passend.set(k, e);
  return [...passend.values()].slice(0, hoechstens);
}

/** Letzte Menge dieses Lebensmittels, egal zu welcher Mahlzeit (Vorbelegung); null, wenn noch nie eingetragen. */
export function letzteMenge(state, art, ref) {
  for (const d of Object.keys(state.essen || {}).sort().reverse()) {
    const e = state.essen[d].findLast((x) => x.art === art && x.ref === ref);
    if (e) return { menge: e.menge, einheit: e.einheit };
  }
  return null;
}

/** Favoriten (Lebensmittel und Rezepte) nach Name: [{ art, x }] */
export const favoriten = (state) => [
  ...(state.lebensmittel || []).map((x) => ({ art: 'lebensmittel', x })), ...(state.rezepte || []).map((x) => ({ art: 'rezept', x })),
].filter(({ x }) => x.favorit).sort((a, b) => a.x.name.localeCompare(b.x.name, 'de'));

// ---------- Vorlagen ----------

/** Speichert Einträge als Vorlage; gleicher Name ersetzt die vorhandene. */
export function speichereVorlage(state, name, mahlzeit, eintraege) {
  if (!state.vorlagen) state.vorlagen = [];
  const inhalt = eintraege.map(({ id, erstellt, mahlzeit: m, ...e }) => structuredClone(e));
  const da = state.vorlagen.find((v) => v.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (da) Object.assign(da, { mahlzeit, eintraege: inhalt });
  else state.vorlagen.push({ id: neueId('v'), name: name.trim(), mahlzeit, eintraege: inhalt });
}

/** Vorlagen in sinnvoller Reihenfolge: passend zur Mahlzeit, dann zuletzt benutzt, dann Name. */
export const vorlagenFuer = (state, mahlzeit) => [...(state.vorlagen || [])].sort((a, b) => (b.mahlzeit === mahlzeit) - (a.mahlzeit === mahlzeit)
  || (b.zuletzt || '').localeCompare(a.zuletzt || '') || a.name.localeCompare(b.name, 'de'));

/** Trägt eine Vorlage mit den heutigen Werten ein. */
export function nutzeVorlage(state, vorlage, datum, mahlzeit, erstellt) {
  trageEin(state, datum, vorlage.eintraege.map((e) => wiederhole(state, e, mahlzeit, erstellt)));
  vorlage.zuletzt = erstellt;
}

/** Einträge derselben Mahlzeit vom Vortag. */
export const vomVortag = (state, datum, mahlzeit) => eintraegeAm(state, plusTage(datum, -1), mahlzeit);
