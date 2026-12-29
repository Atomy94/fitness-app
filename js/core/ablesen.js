// Werte beim Wischen über einen Graphen ablesen: nächster Datenpunkt, Beschriftung, Lage der Karte.
// Reine Logik ohne Bildschirm-Code (in Node testbar). Bedienung und Anzeige: js/ui/ablesen.js

import { WT_KURZ, wochentag, plusTage, de, deKurz, kw } from './datum.js';

/**
 * Fasst Werte zu Haltepunkten zusammen: je Datum einer, nach Datum sortiert. Tage ohne Wert kommen nicht vor.
 * werte: [{ datum, x, … }] (x = Lage im Graphen). Ergebnis: [{ datum, x, werte: […] }]
 */
export function haltepunkte(werte) {
  const je = new Map();
  for (const w of werte) {
    if (!je.has(w.datum)) je.set(w.datum, { datum: w.datum, x: w.x, werte: [] });
    je.get(w.datum).werte.push(w);
  }
  return [...je.values()].sort((a, b) => (a.datum < b.datum ? -1 : 1));
}

/**
 * Haltepunkt, der dem Finger am nächsten liegt (bei Gleichstand der frühere), oder null.
 * bevorzugt: [{ datum, x, y }] seltene Punkte (z. B. Bauchmessungen), die in ihrer Nähe Vorrang haben.
 */
export function naechsterPunkt(punkte, x, y = null, bevorzugt = []) {
  if (!punkte.length) return null;
  if (y !== null) {
    const nah = bevorzugt.filter((p) => Math.abs(p.x - x) < 10 && Math.abs(p.y - y) < 16).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const treffer = nah && punkte.find((p) => p.datum === nah.datum);
    if (treffer) return treffer;
  }
  return punkte.reduce((a, p) => (Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a));
}

/** „Mo, 28.12.“ (anderes Jahr: „So, 28.12.2025“), bei Wochenpunkten „KW 53 · 28.12.–03.01.“ */
export function ableseDatum(datum, heuteIso, wochen = false) {
  if (wochen) return `KW ${kw(datum)} · ${deKurz(datum)}–${deKurz(plusTage(datum, 6))}`;
  return `${WT_KURZ[wochentag(datum) - 1]}, ${datum.slice(0, 4) === heuteIso.slice(0, 4) ? deKurz(datum) : de(datum)}`;
}

/** Phasen, die an einem Tag (bei wochen: in dieser Woche) liegen. */
export const phasenAm = (phasen, datum, wochen = false) => phasen.filter((p) => p.von <= (wochen ? plusTage(datum, 6) : datum) && p.bis >= datum);

/**
 * Lage der Karte auf dem Bildschirm (px). Sie schwebt über Punkt und Finger, rechts neben der Linie;
 * reicht der Platz dort nicht, links davon. Sie ragt nie über den Bildschirm hinaus.
 */
export function kartenLage({ x, y, fingerY = y, breite, hoehe, schirm, abstand = 20, rand = 8 }) {
  let links = x + abstand;
  if (links + breite > schirm - rand) links = x - abstand - breite;
  links = Math.max(rand, Math.min(links, schirm - rand - breite));
  return { links, oben: Math.max(rand, Math.min(y, fingerY) - abstand - hoehe) };
}

/** Wohin geht die Bewegung seit dem Aufsetzen? 'wischen' (seitlich), 'scrollen' (senkrecht) oder null (noch unklar). */
export function richtung(dx, dy, schwelle = 6) {
  const a = Math.abs(dx), b = Math.abs(dy);
  if (Math.max(a, b) < schwelle) return null;
  return a >= b ? 'wischen' : 'scrollen';
}
