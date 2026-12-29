// Kennzahl „Bewegtes Gewicht“ einer Krafteinheit: Summe aus kg × Wiederholungen. Reine Logik (in Node testbar).
// Wird immer berechnet, nie gespeichert. Ohne Körpergewicht (kg 0 oder leer) und ohne Halteübungen (Sekunden).

import { uebungsSchluessel } from './state.js';
import { fmt } from './zahl.js';

/** Übungen, die immer jede Seite einzeln trainieren, auch wenn der Plan sie nicht mehr enthält. */
const EINSEITIG = /einarmig|einbeinig|ausfallschritt|split squat/i;
const JE_SEITE = /(je|pro) (seite|bein|arm)/i;
const JE_HAND = /(je|pro) hand/i;

/** Angaben zur Übung im Plan (Notiz und Wiederholungen), auch von der anspruchsvollen Version. einheit null = alle Einheiten */
function planText(plan, einheit, name) {
  const key = uebungsSchluessel(name);
  const listen = einheit === null ? Object.values(plan.einheiten || {}) : [(plan.einheiten || {})[einheit] || []];
  return listen.flat().flatMap((u) => [u, u.schwer]).filter((u) => u && u.name && uebungsSchluessel(u.name) === key).map((u) => `${u.notiz || ''} ${u.wdh || ''}`).join(' ');
}

/**
 * Faktor einer Übung: ×2 bei „je Seite“/„je Bein“. Bei zwei Hanteln ist kg das Gewicht beider zusammen;
 * nur wenn der Plan DIESER Einheit „je Hand“ sagt (Gym A/B), steht dort eine Hantel, dann noch einmal ×2.
 */
export function gewichtFaktor(state, einheit, u) {
  const plan = state.einstellungen.plan || {};
  const seite = EINSEITIG.test(u.name) || JE_SEITE.test(`${u.name} ${u.notiz || ''} ${planText(plan, null, u.name)}`);
  const hand = JE_HAND.test(`${u.name} ${planText(plan, einheit, u.name)}`);
  return (seite ? 2 : 1) * (hand ? 2 : 1);
}

/** Bewegtes Gewicht einer Einheit in ganzen kg; 0 ohne Sätze mit Gewicht. */
export function bewegtesGewicht(state, t) {
  return Math.round((t.uebungen || []).reduce((summe, u) => summe
    + gewichtFaktor(state, t.einheit, u) * (u.saetze || []).reduce((s, x) => s + (x.kg > 0 && x.wdh > 0 ? x.kg * x.wdh : 0), 0), 0));
}

/** { kg, diff } – diff zur letzten Einheit gleichen Namens davor (null, wenn es keine gibt); null ohne Sätze mit Gewicht. */
export function volumen(state, t) {
  if (t.typ !== 'kraft') return null;
  const kg = bewegtesGewicht(state, t);
  if (!kg) return null;
  const vor = state.trainings.filter((x) => x.typ === 'kraft' && !x.ersetzt && x.einheit === t.einheit && x.datum < t.datum)
    .reduce((a, x) => (!a || x.datum > a.datum ? x : a), null);
  return { kg, diff: vor ? kg - bewegtesGewicht(state, vor) : null };
}

/** "Bewegtes Gewicht: 3.480 kg (+260 kg zum letzten Kraft A) · ohne Körpergewichtsübungen", sonst ''. */
export function volumenText(state, t) {
  const v = volumen(state, t);
  if (!v) return '';
  const vergleich = v.diff === null ? '' : ` (${v.diff > 0 ? '+' : v.diff < 0 ? '−' : '±'}${fmt(Math.abs(v.diff))} kg zum letzten ${t.einheit})`;
  return `Bewegtes Gewicht: ${fmt(v.kg)} kg${vergleich} · ohne Körpergewichtsübungen`;
}
