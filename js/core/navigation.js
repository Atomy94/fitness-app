// Navigation: welcher Bildschirm zu welchem der 5 Reiter gehört und wohin "Zurück" führt.
// Reine Logik (tests/navigation.test.mjs). Neuer Bildschirm → hier und in SCREENS (js/app.js) eintragen.

export const REITER = ['heute', 'essen', 'training', 'fortschritt', 'mehr'];

/** Bildschirm (Adresse) → Reiter, unter dem er wohnt */
export const HEIMAT = {
  heute: 'heute', essen: 'essen', training: 'training', fortschritt: 'fortschritt', mehr: 'mehr',
  kalender: 'fortschritt', schlaf: 'fortschritt', trends: 'fortschritt', tag: 'fortschritt', fotos: 'fortschritt', rezepte: 'mehr', lebensmittel: 'essen', cloud: 'mehr',
};

/** Umschalter oben im Reiter „Fortschritt“ */
export const FORTSCHRITT_TEILE = [['fortschritt', 'Übersicht'], ['kalender', 'Kalender'], ['schlaf', 'Schlaf'], ['trends', 'Trends']];

/** Einstiegsseiten: ohne Zurück-Knopf. Von hier aus merkt sich die App die Herkunft. */
export const EINSTIEGE = [...REITER, 'kalender', 'schlaf', 'trends'];

// Bildschirme mit mehreren Eingängen: „Zurück“ führt dorthin, wo man herkam.
const MEHRERE_EINGAENGE = {
  tag: ['kalender', 'heute', 'essen', 'schlaf', 'training', 'trends'],
  fotos: ['fortschritt', 'mehr', 'heute'],
  rezepte: ['mehr', 'essen'],
  lebensmittel: ['essen', 'mehr'],
  'mehr/checkin': ['mehr', 'fortschritt'],
  'mehr/kraftindex': ['mehr/einstellungen', 'trends'],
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
