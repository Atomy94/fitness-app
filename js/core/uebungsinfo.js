// Übungsinfos: Ausführung und Muskeln je Übung (Sammlung "uebungsinfos", unabhängig von den Einheiten).
// Eintrag: { id, name, aliase[], bilder[], muskeln_haupt[], muskeln_hilf[], tipps[], fehler, quelle_bild, ohne_bilder (true = Fotos per Import entfernt) }
// Zuordnung nur über den Übungsnamen, sonst über "aliase". Es wird nichts geraten.

import { neueId, uebungsName, uebungsSchluessel } from './state.js';

/** Feste Liste: Nur diese Namen sind erlaubt (Import, Muskelkarte). */
export const MUSKELN = [
  'Brust', 'vordere Schulter', 'seitliche Schulter', 'hintere Schulter', 'Trizeps', 'Bizeps', 'Unterarme', 'Trapez', 'Latissimus',
  'oberer Rücken', 'unterer Rücken', 'gerade Bauchmuskeln', 'seitliche Bauchmuskeln', 'Gesäß', 'Quadrizeps', 'hintere Oberschenkel',
  'Adduktoren', 'Abduktoren', 'Waden', 'Hüftbeuger',
];
export const MAX_TIPPS = 4;

/** Name aus der festen Liste (Groß-/Kleinschreibung egal), sonst null. */
export const muskelName = (text) => (typeof text === 'string' && MUSKELN.find((m) => m.toLowerCase() === text.trim().toLowerCase())) || null;

/** Nur Bilder, die mit der App ausgeliefert werden: Pfad innerhalb der App, keine Internet-Adresse. */
export const istBildPfad = (text) => typeof text === 'string' && /^[a-z0-9_-]+(\/[a-z0-9_-]+)*\.(jpe?g|png|webp)$/i.test(text.trim());

export const neueUebungsinfo = (name) => ({ id: neueId(), name, aliase: [], bilder: [], muskeln_haupt: [], muskeln_hilf: [], tipps: [], fehler: '', quelle_bild: '' });

const infos = (state) => state.uebungsinfos || [];

/** Eintrag mit genau diesem Namen (ohne Aliase), sonst null. */
export const infoMitNamen = (state, name) => infos(state).find((i) => uebungsSchluessel(i.name) === uebungsSchluessel(name)) || null;

/** Info zu einer Übung: Der eigene Name geht vor, danach die Aliase. null = keine Info. */
export function uebungsinfo(state, name) {
  const s = uebungsSchluessel(name);
  if (!s) return null;
  return infoMitNamen(state, name) || infos(state).find((i) => (i.aliase || []).some((a) => uebungsSchluessel(a) === s)) || null;
}

const FELDER = ['aliase', 'bilder', 'muskeln_haupt', 'muskeln_hilf', 'tipps', 'fehler', 'quelle_bild'];

/**
 * Übernimmt einen geprüften Import-Eintrag (state ist schon die Kopie). Gleicher Name: genannte Felder ersetzen die alten, andere bleiben.
 * Ergebnis: { neu, felder: [{ feld, alt, neu }], hinweise: [Text] }
 */
export function infoEintragen(state, e) {
  const hinweise = [];
  let info = infoMitNamen(state, e.name);
  const neu = !info;
  if (!info) { info = neueUebungsinfo(e.name); (state.uebungsinfos ||= []).push(info); }

  const q = { ...e };
  if (q.aliase) {
    const gesehen = new Set([uebungsSchluessel(info.name)]);
    q.aliase = q.aliase.filter((a) => { const s = uebungsSchluessel(a); return s && !gesehen.has(s) && gesehen.add(s); });
  }
  // Ein Muskel steht nur einmal in der Karte: Hauptmuskel geht vor
  const haupt = q.muskeln_haupt || info.muskeln_haupt;
  const hilf = q.muskeln_hilf || info.muskeln_hilf;
  if (hilf.some((m) => haupt.includes(m))) q.muskeln_hilf = hilf.filter((m) => !haupt.includes(m));

  const text = (feld, v) => (Array.isArray(v) ? v.join(feld === 'tipps' ? ' · ' : ', ') : v) || null;
  const felder = [];
  for (const feld of FELDER) {
    if (q[feld] === undefined || JSON.stringify(q[feld]) === JSON.stringify(info[feld])) continue;
    felder.push({ feld, alt: text(feld, info[feld]), neu: text(feld, q[feld]) });
    info[feld] = q[feld];
  }

  // Bewusst geleert: Die mitgelieferten Fotos (js/core/uebungsbilder.js) kommen dann nicht zurück
  if (e.bilder) { if (e.bilder.length) delete info.ohne_bilder; else info.ohne_bilder = true; }

  // Jeder Name gehört zu genau einer Info, sonst wäre die Zuordnung Zufall
  for (const n of [info.name, ...info.aliase]) {
    const s = uebungsSchluessel(n);
    for (const andere of infos(state)) {
      if (andere === info) continue;
      if (uebungsSchluessel(andere.name) === s) { hinweise.push(`„${n}“ hat eine eigene Info. Für diese Übung gilt die eigene.`); continue; }
      const rest = andere.aliase.filter((a) => uebungsSchluessel(a) !== s);
      if (rest.length !== andere.aliase.length) { andere.aliase = rest; hinweise.push(`„${n}“ gehörte bisher zu „${andere.name}“ und wird dort entfernt.`); }
    }
  }
  return { neu, felder, hinweise };
}

/** Was zu einer Übung noch fehlt. info darf null sein. */
export function fehltBei(info) {
  const i = info || neueUebungsinfo('');
  return [!i.bilder.length && 'Bilder', !i.muskeln_haupt.length && 'Muskeln', !i.tipps.length && 'Tipps', !i.fehler && 'typischer Fehler'].filter(Boolean);
}

/**
 * Alle Übungen, jede einmal: zuerst aus allen Plan-Einheiten (mit den anspruchsvolleren Versionen),
 * danach solche, die nur in gespeicherten Trainings stehen (einheiten leer).
 * Ergebnis: [{ name, einheiten: [Name], info }]
 */
export function alleUebungen(state) {
  const liste = new Map();
  const dazu = (name, einheit) => {
    const s = uebungsSchluessel(name);
    if (!s) return;
    if (!liste.has(s)) liste.set(s, { name: uebungsName(name), einheiten: [], info: uebungsinfo(state, name) });
    const x = liste.get(s);
    if (einheit && !x.einheiten.includes(einheit)) x.einheiten.push(einheit);
  };
  for (const [einheit, uebungen] of Object.entries(state.einstellungen.plan.einheiten || {})) {
    for (const u of uebungen || []) { dazu(u.name, einheit); if (u.schwer) dazu(u.schwer.name, einheit); }
  }
  for (const t of state.trainings || []) if (t.typ === 'kraft') for (const u of t.uebungen || []) dazu(u.name);
  return [...liste.values()];
}
