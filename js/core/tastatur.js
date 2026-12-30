// Welcher Teil des Bildschirms bleibt neben der Tastatur frei? Reine Rechnung für sheet() in js/ui/bausteine.js.
// iOS verkleinert die Seite bei offener Tastatur nicht, nur den sichtbaren Ausschnitt (window.visualViewport).

/**
 * sicht: window.visualViewport ({ height, offsetTop, scale }) · seite: Höhe der Seite (documentElement.clientHeight).
 * Ergebnis: { tastatur: von unten verdeckte Höhe, sichtbar: freie Höhe } in px, oder null ohne Tastatur.
 */
export function tastaturMasse(sicht, seite) {
  if (!sicht || !seite || sicht.scale > 1.05) return null; // mit zwei Fingern vergrößert: kein Zeichen für eine Tastatur
  if (seite - sicht.height < 120) return null; // nur Leisten des Browsers oder Rundung
  return { tastatur: Math.max(0, Math.round(seite - sicht.height - sicht.offsetTop)), sichtbar: Math.round(sicht.height) };
}
