// Cardio-Einträge: Strecke (gemessen oder geschätzt), Quelle, Puls, aktive Kalorien. Reine Logik (in Node testbar).
// Geschätzte Strecken (km_geschaetzt: true) zählen nicht zu Bestwerten und km-Summen, sondern werden getrennt geführt.

import { fmt } from './zahl.js';

export const CARDIO_QUELLEN = ['Laufband', 'Uhr', 'Schritte', 'manuell'];

/** Ist die Art Fußball (z. B. "Hallenfußball")? */
export const istFussball = (art) => /fu(ß|ss)ball/i.test(art || '');

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

/** "4,2 km" bzw. "ca. 4,2 km" bei geschätzter Strecke; ohne Strecke ''. */
export function kmText(t) {
  if (!zahl(t.km) || t.km <= 0) return '';
  return `${t.km_geschaetzt ? 'ca. ' : ''}${fmt(t.km, 2)} km`;
}

/** "Puls Ø 142 · max 175" (nur vorhandene Teile), sonst ''. */
export function pulsText(t) {
  const teile = [zahl(t.puls_schnitt) ? `Ø ${fmt(t.puls_schnitt)}` : null, zahl(t.puls_max) ? `max ${fmt(t.puls_max)}` : null].filter(Boolean);
  return teile.length ? `Puls ${teile.join(' · ')}` : '';
}

/**
 * Überblick über alle Einträge einer Art (genau gleicher Name, Groß/klein egal):
 * { anzahl, minuten, km (nur gemessene), kmGeschaetzt, anzahlGeschaetzt, laengste (gemessener Eintrag mit der längsten Strecke | null),
 *   pulsSchnitt (Ø der Puls-Ø-Werte | null), kcalAktiv (Summe | null) }
 */
export function cardioStatistik(state, art) {
  const key = String(art || '').toLowerCase();
  const liste = state.trainings.filter((t) => t.typ === 'cardio' && String(t.art || '').toLowerCase() === key);
  const mitKm = liste.filter((t) => zahl(t.km) && t.km > 0);
  const gemessen = mitKm.filter((t) => !t.km_geschaetzt);
  const geschaetzt = mitKm.filter((t) => t.km_geschaetzt);
  const summe = (l, f) => l.reduce((a, t) => a + (zahl(t[f]) ? t[f] : 0), 0);
  const puls = liste.filter((t) => zahl(t.puls_schnitt));
  const kcal = liste.filter((t) => zahl(t.kcal_aktiv));
  return {
    anzahl: liste.length,
    minuten: summe(liste, 'dauer_min'),
    km: Math.round(summe(gemessen, 'km') * 100) / 100,
    kmGeschaetzt: Math.round(summe(geschaetzt, 'km') * 100) / 100,
    anzahlGeschaetzt: geschaetzt.length,
    laengste: gemessen.reduce((a, t) => (!a || t.km > a.km ? t : a), null),
    pulsSchnitt: puls.length ? Math.round(summe(puls, 'puls_schnitt') / puls.length) : null,
    kcalAktiv: kcal.length ? summe(kcal, 'kcal_aktiv') : null,
  };
}

/** Puls-Verlauf (z. B. für Fußball): [{ datum, schnitt, max }] nach Datum, nur Einträge mit Puls. */
export function pulsVerlauf(state, passt = istFussball) {
  return state.trainings
    .filter((t) => t.typ === 'cardio' && passt(t.art) && (zahl(t.puls_schnitt) || zahl(t.puls_max)))
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0))
    .map((t) => ({ datum: t.datum, schnitt: zahl(t.puls_schnitt) ? t.puls_schnitt : null, max: zahl(t.puls_max) ? t.puls_max : null }));
}
