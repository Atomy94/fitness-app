// Ereignisse (Feiertage, Krankheit …) und Phasen für die Hintergrundflächen der Graphen.
// Reine Logik ohne Bildschirm-Code (in Node testbar). Gespeichert in der Sammlung "ereignisse":
//   [{ id, von, bis, art, name, farbe }]   (von/bis inklusive, farbe freiwillig)
// Ereignisse markieren nur: Ziele, Wochenplan und Bewertung ändert allein der Modus (js/core/modus.js).
// Modus-Zeiträume (Minimalversion, Urlaub) erscheinen automatisch als Phasen und werden hier nicht gespeichert.

import { diffTage, plusTage, montag, de, deKurz } from './datum.js';
import { modusListe, modusTitel } from './modus.js';

/** Schlüssel → Anzeigename und Startfarbe. */
export const EREIGNIS_ARTEN = {
  urlaub: { name: 'Urlaub', farbe: 'tuerkis' },
  minimal: { name: 'Minimalversion', farbe: 'grau' },
  feiertage: { name: 'Feiertage', farbe: 'violett' },
  krank: { name: 'Krank', farbe: 'orange' },
  verletzung: { name: 'Verletzung', farbe: 'rosa' },
  sonstiges: { name: 'Sonstiges', farbe: 'blau' },
};
/** Erlaubte Farben. Grün, Gelb und Rot bleiben der Bewertung vorbehalten. */
export const EREIGNIS_FARBEN = { tuerkis: 'Türkis', violett: 'Violett', orange: 'Orange', rosa: 'Rosa', blau: 'Blau', grau: 'Grau' };

/** Ereignisse, nach Beginn sortiert. */
export const ereignisListe = (state) => [...(state.ereignisse || [])].sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0));

/** Prüft ein Ereignis; liefert eine Fehlermeldung oder null. */
export function ereignisFehler({ von, bis, art, name }) {
  if (!EREIGNIS_ARTEN[art]) return `Art muss einer von ${Object.keys(EREIGNIS_ARTEN).join(', ')} sein.`;
  if (!name || !String(name).trim()) return 'Ein Ereignis braucht einen Namen.';
  if (!von || !bis) return 'Ein Ereignis braucht Beginn und Ende (bei einem Tag zweimal dasselbe Datum).';
  if (bis < von) return `Das Ende (${de(bis)}) liegt vor dem Beginn (${de(von)}).`;
  return null;
}

/** Vorhandenes Ereignis mit gleicher Art, gleichem Beginn und gleichem Namen, sonst null. */
export const findeEreignis = (state, { von, art, name }) =>
  (state.ereignisse || []).find((e) => e.von === von && e.art === art && e.name.trim().toLowerCase() === String(name).trim().toLowerCase()) || null;

/** Modus-Zeitraum gleicher Art, der das Ereignis ganz enthält (dann wird es nicht doppelt gezeigt). */
export const modusDazu = (state, e) => modusListe(state.einstellungen).find((m) => m.art === e.art && m.von <= e.von && (!m.bis || e.bis <= m.bis)) || null;

/**
 * Alle Phasen: Ereignisse und Modus-Zeiträume, nach Beginn sortiert.
 * Ein offener Modus (bis auf Weiteres) reicht bis heute; hat er noch nicht begonnen, fehlt er.
 * Ergebnis: [{ von, bis, art, name, farbe, offen, quelle: 'modus' | 'ereignis' }]
 */
export function phasen(state, heuteIso) {
  const modi = modusListe(state.einstellungen).filter((m) => m.bis || m.von <= heuteIso)
    .map((m) => ({ von: m.von, bis: m.bis || heuteIso, art: m.art, name: m.name || modusTitel(m), farbe: EREIGNIS_ARTEN[m.art].farbe, offen: !m.bis, quelle: 'modus' }));
  const eigene = ereignisListe(state).filter((e) => !modusDazu(state, e))
    .map((e) => ({ von: e.von, bis: e.bis, art: e.art, name: e.name, farbe: EREIGNIS_FARBEN[e.farbe] ? e.farbe : EREIGNIS_ARTEN[e.art].farbe, offen: false, quelle: 'ereignis' }));
  return [...modi, ...eigene].sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0));
}

/** Zeitraum kurz: „24.12.–27.12.“, „24.12.“ (ein Tag) oder „seit 07.12.“ (offen). */
export const phasenZeit = (p) => (p.offen ? `seit ${deKurz(p.von)}` : p.von === p.bis ? deKurz(p.von) : `${deKurz(p.von)}–${deKurz(p.bis)}`);

/**
 * Phasen als Flächen eines Graphen, der von x0 bis x1 (Datum) reicht. Lage in Tagen ab x0, auf den Graphen gekürzt.
 * Ein Tag reicht von einer halben Tagesbreite davor bis danach, damit der Punkt des Tages in der Fläche liegt.
 * wochen: Punkte stehen für ganze Wochen (am Montag) – markiert werden dann die betroffenen Wochen.
 * Ergebnis: [{ ...phase, a, b }]
 */
export function phasenFlaechen(liste, x0, x1, wochen = false) {
  const tage = diffTage(x0, x1);
  const rand = wochen ? 3.5 : 0.5;
  return liste.map((p) => ({ ...p,
    a: Math.max(0, diffTage(x0, wochen ? montag(p.von) : p.von) - rand),
    b: Math.min(tage, diffTage(x0, wochen ? montag(p.bis) : p.bis) + rand) })).filter((p) => p.b > p.a);
}

/**
 * Verteilt die Beschriftungen auf höchstens `reihen` Zeilen, ohne dass sie sich überdecken.
 * flaechen: [{ name, x (linker Rand in px) }], breite(text) in px, rechts = rechter Rand.
 * Was nicht passt, bekommt keine Beschriftung (steht aber in der Legende).
 * Ergebnis: [{ index, text, x, reihe }]
 */
export function beschriftungen(flaechen, { breite, rechts, reihen = 2, zeichen = 16 }) {
  const ende = Array(reihen).fill(-Infinity);
  const aus = [];
  flaechen.forEach((f, index) => {
    const text = f.name.length > zeichen ? `${f.name.slice(0, zeichen - 1).trim()}…` : f.name;
    const x = Math.min(f.x, rechts - breite(text));
    const reihe = ende.findIndex((e) => x >= e + 4);
    if (reihe < 0) return;
    ende[reihe] = x + breite(text);
    aus.push({ index, text, x, reihe });
  });
  return aus;
}

/** Tage einer Phase innerhalb von [von, bis] (für Zählungen). */
export function phasenTage(p, von, bis) {
  const a = p.von > von ? p.von : von, b = p.bis < bis ? p.bis : bis;
  return a > b ? 0 : diffTage(a, b) + 1;
}
