// Halte-Timer für Übungen auf Zeit (Seitstütz, Unterarmstütz …): reine Rechnung, ohne Bildschirm und Ton.

/** Sekunden, um nach dem Tippen in Position zu gehen. */
export const VORLAUF_SEK = 5;

/** Zeitpunkte (ms) für die Töne: Beginn des Haltens und Erreichen des Ziels. */
export const haltenZeiten = (tippMs, ziel) => ({ beginn: tippMs + VORLAUF_SEK * 1000, ziel: tippMs + (VORLAUF_SEK + ziel) * 1000 });

/**
 * Stand zur Zeit jetzt. phase: 'bereit' (Vorlauf), 'halten' (zählt herunter), 'ziel' (erreicht, zählt weiter hoch).
 * zahl = große Zahl, sek = bisher gehalten (volle Sekunden), anteil = 0…1 bis zum Ziel
 */
export function haltenStand(tippMs, ziel, jetzt) {
  const lauf = (jetzt - haltenZeiten(tippMs, ziel).beginn) / 1000;
  if (lauf < 0) return { phase: 'bereit', zahl: String(Math.ceil(-lauf)), sek: 0, anteil: 0 };
  const sek = Math.floor(lauf);
  if (lauf < ziel) return { phase: 'halten', zahl: String(Math.ceil(ziel - lauf)), sek, anteil: lauf / ziel };
  return { phase: 'ziel', zahl: `+${sek - ziel}`, sek, anteil: 1 };
}

/** Wird jede Seite einzeln gehalten? (Seitstütz oder „je Seite“/„pro Seite“ im Namen oder in der Notiz) */
export const jeSeite = (u) => /seitst(ü|ue)tz|side plank|(je|pro) (seite|bein|arm)/i.test(`${u.name} ${u.planNotiz || ''}`);

/** Eingetragen wird die kürzere Seite: So lange ging es auf beiden. */
export const haltenErgebnis = (seiten) => Math.min(...seiten);
