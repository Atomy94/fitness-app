// Lage des laufenden Tages für Status-Pille und Lichtschein auf "Heute".
// Bewusst nur eine Anzeige: Ein halber Tag ist nicht "verfehlt". Gemeldet wird erst, wenn die Kalorien
// ÜBER dem grünen Bereich liegen. Die Bewertung (Farben, Prozent, Kalender, Streak) bleibt davon unberührt.

import { fmt } from './zahl.js';

/** kcal: gegessen (oder null), z: Kalorienziele des Tages aus tagesZiele().kcal → { status, text } */
export function tagesLage(kcal, z) {
  if (kcal === null || kcal === undefined) return { status: 'offen', text: 'Noch offen' };
  if (kcal > z.gelbMax) return { status: 'rot', text: 'Drüber' };
  if (kcal > z.max) return { status: 'gelb', text: 'Knapp' };
  return { status: 'gruen', text: 'Auf Kurs' };
}

/**
 * Farbe eines Nährwerts (aus naehrwerte()) für den LAUFENDEN Tag: Was sich noch füllen kann, ist nicht rot.
 * Eiweiß ist blau, über der Obergrenze gelb. Zu viel (gesättigte Fette, Salz) behält seine Farbe.
 */
export function laufendeFarbe(n) {
  if (!n.status || n.status === 'leer') return 'grau';
  if (n.zuWenig) return 'blau'; // Kalorien unter dem grünen Bereich: läuft noch
  if (n.feld === 'eiweiss_g') return n.hinweis ? 'gelb' : 'blau';
  if (n.feld === 'ballaststoffe_g' && n.status === 'rot') return 'gelb';
  return n.status;
}

/** Bezugswert für den Balken und kurzer Zieltext je Nährwert; null = kein Ziel (Kohlenhydrate, Zucker). z: tagesZiele() */
export function naehrZiel(feld, z) {
  return {
    kcal: { wert: z.kcal.ziel, text: `Ziel ${fmt(z.kcal.ziel)}` },
    eiweiss_g: { wert: z.eiweiss.ziel, text: `Ziel ${fmt(z.eiweiss.ziel)}` },
    fett_g: { wert: z.fett.min, text: `${fmt(z.fett.min)}–${fmt(z.fett.max)}` },
    ges_fett_g: { wert: z.gesFett.max, text: `bis ${fmt(z.gesFett.max)}` },
    ballaststoffe_g: { wert: z.ballaststoffe.min, text: `ab ${fmt(z.ballaststoffe.min)}` },
    salz_g: { wert: z.salz.max, text: `bis ${fmt(z.salz.max, 1)}` },
  }[feld] || null;
}

/** Große Zahl der Hauptkarte: kcal übrig bis zum TAGESZIEL (nicht bis zur Obergrenze), darüber "+X" in Gelb bzw. Rot. */
export function kcalRest(kcal, z) {
  const gegessen = kcal ?? null;
  if (gegessen === null) return { zahl: fmt(z.ziel), text: `kcal übrig · 0 von ${fmt(z.ziel)}`, status: null };
  const rest = z.ziel - gegessen;
  const vonZiel = `${fmt(gegessen)} von ${fmt(z.ziel)}`;
  if (rest >= 0) return { zahl: fmt(rest), text: `kcal übrig · ${vonZiel}`, status: null };
  return { zahl: `+${fmt(-rest)}`, text: `kcal drüber · ${vonZiel}`, status: gegessen > z.gelbMax ? 'rot' : 'gelb' };
}

/** Farbstatus der drei Bereiche für HEUTE: Was noch zu schaffen ist, ist "offen" statt "verfehlt". Zu viele Kalorien bleiben sichtbar. */
export function laufendeBereiche(b) {
  const zuViel = b.tag.kcal > b.ziele.kcal.max;
  const offen = (s) => (s === 'gruen' || s === 'grau' || s === 'leer' ? s : 'offen');
  return { ernaehrung: zuViel ? b.ernaehrung : offen(b.ernaehrung), training: b.training === 'rot' ? 'offen' : b.training, schritte: offen(b.schritte) };
}
