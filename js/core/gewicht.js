// Gewicht für die Karte auf "Heute": 7-Tage-Schnitt, Veränderung zur Vorwoche, Verlauf der letzten 4 Wochen.
// Gleiche Rechnung wie die Gewichtskarte unter "Fortschritt" (gleitSchnitt aus bewertung.js).

import { gleitSchnitt } from './bewertung.js';
import { plusTage } from './datum.js';
import { runde } from './zahl.js';

/** → null ohne Werte, sonst { wert, datum, diff | null, punkte: [{ datum, wert }] } */
export function gewichtKurz(state, d, tage = 28) {
  const punkte = Object.values(state.tage).filter((t) => t.datum <= d && typeof t.gewicht_kg === 'number').map((t) => ({ datum: t.datum, wert: t.gewicht_kg }));
  if (!punkte.length) return null;
  const schnitt = gleitSchnitt(punkte);
  const jetzt = schnitt.at(-1);
  const vorwoche = schnitt.findLast((p) => p.datum <= plusTage(jetzt.datum, -7));
  return { wert: jetzt.wert, datum: jetzt.datum, diff: vorwoche ? runde(jetzt.wert - vorwoche.wert, 1) : null, punkte: schnitt.filter((p) => p.datum > plusTage(d, -tage)) };
}
