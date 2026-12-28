// Urlaubsmodus: Ziel ist Gewicht und Bauchumfang HALTEN. Reine Logik (in Node testbar).
// Ziele stehen als Zielschlüssel urlaub_… in den Daten (js/core/ziele.js), die Zeiträume in
// einstellungen.modi (js/core/modus.js). Im Urlaub gilt der Wochenplan nicht: Jede erledigte
// Krafteinheit macht den Tag grün, gezählt wird "Studio x von y (Bonus z)".

import { alleTage } from './essen.js';
import { modusAm, modusListe, zeitraumTage } from './modus.js';
import { zielWert } from './ziele.js';
import { plusTage, diffTage } from './datum.js';

export const URLAUB_EINHEITEN_START = ['Gym A', 'Gym B', 'Band-Zirkel'];

const schnitt = (w) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : null);
const runde2 = (v) => (v === null ? null : Math.round(v * 100) / 100);

/** Gewichte (Tage) in einem Zeitraum [von, bis]. */
function gewichte(state, von, bis) {
  return Object.values(state.tage).filter((t) => t.datum >= von && t.datum <= bis && typeof t.gewicht_kg === 'number').map((t) => t.gewicht_kg);
}

/** Referenz: Gewichtsschnitt der 7 Tage vor Urlaubsbeginn (gespeichert in referenz_kg, sonst berechnet). */
export function urlaubReferenz(state, m) {
  if (typeof m.referenz_kg === 'number') return m.referenz_kg;
  return runde2(schnitt(gewichte(state, plusTage(m.von, -7), plusTage(m.von, -1))));
}

/** Tage mit erledigter Krafteinheit im Zeitraum [von, bis]. */
export function studioTage(state, von, bis) {
  return [...new Set(state.trainings.filter((t) => t.typ === 'kraft' && !t.ersetzt && t.datum >= von && t.datum <= bis).map((t) => t.datum))].sort();
}

/** Letzter gültiger Bauchumfang bis einschließlich `bis` (optional ab `von`). */
function bauch(state, bis, von = '0000-00-00') {
  return (state.messungen || []).filter((x) => typeof x.bauch_cm === 'number' && !x.ungueltig && x.datum <= bis && x.datum >= von)
    .sort((a, b) => (a.datum < b.datum ? 1 : -1))[0] || null;
}

/** grün innerhalb ±grenze, gelb bis zur doppelten Grenze, sonst rot */
export const haltenStatus = (diff, grenze) => (diff === null ? 'leer' : Math.abs(diff) <= grenze ? 'gruen' : Math.abs(diff) <= 2 * grenze ? 'gelb' : 'rot');

/**
 * Stand eines Urlaubs an einem Tag (der Tag liegt im Urlaub oder danach).
 * { modus, tag, tage, studio, ziel, bonus, referenz, gewichtSchnitt, gewichtDiff, gewichtStatus,
 *   bauchVorher, bauchJetzt, bauchDiff, bauchStatus, schritte, kcal }
 */
export function urlaubStand(state, m, datum) {
  const bis = m.bis && m.bis < datum ? m.bis : datum;
  const z = (k) => zielWert(state.ziele, k, m.von);
  const referenz = urlaubReferenz(state, m);
  const g = gewichte(state, m.von, bis);
  const gewichtSchnitt = runde2(schnitt(g));
  const gewichtDiff = referenz !== null && gewichtSchnitt !== null ? runde2(gewichtSchnitt - referenz) : null;
  const bVor = bauch(state, plusTage(m.von, -1));
  const bJetzt = bauch(state, bis, m.von);
  const bauchDiff = bVor && bJetzt ? runde2(bJetzt.bauch_cm - bVor.bauch_cm) : null;
  const tageListe = alleTage(state).filter((t) => t.datum >= m.von && t.datum <= bis);
  return {
    modus: m,
    tag: Math.min(diffTage(m.von, datum) + 1, zeitraumTage(m) || Infinity),
    tage: zeitraumTage(m),
    studio: studioTage(state, m.von, bis).length,
    ziel: z('urlaub_trainings_ziel'),
    bonus: z('urlaub_trainings_bonus'),
    referenz, gewichtSchnitt, gewichtDiff, gewichtStatus: haltenStatus(gewichtDiff, z('urlaub_halten_kg')),
    gewichtTage: g.length,
    bauchVorher: bVor, bauchJetzt: bJetzt, bauchDiff, bauchStatus: haltenStatus(bauchDiff, z('urlaub_halten_cm')),
    schritte: schnitt(tageListe.map((t) => t.schritte).filter((v) => typeof v === 'number')),
    kcal: schnitt(tageListe.map((t) => t.kcal).filter((v) => typeof v === 'number')),
    schlaf: schnitt(tageListe.map((t) => t.schlaf_h).filter((v) => typeof v === 'number')),
  };
}

/** "Studio 2 von 3 (Bonus 4)" */
export const studioText = (s) => `Studio ${s.studio} von ${s.ziel}${s.bonus > s.ziel ? ` (Bonus ${s.bonus})` : ''}`;

/** Stand des Urlaubs, der an diesem Tag läuft, oder null. */
export function urlaubHeute(state, datum) {
  const m = modusAm(state.einstellungen, datum);
  return m && m.art === 'urlaub' ? urlaubStand(state, m, datum) : null;
}

/** Erster Tag nach einem Urlaub: Zusammenfassung für "Willkommen zurück", sonst null. */
export function rueckkehr(state, datum) {
  const m = modusListe(state.einstellungen).find((x) => x.art === 'urlaub' && x.bis && plusTage(x.bis, 1) === datum);
  if (!m) return null;
  const s = urlaubStand(state, m, m.bis);
  // "jetzt": letztes Gewicht bis heute (am Rückkehrtag oft noch Reisegewicht)
  const letzte = Object.values(state.tage).filter((t) => t.datum <= datum && t.datum >= m.von && typeof t.gewicht_kg === 'number').sort((a, b) => (a.datum < b.datum ? 1 : -1))[0];
  return { ...s, gewichtJetzt: letzte ? letzte.gewicht_kg : null };
}

/** Urlaubs-Einheiten, die es im Plan gibt (Reihenfolge aus einstellungen.urlaubEinheiten). */
export function urlaubEinheiten(einstellungen) {
  const liste = einstellungen.urlaubEinheiten || URLAUB_EINHEITEN_START;
  return liste.filter((n) => einstellungen.plan && einstellungen.plan.einheiten && einstellungen.plan.einheiten[n]);
}

/**
 * Vorschlag für heute: Die ersten beiden Urlaubs-Einheiten wechseln sich ab (A/B). Vorgeschlagen wird die,
 * die zuletzt NICHT gemacht wurde (noch nie gemacht zuerst). Weitere Einheiten (z. B. Band-Zirkel) sind Ausweichmöglichkeiten.
 */
export function urlaubVorschlag(state, datum) {
  const liste = urlaubEinheiten(state.einstellungen);
  const wechsel = liste.slice(0, 2);
  if (!wechsel.length) return null;
  const zuletzt = (n) => state.trainings.filter((t) => t.typ === 'kraft' && t.einheit === n && t.datum < datum).map((t) => t.datum).sort().at(-1) || '';
  return [...wechsel].sort((a, b) => (zuletzt(a) < zuletzt(b) ? -1 : zuletzt(a) > zuletzt(b) ? 1 : 0))[0];
}

/** Gestern Studio (und heute noch nicht)? → Hinweis "Gestern Studio – heute lieber Spaziergang." */
export function gesternStudio(state, datum) {
  const heute = studioTage(state, datum, datum).length > 0;
  return !heute && studioTage(state, plusTage(datum, -1), plusTage(datum, -1)).length > 0;
}

/**
 * Einordnung einer Woche (Montag mo) für den Check-in:
 *   urlaubTage: Urlaubstage in der Woche · nachUrlaub: Woche direkt nach einem Urlaub (ohne Urlaubstage)
 *   regeln: Entscheidungsregeln (z. B. Kalorien anpassen) auswerten? Nicht in Urlaubswochen und nicht direkt danach.
 */
export function wocheImUrlaub(einstellungen, mo) {
  const so = plusTage(mo, 6);
  const urlaube = modusListe(einstellungen).filter((m) => m.art === 'urlaub');
  const inWoche = urlaube.filter((m) => m.von <= so && (m.bis || '9999-12-31') >= mo);
  let urlaubTage = 0;
  for (let d = mo; d <= so; d = plusTage(d, 1)) if (inWoche.some((m) => m.von <= d && d <= (m.bis || '9999-12-31'))) urlaubTage++;
  const nachUrlaub = !urlaubTage && urlaube.some((m) => m.bis && m.bis >= plusTage(mo, -7) && m.bis < mo);
  return { urlaubTage, urlaub: inWoche[0] || null, nachUrlaub, regeln: !urlaubTage && !nachUrlaub };
}

/** Füllt referenz_kg für begonnene Urlaube (danach bleibt die Referenz fest). */
export function referenzenFestschreiben(state, heuteIso) {
  for (const m of state.einstellungen.modi || []) {
    if (m.art !== 'urlaub' || m.von > heuteIso || typeof m.referenz_kg === 'number') continue;
    const r = urlaubReferenz(state, m);
    if (r !== null) m.referenz_kg = r;
  }
}

/**
 * Startdaten: die Urlaubs-Einheiten als normale Plan-Einheiten (in die DATEN, einmalig über ergaenze()).
 * kg = Startgewicht der ersten Einheit (bei Kurzhanteln je Hand); das Ziel steht in der Notiz.
 */
export function urlaubVorlage() {
  const u = (name, saetze, wdh, kg, notiz, extra = {}) => ({ name, saetze, wdh, kg, notiz, ...extra });
  return {
    einheiten: {
      'Gym A': [
        u('Beinpresse', 3, '10-12', 80, 'Ziel 100–120 kg · Maschine: erster Satz = Testsatz', { pause_sek: 90 }),
        u('Kurzhantel-Bankdrücken', 3, '8-12', 16, 'je Hand · Ziel 2 × 20 kg', { pause_sek: 90 }),
        u('Latzug', 3, '10-12', 50, 'Ziel 60 kg · Brust raus, zur oberen Brust ziehen', { pause_sek: 90 }),
        u('Rumänisches Kreuzheben Kurzhanteln', 3, '10', 18, 'je Hand · Ziel 2 × 22–24 kg · Rücken gerade, nur steigern ohne Ziehen im unteren Rücken · bei Ziehen → Beinbeuger Maschine', { pause_sek: 90 }),
        u('Seitheben', 2, '12-15', 6, 'je Hand · Ziel 2 × 8 kg', { pause_sek: 60 }),
        u('Unterarmstütz', 2, '', null, 'Ziel 60 s', { sek: 40, pause_sek: 45 }),
      ],
      'Gym B': [
        u('Klimmzüge mit Band', 3, '6-10', 0, 'Ziel schwarz 3 × 10, dann nächstes Band', { pause_sek: 90, band: 'schwarz' }),
        u('Schrägbankdrücken Kurzhanteln', 3, '8-12', 14, 'je Hand · Ziel 2 × 18 kg', { pause_sek: 90 }),
        u('Bulgarian Split Squat', 3, '8-12', 12, 'je Hand, je Bein · Ziel 2 × 14–16 kg', { pause_sek: 90 }),
        u('Kabelrudern sitzend', 3, '10-12', 50, 'Ziel 60–65 kg · Maschine: erster Satz = Testsatz', { pause_sek: 90 }),
        u('Beinbeuger Maschine', 2, '12', 30, 'Ziel 40 kg', { pause_sek: 60 }),
        u('Dips', 2, 'max', 0, 'ohne Band · Ziel 3 × 12 · sauber, Schultern unten', { pause_sek: 90 }),
        u('Hängendes Knieheben', 2, '10-15', 0, 'Ziel 2 × 15 · ohne Schwung', { pause_sek: 60 }),
      ],
      'Band-Zirkel': [
        u('Kniebeuge mit Band', 3, '15', null, 'Band unter den Füßen, Griffe auf Schulterhöhe', { pause_sek: 20 }),
        u('Rudern mit Band (Türanker)', 3, '12-15', null, 'Schulterblätter zusammen, 1 Sek. halten', { pause_sek: 20 }),
        u('Liegestütze', 3, '12-15', null, 'schwerer: Füße erhöht', { pause_sek: 20 }),
        u('Schulterdrücken mit Band', 3, '12', null, 'Band unter den Füßen, Bauch fest', { pause_sek: 20 }),
        u('Rumänisches Kreuzheben mit Band', 3, '15', null, 'Rücken gerade, Hüfte nach hinten', { pause_sek: 20 }),
        u('Pallof Press (Türanker)', 3, '10 je Seite', null, 'Rumpf dreht nicht mit · danach 60 Sek. Pause bis zur nächsten Runde', { pause_sek: 60 }),
      ],
    },
    hinweise: {
      'Gym A': 'Aufwärmen: 5 Min. Laufband oder Rad.',
      'Band-Zirkel': 'Ersatz, wenn kein Studio möglich: 3 Runden (je Übung ein Satz, dann die nächste), ca. 20 Min. · 20 Sek. Pause zwischen den Übungen, 60 Sek. nach jeder Runde.',
    },
  };
}
