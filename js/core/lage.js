// Lage des laufenden Tages für Status-Pille und Lichtschein auf "Heute".
// Bewusst nur eine Anzeige: Ein halber Tag ist nicht "verfehlt". Gemeldet wird erst, wenn die Kalorien
// ÜBER dem grünen Bereich liegen. Die Bewertung (Farben, Prozent, Kalender, Streak) bleibt davon unberührt.

/** kcal: gegessen (oder null), z: Kalorienziele des Tages aus tagesZiele().kcal → { status, text } */
export function tagesLage(kcal, z) {
  if (kcal === null || kcal === undefined) return { status: 'offen', text: 'Noch offen' };
  if (kcal > z.gelbMax) return { status: 'rot', text: 'Drüber' };
  if (kcal > z.max) return { status: 'gelb', text: 'Knapp' };
  return { status: 'gruen', text: 'Auf Kurs' };
}
