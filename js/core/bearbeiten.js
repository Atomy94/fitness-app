// Gespeicherte Krafteinheit nachträglich bearbeiten (reine Logik, in Node testbar).
// Gearbeitet wird auf einer Kopie der Übungen; erst uebernehme() ändert die Einheit.
// Zeiten aus dem Live-Training (start, dauer_sek, pause_sek je Satz, pause_geplant_sek je Übung, start/ende/dauer_min der
// Einheit) bleiben unberührt. Ergänzte Sätze haben keine Zeiten; mit einem gelöschten Satz verschwinden nur seine eigenen.

import { UHR_FELDER, pulsFehler } from './cardio.js';

const kopie = (x) => JSON.parse(JSON.stringify(x));

/** Werte der Uhr (seit 1.56): puls_schnitt, puls_max, kcal_aktiv; fehlende = null */
const uhrVon = (t) => Object.fromEntries(UHR_FELDER.map((f) => [f, t[f] ?? null]));

/** Arbeitskopie. basis = Stand beim Öffnen (erkennt Änderungen von außen, z. B. durch einen Import). */
export function bearbeitung(t) {
  const uebungen = kopie(t.uebungen || []);
  return { id: t.id, basis: JSON.stringify(uebungen), uebungen, uhrBasis: JSON.stringify(uhrVon(t)), uhr: uhrVon(t) };
}

/** Passt die Arbeitskopie noch zur gespeicherten Einheit? */
export const passtZu = (b, t) => !!b && b.id === t.id && b.basis === JSON.stringify(t.uebungen || []) && b.uhrBasis === JSON.stringify(uhrVon(t));
export const istGeaendert = (b) => JSON.stringify(b.uebungen) !== b.basis || JSON.stringify(b.uhr) !== b.uhrBasis;

/** Womit wird die Übung gezählt: 'sek' (Halten), 'band' oder 'kg'. */
export function satzArt(saetze) {
  if (saetze.length && saetze.every((x) => x.sek !== undefined && x.wdh === undefined)) return 'sek';
  return saetze.some((x) => x.band) ? 'band' : 'kg';
}

/** Neuer Satz mit den Werten des letzten, ohne dessen Zeiten. */
export function neuerSatz(vorlage) {
  const s = {};
  for (const f of ['wdh', 'kg', 'sek', 'band']) if (vorlage && vorlage[f] !== undefined) s[f] = vorlage[f];
  return Object.keys(s).length ? s : { wdh: null, kg: 0 };
}

const zahl = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Erster Grund, warum sich nicht speichern lässt, sonst ''. */
export function bearbeitungFehler(b) {
  const vorher = JSON.parse(b.basis);
  for (const [i, u] of b.uebungen.entries()) {
    const alt = (vorher[i] && vorher[i].saetze) || [];
    for (const [j, x] of (u.saetze || []).entries()) {
      if (zahl(x.wdh) || zahl(x.sek)) continue;
      if (alt.some((y) => JSON.stringify(y) === JSON.stringify(x))) continue; // schon vorher unvollständig (Import)
      return `${u.name}, Satz ${j + 1}: Bitte ${satzArt(alt) === 'sek' ? 'die Sekunden' : 'die Wiederholungen'} eintragen.`;
    }
  }
  if (vorher.some((u) => (u.saetze || []).length) && !b.uebungen.some((u) => (u.saetze || []).length)) return 'Mindestens ein Satz muss bleiben. Die ganze Einheit löschst du in der Detailansicht.';
  return pulsFehler(b.uhr);
}

/** Schreibt die Werte der Uhr in die Einheit; leere Felder entfallen. */
export function setzeUhr(t, uhr) {
  for (const f of UHR_FELDER) if (typeof uhr[f] === 'number') t[f] = uhr[f]; else delete t[f];
}

/** Schreibt die Arbeitskopie in die Einheit t. Übungen, deren Sätze alle gelöscht wurden, entfallen. */
export function uebernehme(t, b) {
  const vorher = JSON.parse(b.basis);
  t.uebungen = kopie(b.uebungen).filter((u, i) => (u.saetze || []).length || !((vorher[i] && vorher[i].saetze) || []).length);
  for (const u of t.uebungen) if (!u.notiz) delete u.notiz;
  setzeUhr(t, b.uhr);
  return t;
}
