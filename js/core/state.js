// Aufbau der gesamten App-Daten ("state") und Startzustand einer leeren Installation.
// Persönliche Werte stehen NICHT hier, sondern kommen über den Import (health-data.json, Claude-Import).

import { standardZiele } from './ziele.js';
import { standardKraftIndex } from './kraftfamilien.js';
import { plusTage, montag } from './datum.js';

import { rezepteAusArchiv } from './rezepte.js';
import { standardSnacks, quarkHinweisEntfernen } from './vorschlag.js';
import { modiAusMinimal } from './modus.js';
import { BAENDER_START } from './band.js';
import { bilderEintragen } from './uebungsbilder.js';
import { schmerzAusNotiz } from './cardio.js';
import { urlaubVorlage, URLAUB_EINHEITEN_START, referenzenFestschreiben } from './urlaub.js';

export const SAMMLUNGEN = ['tage', 'trainings', 'messungen', 'blutwerte', 'ziele', 'einstellungen', 'checkins', 'rezepte', 'lebensmittel', 'essen', 'vorlagen', 'ereignisse', 'uebungsinfos'];

export function neueId() {
  if (globalThis.crypto && globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Wochenplan: 1 = Montag … 7 = Sonntag. typ: kraft | laufband | bonus | fussball | frei */
export function standardWochenplan() {
  return {
    1: { typ: 'kraft', einheit: 'Kraft A', text: 'Kraft A' },
    2: { typ: 'laufband', minuten: 30, text: 'Laufband 30 Min.' },
    3: { typ: 'frei', text: 'Kein Trainingsziel' },
    4: { typ: 'kraft', einheit: 'Kraft B', text: 'Kraft B' },
    5: { typ: 'laufband', minuten: 30, text: 'Laufband 30 Min.' },
    // "wahl": beim Start fragt die App, welche Einheit es heute wird
    6: { typ: 'bonus', einheit: 'Kraft C', text: 'Kraft C oder Studio (Bonus)', wahl: [{ text: 'Alleine', einheit: 'Kraft C' }, { text: 'Im Studio', einheit: 'Studio' }] },
    7: { typ: 'fussball', text: 'Hallenfußball 1 Std. (fällt aus → Spaziergang ab 45 Min.) + Check-in' },
  };
}

/** Allgemeiner Beispielplan – wird beim Import durch den eigenen Plan ersetzt. */
export function standardEinheiten() {
  const u = (name, saetze, wdh, kg = null, extra = {}) => ({ name, saetze, wdh, kg, pause_sek: kg ? 75 : 45, ...extra });
  return {
    'Kraft A': [u('Liegestütze', 3, '10', null, { schwer: { name: 'Liegestütze Füße erhöht', wdh: '6-10', notiz: 'Füße auf einem Stuhl' } }), u('Einarmiges Rudern', 3, '10-12', 14), u('Schulterdrücken', 3, '8-12', 12, { schwer: { name: 'Einarmiges Schulterdrücken', kg: 10 } }), u('Glute Bridge', 3, '12-15', 10), u('Dead Bug', 3, '10')],
    'Kraft B': [u('Goblet Squat', 3, '10-12', 16), u('Ausfallschritt rückwärts', 2, '10', 8), u('Rudern vorgebeugt', 3, '8-12', 20), u('Kreuzheben gestreckt', 3, '12', 20, { schwer: { name: 'Einbeiniges Kreuzheben', wdh: '8-12', kg: 10 } }), u('Seitstütz', 2, '', null, { sek: 40 })],
    'Kraft C': [u('Liegestütze', 3, '10'), u('Einarmiges Rudern', 3, '12', 14), u('Schulterdrücken', 2, '10', 12), u('Unterarmstütz', 2, '', null, { sek: 40 })],
    Studio: [u('Klimmzüge mit Band', 4, ''), u('Dips', 4, ''), u('Liegestütze (Studio)', 4, '')],
  };
}

export function standardEinstellungen(start) {
  return {
    start, // erster Tag des Plans; davor wird Training nicht bewertet
    profil: {},
    phasen: [],
    modi: [], // Modus je Zeitraum: [{ art: 'minimal' | 'urlaub', von, bis|null, name, referenz_kg }] (js/core/modus.js)
    urlaubEinheiten: [...URLAUB_EINHEITEN_START],
    baender: [...BAENDER_START], // Bandstärken von der stärksten Hilfe zur schwächsten; der letzte Eintrag ist das Ziel // Einheiten im Urlaub; die ersten beiden wechseln sich ab
    minimalKraft: { minuten: 20, uebungen: 3 },
    plan: { maxMinuten: 30, wochenplan: standardWochenplan(), einheiten: standardEinheiten(), progression: '' },
    zielpfad: { von: start, bis: plusTage(start, 203) }, // Bauchumfang: linear von Start- auf Zielwert
    pauseSek: 60,
    snacks: standardSnacks(), // Snack-Liste für die Abend-Vorschläge auf "Heute"
    vorschlagAbStunde: 20, // ab dieser Uhrzeit erscheint die Karte "Für heute noch"
    autoImportOhneVorschau: false, // Auto-Importe des Kurzbefehls ohne Vorschau übernehmen (siehe core/eingang.js)
    kraftIndex: standardKraftIndex(), // Übungsfamilien und Faktoren (js/core/kraftindex.js)
    supplements: [],
    letzteSicherung: null,
    eingerichtet: false,
    archiv: {}, // Rohdaten für spätere Funktionen (z. B. Rezeptrechner)
  };
}

export function leererState(heuteIso) {
  const start = montag(heuteIso);
  return {
    tage: {},
    trainings: [],
    messungen: [],
    blutwerte: [],
    ziele: standardZiele(start),
    einstellungen: standardEinstellungen(start),
    checkins: {},
    rezepte: [],
    lebensmittel: [], // Nährwerte pro 100 g (js/core/lebensmittel.js)
    essen: {}, // Einträge je Datum (js/core/essen.js)
    vorlagen: [], // gespeicherte Mahlzeiten
    ereignisse: [], // Markierungen für die Graphen (js/core/ereignisse.js)
    uebungsinfos: [], // Ausführung und Muskeln je Übung (js/core/uebungsinfo.js)
  };
}

/** Füllt fehlende Teile auf (z. B. nach dem Wiederherstellen einer älteren Sicherung). */
export function ergaenze(state, heuteIso) {
  const leer = leererState(heuteIso);
  // Stände aus Version 1.0 kennen noch keine Rezepte: aus den aufbewahrten Rohdaten nachziehen.
  if (!Array.isArray(state.rezepte)) state.rezepte = rezepteAusArchiv(state.einstellungen && state.einstellungen.archiv);
  for (const s of SAMMLUNGEN) if (state[s] === undefined || state[s] === null) state[s] = leer[s];
  const e = state.einstellungen;
  // Bis 1.21 gab es nur die Minimalversion mit eigenen Zeiträumen: als Modi übernehmen (nichts geht verloren).
  if (!Array.isArray(e.modi)) e.modi = modiAusMinimal(e.minimal);
  delete e.minimal;
  for (const [k, v] of Object.entries(leer.einstellungen)) if (e[k] === undefined) e[k] = v;
  quarkHinweisEntfernen(e.snacks); // Quark-Grenze gibt es seit 1.24 nicht mehr
  if (!e.plan.wochenplan) e.plan.wochenplan = standardWochenplan();
  if (!e.plan.einheiten) e.plan.einheiten = standardEinheiten();
  // Urlaubs-Einheiten einmalig als Plan-Einheiten anlegen (vorhandene Einheiten bleiben unverändert)
  if (!e.urlaubVorlage) {
    const v = urlaubVorlage();
    for (const [name, liste] of Object.entries(v.einheiten)) if (!e.plan.einheiten[name]) e.plan.einheiten[name] = liste;
    e.plan.einheitHinweise = { ...v.hinweise, ...(e.plan.einheitHinweise || {}) };
    e.urlaubVorlage = true;
  }
  // Seit 1.26 hat die Plan-Übung ein eigenes Feld band: "Band schwarz · …" aus der Notiz übernehmen
  for (const liste of Object.values(e.plan.einheiten)) for (const u of liste || []) {
    const m = !u.band && typeof u.notiz === 'string' && u.notiz.match(/^Band (\S+) · (.*)$/);
    if (m) { u.band = m[1]; u.notiz = m[2]; }
  }
  referenzenFestschreiben(state, heuteIso);
  schmerzAusNotiz(state);
  bilderEintragen(state); // mitgelieferte Übungsfotos (seit 1.50)
  // Körpergewicht immer mit höchstens einer Nachkommastelle (ältere Stände hatten teils mehr)
  const eineStelle = (o) => { if (o && typeof o.gewicht_kg === 'number') o.gewicht_kg = Math.round(o.gewicht_kg * 10) / 10; };
  Object.values(state.tage).forEach(eineStelle);
  state.messungen.forEach(eineStelle);
  return state;
}

/** Tageseintrag holen (und bei Bedarf anlegen). */
export function tagVon(state, datum, anlegen = false) {
  let t = state.tage[datum];
  if (!t && anlegen) {
    t = { datum };
    state.tage[datum] = t;
  }
  return t || null;
}

/** Merkt die Herkunft eines Tagesfelds: 'manuell' (in der App gesetzt), 'auto' (import-auto-Datei) oder null (unbekannt/frei). */
export function merkeHerkunft(state, datum, feld, herkunft) {
  const tag = tagVon(state, datum, !!herkunft);
  if (!tag) return;
  if (herkunft) { (tag.herkunft ||= {})[feld] = herkunft; return; }
  if (!tag.herkunft) return;
  delete tag.herkunft[feld];
  if (!Object.keys(tag.herkunft).length) delete tag.herkunft;
}

/** Tageswert von Hand setzen: import-auto-Dateien überschreiben ihn danach nicht mehr. Leeren gibt das Feld wieder frei. */
export function setzeVonHand(state, datum, feld, wert) {
  const tag = tagVon(state, datum, true);
  const leer = wert === null || wert === undefined || wert === '';
  if (leer) delete tag[feld]; else tag[feld] = wert;
  merkeHerkunft(state, datum, feld, leer ? null : 'manuell');
}

export function trainingsAm(state, datum) {
  return state.trainings.filter((t) => t.datum === datum);
}

/** Vergleichsschlüssel für Übungsnamen ("Goblet Squat, Tempo 3-1-x" = "Goblet Squat (Tempo …)"). */
export function uebungsSchluessel(name) {
  return uebungsName(name).toLowerCase();
}

// Klammerzusätze, die nur ein Hinweis zur Ausführung sind und nicht zum Namen gehören:
// "(Tempo 3-1-x)", "(je Seite)", "(nach Dips)", "(langsam …)", "(2 × 10 kg)".
const HINWEIS_KLAMMER = /\s*\((?:tempo|je |nach |langsam|\d)[^)]*\)/gi;

/**
 * Name einer Übung ohne Ausführungshinweise: alles nach dem ersten Komma und Hinweis-Klammern fallen weg.
 * Andere Klammern gehören zum Namen: "Liegestütze (Studio)" ist eine eigene Übung mit eigenem Verlauf.
 */
export function uebungsName(name) {
  return String(name || '').split(',')[0].replace(HINWEIS_KLAMMER, '').replace(/\s+/g, ' ').trim();
}
