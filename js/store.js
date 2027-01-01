// Hält den aktuellen Datenstand im Speicher und schreibt Änderungen in IndexedDB.

import * as db from './db.js';
import { heute } from './core/datum.js';
import { SAMMLUNGEN, leererState, ergaenze } from './core/state.js';
import { demoState } from './core/demo.js';

export const DB_ECHT = 'fitness-app';
const DB_DEMO = 'fitness-app-demo';

export const S = {
  state: null,
  modus: 'echt', // 'echt' | 'demo'
  entwurf: null, // laufendes Training
  cloud: null, // Dropbox-Verbindung (nur bei echten Daten; nicht Teil der Sicherung)
  eingang: [], // von Claude abgelegte Einträge, die auf Bestätigung warten
};

let neuZeichnen = () => {};
let melde = () => {};
export function verbinde({ zeichne, meldung }) { neuZeichnen = zeichne; melde = meldung; }
export const neu = () => neuZeichnen();
export const meldung = (text) => melde(text);
export const heuteIso = () => heute();

// Bildschirme melden hier Timer an, die beim Verlassen gestoppt werden.
let aufraeumListe = [];
export function beiVerlassen(fn) { aufraeumListe.push(fn); }
export function raeumeAuf() { aufraeumListe.forEach((fn) => fn()); aufraeumListe = []; }

/** Läuft ein Training oder steht ein Formular offen, das erst mit „Speichern“ übernommen wird? Dann nicht von selbst neu zeichnen. */
export const formularOffen = () => !!document.querySelector('[data-laeuft], [data-formular]');
/** Fertig, sobald alle bereits gestarteten Speichervorgänge abgeschlossen sind. */
export const allesGeschrieben = () => db.lies(dbName(), []);

const dbName = () => (S.modus === 'demo' ? DB_DEMO : DB_ECHT);
/** Name der Datenbank des aktuellen Modus (für die Fotos, die nicht im Datenstand liegen). */
export const aktuelleDb = () => dbName();

function modusLesen() {
  try { return localStorage.getItem('fitness-modus') === 'demo' ? 'demo' : 'echt'; } catch { return 'echt'; }
}

export async function laden() {
  const modus = modusLesen();
  const roh = await db.lies(modus === 'demo' ? DB_DEMO : DB_ECHT, [...SAMMLUNGEN, 'entwurf']);
  // Die Verbindung im Speicher ist maßgeblich: Ein laufender Abgleich arbeitet damit weiter.
  if (!S.cloud) S.cloud = (await db.lies(DB_ECHT, ['cloud'])).cloud || null;
  // Ab hier ohne Pause: Modus und Daten wechseln gemeinsam, nie stehen Testdaten unter „echt“ (oder umgekehrt).
  S.modus = modus;
  S.entwurf = roh.entwurf || null;
  const vorhanden = SAMMLUNGEN.some((s) => roh[s] !== undefined);
  if (!vorhanden) {
    S.state = ergaenze(S.modus === 'demo' ? demoState(heuteIso()) : leererState(heuteIso()), heuteIso());
    await speichern(...SAMMLUNGEN);
  } else {
    const state = {};
    for (const s of SAMMLUNGEN) state[s] = roh[s];
    S.state = ergaenze(state, heuteIso());
  }
  // Bittet den Browser, die Daten nicht von sich aus zu löschen.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Wer informiert werden will, wenn sich Daten ändern (der Dropbox-Abgleich).
let aenderungsHoerer = () => {};
export function beiAenderung(fn) { aenderungsHoerer = fn; }
/** Meldet eine Änderung außerhalb des Datenstands (z. B. neues Foto), damit der Abgleich startet. */
export const meldeAenderung = () => aenderungsHoerer();

/** Speichert die genannten Sammlungen (ohne Angabe: alle). Ergebnis: true, oder false nach einer Fehlermeldung. */
export function speichern(...namen) {
  aenderungsHoerer();
  return speichernStill(...namen);
}

/** Wie speichern(), aber ohne den Abgleich anzustoßen (für Änderungen durch den Abgleich selbst). */
export function speichernStill(...namen) {
  const liste = namen.length ? namen : SAMMLUNGEN;
  const werte = {};
  for (const n of liste) werte[n] = S.state[n];
  return db.schreibe(dbName(), werte).then(() => true, nichtGespeichert);
}

// Nicht zum Neustart raten: Was noch nicht gespeichert ist, steht nur im Speicher und wäre dann weg.
function nichtGespeichert(e) {
  console.error(e);
  melde('Speichern fehlgeschlagen – App offen lassen und noch einmal versuchen.');
  return false;
}

export function speichereCloud() {
  return db.schreibe(DB_ECHT, { cloud: S.cloud || undefined }).catch((e) => console.error(e));
}

export function speichereEntwurf() {
  return db.schreibe(dbName(), { entwurf: S.entwurf || undefined }).then(() => true, nichtGespeichert);
}

/** Ersetzt den gesamten Stand (Import, Wiederherstellung). Scheitert das Speichern, bleibt der alte Stand und es gibt einen Fehler. */
export async function setzeState(state) {
  const vorher = S.state;
  S.state = ergaenze(state, heuteIso());
  if (await speichern(...SAMMLUNGEN)) return;
  S.state = vorher;
  throw new Error('Speichern fehlgeschlagen, es wurde nichts geändert.');
}

export async function wechsleModus(modus) {
  try { localStorage.setItem('fitness-modus', modus); } catch { /* privates Fenster */ }
  await laden();
  if (S.modus === 'echt') aenderungsHoerer(); // ein durch die Testdaten abgebrochener Abgleich wird nachgeholt
}

/** Testdaten neu erzeugen (nur im Testdaten-Modus). */
export async function demoZuruecksetzen() {
  if (S.modus !== 'demo') return;
  S.entwurf = null;
  await db.leere(DB_DEMO);
  await laden();
}

export async function allesLoeschen() {
  S.entwurf = null;
  const name = dbName();
  // Zuerst im Speicher: Ein gerade laufender Abgleich kann die gelöschten Daten so nicht zurückschreiben.
  if (S.modus === 'echt') S.state = ergaenze(leererState(heuteIso()), heuteIso());
  await db.leere(name);
  if (S.modus === 'echt') await speichereCloud(); // die Dropbox-Verbindung bleibt bestehen (und die Sicherung dort, siehe core/schutz.js)
  await laden();
}
