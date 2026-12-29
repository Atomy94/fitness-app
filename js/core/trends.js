// Trends: Zeitraum, Reihen und Tageswerte für die Ansichten im Unterreiter „Trends“.
// Reine Logik ohne Bildschirm-Code (in Node testbar).
// Auswahl des Nutzers: einstellungen.trends = { zeitraum: '3m', reihen: ['gewicht', …] }

import { plusTage, diffTage, montag } from './datum.js';
import { tagBewertung, gleitSchnitt } from './bewertung.js';
import { alleTage, tagWerte } from './essen.js';
import { nacht } from './schlaf.js';
import { zielWert } from './ziele.js';

/** Zeitraum-Auswahl für alle Trend-Graphen: Schlüssel, Name, Tage (null = alles). */
export const ZEITRAEUME = [['1m', '1 Monat', 30], ['3m', '3 Monate', 91], ['6m', '6 Monate', 182], ['alles', 'Alles', null]];

/** Reihen des Kombi-Graphen in Anzeigereihenfolge. an: von Anfang an eingeschaltet. */
export const REIHEN = {
  gewicht: { name: 'Gewicht', einheit: 'kg', stellen: 1, an: true },
  bauch: { name: 'Bauchumfang', einheit: 'cm', stellen: 1, an: true },
  kcal: { name: 'Kalorien', einheit: 'kcal', stellen: 0, an: true },
  eiweiss: { name: 'Eiweiß', einheit: 'g', stellen: 0, an: false },
  schritte: { name: 'Schritte', einheit: '', stellen: 0, an: false },
  schlaf: { name: 'Schlaf', einheit: 'Std.', stellen: 1, an: false },
  kraft: { name: 'Krafteinheiten', einheit: '', stellen: 0, an: false },
};

/** Gespeicherte Auswahl, Unbekanntes wird ignoriert. */
export function trendWahl(einstellungen) {
  const t = (einstellungen || {}).trends || {};
  return {
    zeitraum: ZEITRAEUME.some(([k]) => k === t.zeitraum) ? t.zeitraum : '3m',
    reihen: Object.keys(REIHEN).filter((k) => (Array.isArray(t.reihen) ? t.reihen.includes(k) : REIHEN[k].an)),
  };
}

const zahl = (v) => typeof v === 'number';
/** Gültige Bauchmessungen, älteste zuerst: [{ datum, wert }] */
export const bauchMessungen = (state) => (state.messungen || []).filter((m) => zahl(m.bauch_cm) && !m.ungueltig).map((m) => ({ datum: m.datum, wert: m.bauch_cm })).sort((a, b) => (a.datum < b.datum ? -1 : 1));
const krafttage = (state) => (state.trainings || []).filter((t) => t.typ === 'kraft' && !t.ersetzt);

/** Tageswert einer Reihe (ohne Bauchumfang und Krafteinheiten). */
const TAGESWERT = {
  gewicht: (tag) => tag.gewicht_kg,
  kcal: (tag) => tag.kcal,
  eiweiss: (tag) => tag.eiweiss_g,
  schritte: (tag) => tag.schritte,
  schlaf: (tag, state) => (nacht(state, tag.datum) || {}).stunden,
};
// Der heutige Tag läuft noch: Essen und Schritte von heute würden den Schnitt fälschlich drücken.
const NUR_FERTIGE = ['kcal', 'eiweiss', 'schritte'];

const punkteVon = (state, reihe, heuteIso, tage = alleTage(state)) => tage
  .filter((t) => t.datum && (NUR_FERTIGE.includes(reihe) ? t.datum < heuteIso : t.datum <= heuteIso))
  .map((t) => ({ datum: t.datum, wert: TAGESWERT[reihe](t, state) })).filter((p) => zahl(p.wert));

/**
 * Zeitraum { von, bis } zur Auswahl. Endet heute und beginnt frühestens beim ersten Wert,
 * damit der Graph nicht halb leer ist; mindestens eine Woche.
 */
export function trendZeitraum(state, wahl, heuteIso) {
  const tage = (ZEITRAEUME.find(([k]) => k === wahl) || ZEITRAEUME[1])[2];
  const erste = [...alleTage(state).filter((t) => t.datum && (Object.values(TAGESWERT).some((f) => zahl(f(t, state))))).map((t) => t.datum),
    ...bauchMessungen(state).map((m) => m.datum), ...krafttage(state).map((t) => t.datum)].filter((d) => d <= heuteIso).sort()[0] || heuteIso;
  let von = tage === null || erste > plusTage(heuteIso, -tage) ? erste : plusTage(heuteIso, -tage);
  if (diffTage(von, heuteIso) < 7) von = plusTage(heuteIso, -7);
  return { von, bis: heuteIso };
}

/**
 * Alle Reihen im Zeitraum. 7-Tage-Schnitte rechnen auch mit den Tagen vor `von`.
 *   gewicht, kcal, eiweiss, schritte, schlaf: [{ datum, wert }] (7-Tage-Schnitt); kcal zusätzlich min/max =
 *     grüner Korridor, gemittelt über dieselben Tage wie der Schnitt (Urlaub, Minimalversion und Fußball sind so berücksichtigt)
 *   bauch: [{ datum, wert }] Messungen · bauchZiel
 *   kraft: [{ datum: Montag, wert, laeuft }] Einheiten je Woche
 */
export function trendReihen(state, { von, bis }, heuteIso) {
  const imBild = (p) => p.datum >= von && p.datum <= bis;
  const aus = {};
  const tage = alleTage(state);
  for (const reihe of Object.keys(TAGESWERT)) aus[reihe] = gleitSchnitt(punkteVon(state, reihe, heuteIso, tage)).filter(imBild).map(({ datum, wert }) => ({ datum, wert }));
  const korridor = punkteVon(state, 'kcal', heuteIso, tage).filter((p) => p.datum >= plusTage(von, -6)).map((p) => ({ datum: p.datum, k: tagBewertung(state, p.datum, heuteIso).ziele.kcal }));
  const min = gleitSchnitt(korridor.map((p) => ({ datum: p.datum, wert: p.k.min }))), max = gleitSchnitt(korridor.map((p) => ({ datum: p.datum, wert: p.k.max })));
  aus.kcal = aus.kcal.map((p) => ({ ...p, min: min.find((x) => x.datum === p.datum).wert, max: max.find((x) => x.datum === p.datum).wert }));
  aus.bauch = bauchMessungen(state).filter(imBild);
  aus.bauchZiel = zielWert(state.ziele, 'bauch_ziel', heuteIso);
  aus.kraft = [];
  const einheiten = krafttage(state);
  if (einheiten.some((t) => t.datum >= montag(von) && t.datum <= bis)) {
    for (let mo = montag(von); mo <= bis; mo = plusTage(mo, 7)) {
      const so = plusTage(mo, 6);
      aus.kraft.push({ datum: mo, wert: einheiten.filter((t) => t.datum >= mo && t.datum <= so && t.datum <= heuteIso).length, laeuft: so >= heuteIso });
    }
  }
  return aus;
}

/** Teilt eine Reihe dort, wo länger als `hoechstens` Tage kein Wert liegt, damit keine Linie Lücken überbrückt. */
export function abschnitte(punkte, hoechstens = 10) {
  const aus = [];
  punkte.forEach((p, i) => { if (!i || diffTage(punkte[i - 1].datum, p.datum) > hoechstens) aus.push([]); aus.at(-1).push(p); });
  return aus;
}

/** Alle Werte eines Tages für die Anzeige beim Antippen: [{ reihe, tag, schnitt, mindestens, vom, naechste }] (naechste = folgende Bauchmessung) */
export function trendTag(state, datum, heuteIso) {
  const w = tagWerte(state, datum);
  const zeilen = Object.keys(TAGESWERT).map((reihe) => {
    const imFenster = punkteVon(state, reihe, heuteIso).filter((p) => p.datum <= datum && p.datum > plusTage(datum, -7));
    const tag = TAGESWERT[reihe]({ ...w, datum }, state);
    const feld = { kcal: 'kcal', eiweiss: 'eiweiss_g' }[reihe];
    return { reihe, tag: zahl(tag) ? tag : null, schnitt: imFenster.length ? imFenster.reduce((a, p) => a + p.wert, 0) / imFenster.length : null, mindestens: !!feld && (w.mindestens || []).includes(feld) };
  });
  const messungen = bauchMessungen(state);
  const bauch = messungen.filter((m) => m.datum <= datum).at(-1);
  const mo = montag(datum);
  const reihen = Object.fromEntries([...zeilen,
    { reihe: 'bauch', tag: bauch ? bauch.wert : null, vom: bauch && bauch.datum !== datum ? bauch.datum : null, naechste: messungen.find((m) => m.datum > datum) || null },
    { reihe: 'kraft', tag: krafttage(state).filter((t) => t.datum >= mo && t.datum <= plusTage(mo, 6) && t.datum <= heuteIso).length }].map((z) => [z.reihe, z]));
  return Object.keys(REIHEN).map((k) => reihen[k]);
}

/** Beschriftung der Zeitachse: bis etwa zwei Monate einzelne Tage, darüber Monatsanfänge (höchstens etwa 6). */
export function zeitMarken(von, bis) {
  const tage = diffTage(von, bis);
  if (tage <= 62) return [von, plusTage(von, Math.round(tage / 2)), bis].map((x) => ({ x, art: 'tag' }));
  const monate = [];
  let [j, m] = von.split('-').map(Number);
  for (;;) {
    m += 1; if (m > 12) { m = 1; j += 1; }
    const x = `${j}-${String(m).padStart(2, '0')}-01`;
    if (x > bis) break;
    monate.push({ x, art: 'monat' });
  }
  const schritt = Math.ceil(monate.length / 6);
  return monate.filter((_, i) => (monate.length - 1 - i) % schritt === 0);
}
