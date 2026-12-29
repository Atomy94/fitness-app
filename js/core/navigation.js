// Navigation: welcher Bildschirm zu welchem der 5 Reiter gehört und wohin "Zurück" führt.
// Reine Logik (tests/navigation.test.mjs). Neuer Bildschirm → hier und in SCREENS (js/ui/bildschirme.js) eintragen.

export const REITER = ['heute', 'essen', 'training', 'fortschritt', 'mehr'];

/** Bildschirm (Adresse) → Reiter, unter dem er wohnt */
export const HEIMAT = {
  heute: 'heute', essen: 'essen', training: 'training', fortschritt: 'fortschritt', mehr: 'mehr',
  trends: 'fortschritt', fotos: 'fortschritt', checkin: 'fortschritt', kalender: 'fortschritt', schlaf: 'fortschritt', tag: 'fortschritt',
  rezepte: 'essen', lebensmittel: 'essen', cloud: 'mehr',
};

/** Unterreiter oben im Reiter „Essen“ */
export const ESSEN_TEILE = [['essen', 'Heute'], ['rezepte', 'Rezepte'], ['lebensmittel', 'Lebensmittel']];
/** Unterreiter oben im Reiter „Fortschritt“ (seitlich wischbar). Der Reiter öffnet mit dem ersten. */
export const FORTSCHRITT_TEILE = [['trends', 'Trends'], ['fortschritt', 'Messungen'], ['fotos', 'Fotos'], ['checkin', 'Check-in'], ['kalender', 'Kalender'], ['schlaf', 'Schlaf']];

/** Unterreiter, die zu einem Bildschirm gehören; Unterseiten (mit Zurück-Knopf) haben keine. */
export const teileVon = (bildschirm) => [ESSEN_TEILE, FORTSCHRITT_TEILE].find((t) => t.some(([a]) => a === bildschirm)) || null;

/** Umgezogene Adressen (1.45): alte Links führen weiter ans Ziel. */
export const UMGEZOGEN = { 'mehr/checkin': 'checkin', 'mehr/einstellungen': 'mehr/ziele', 'mehr/daten': 'mehr/sicherung', 'mehr/gesundheit': 'mehr/blutwerte' };

/** Einstiegsseiten: ohne Zurück-Knopf. Von hier aus merkt sich die App die Herkunft. */
export const EINSTIEGE = [...new Set([...REITER, ...ESSEN_TEILE.map(([a]) => a), ...FORTSCHRITT_TEILE.map(([a]) => a)])];

// Bildschirme mit mehreren Eingängen: „Zurück“ führt dorthin, wo man herkam.
const MEHRERE_EINGAENGE = {
  tag: ['kalender', 'heute', 'essen', 'schlaf', 'training', 'trends'],
  'mehr/plan': ['mehr', 'training'],
  'mehr/kraftindex': ['mehr/plan', 'trends'],
};

/**
 * teile: Adresse in Teilen (['tag', '2026-01-01']), ziel: Zurück-Ziel des Bildschirms,
 * herkunft: zuletzt besuchte Einstiegsseite → { zurueck, reiter }
 */
export function navigation(teile, ziel, herkunft) {
  const eingaenge = MEHRERE_EINGAENGE[teile.slice(0, 2).join('/')] || MEHRERE_EINGAENGE[teile[0]];
  const vonDort = eingaenge && eingaenge.includes(herkunft);
  return {
    zurueck: vonDort && eingaenge.includes(ziel) ? herkunft : ziel || null,
    reiter: vonDort ? HEIMAT[herkunft] : HEIMAT[teile[0]] || 'heute',
  };
}
