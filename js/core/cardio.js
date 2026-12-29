// Cardio-Einträge: Strecke (gemessen oder geschätzt), Quelle, Puls, aktive Kalorien. Reine Logik (in Node testbar).
// Geschätzte Strecken (km_geschaetzt: true) zählen nicht zu Bestwerten und km-Summen, sondern werden getrennt geführt.

import { fmt, runde, zeitText } from './zahl.js';

export const CARDIO_QUELLEN = ['Laufband', 'Uhr', 'Schritte', 'manuell'];

/** Ist die Art Fußball (z. B. "Hallenfußball")? */
export const istFussball = (art) => /fu(ß|ss)ball/i.test(art || '');

/** Laufeinheiten: „Laufband“ und „Laufen“ (draußen). Sie haben Zeit in Sekunden, Tempo und Schmerz-Check (seit 1.56). */
export const istLauf = (art) => /laufband|^laufen\b|jogg/i.test(art || '');

export const SCHMERZ = { nein: 'Nein', leicht: 'Leicht', ja: 'Ja (Abbruch)' };
export const SCHMERZ_FRAGE = 'Schmerzen in Knie, Schienbein oder Achillessehne?';
/** Werte von der Uhr, bei Kraft und Cardio gleich */
export const UHR_FELDER = ['puls_schnitt', 'puls_max', 'kcal_aktiv'];

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

/** "4,2 km" bzw. "ca. 4,2 km" bei geschätzter Strecke; ohne Strecke ''. */
export function kmText(t) {
  if (!zahl(t.km) || t.km <= 0) return '';
  return `${t.km_geschaetzt ? 'ca. ' : ''}${fmt(t.km, 2)} km`;
}

/** "Puls Ø 142 · max 175" (nur vorhandene Teile), sonst ''. */
export function pulsText(t) {
  const teile = [zahl(t.puls_schnitt) ? `Ø ${fmt(t.puls_schnitt)}` : null, zahl(t.puls_max) ? `max ${fmt(t.puls_max)}` : null].filter(Boolean);
  return teile.length ? `Puls ${teile.join(' · ')}` : '';
}

/** Werte der Uhr: "Puls Ø 144 · max 171 · 320 kcal" (nur vorhandene Teile), sonst ''. Für Kraft und Cardio. */
export const uhrText = (t) => [pulsText(t), zahl(t.kcal_aktiv) ? `${fmt(t.kcal_aktiv)} kcal` : ''].filter(Boolean).join(' · ');

/** Grund, warum die Pulswerte nicht zusammenpassen, sonst ''. */
export const pulsFehler = (t) => (zahl(t.puls_schnitt) && zahl(t.puls_max) && t.puls_max < t.puls_schnitt ? 'Der max. Puls ist kleiner als der Ø-Puls. Bitte prüfen.' : '');

/** "28:30 Min.", "1:02:05 Std." (Zeit in Sekunden) oder "30 Min."; ohne Dauer ''. */
export function dauerText(t) {
  if (zahl(t.zeit_sek)) return `${zeitText(t.zeit_sek)} ${t.zeit_sek >= 3600 ? 'Std.' : 'Min.'}`;
  return t.dauer_min ? `${fmt(t.dauer_min, 1)} Min.` : '';
}

const sekunden = (t) => (zahl(t.zeit_sek) ? t.zeit_sek : zahl(t.dauer_min) ? t.dauer_min * 60 : 0);
/** Dauer in Minuten, passend zur Zeit in Sekunden */
export const minutenAus = (sek) => runde(sek / 60, 2);

/** Tempo einer Laufeinheit in min/km (Dezimalzahl): aus Strecke und Zeit, ohne Strecke der eingetragene Wert; sonst null. */
export function tempoVon(t) {
  if (!istLauf(t.art)) return null;
  if (zahl(t.km) && t.km > 0 && sekunden(t) > 0) return sekunden(t) / 60 / t.km;
  return zahl(t.tempo_min_km) && t.tempo_min_km > 0 ? t.tempo_min_km : null;
}

/** "7:12 min/km · 8,3 km/h"; bei geschätzter Strecke mit "ca.". kurz: nur min/km */
export function tempoText(t, kurz = false) {
  const tempo = typeof t === 'number' ? t : tempoVon(t);
  if (tempo === null) return '';
  return `${t.km_geschaetzt && t.km > 0 ? 'ca. ' : ''}${zeitText(tempo * 60)} min/km${kurz ? '' : ` · ${fmt(60 / tempo, 1)} km/h`}`;
}

/** Hält dauer_min und zeit_sek zusammen (nach einem Import). geaendert: Felder, die gerade gesetzt wurden */
export function zeitAngleichen(t, geaendert) {
  if (geaendert.zeit_sek !== undefined) t.dauer_min = minutenAus(t.zeit_sek);
  else if (geaendert.dauer_min !== undefined && zahl(t.zeit_sek) && Math.abs(t.zeit_sek / 60 - t.dauer_min) > 0.5) delete t.zeit_sek;
}

const nachDatum = (a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);

/** Alle Laufeinheiten (Laufen und Laufband) nach Datum mit Tempo und Ø-Puls. */
export const laufVerlauf = (state) => state.trainings.filter((t) => t.typ === 'cardio' && istLauf(t.art)).sort(nachDatum)
  .map((t) => ({ t, tempo: tempoVon(t), puls: zahl(t.puls_schnitt) ? t.puls_schnitt : null }));

/** Letzter Tag des Plans vor der jüngsten Änderung an einem Lauftag ('' = nie geändert). Danach zählt der Schmerz-Check neu. */
function laufplanBis(plan) {
  const jetzt = plan.wochenplan || {};
  const anders = (alt) => Object.entries(alt.wochenplan || {}).some(([wt, p]) => p && jetzt[wt] && p.typ === 'laufband' && jetzt[wt].typ === 'laufband' && p.text !== jetzt[wt].text);
  return (plan.wochenplanAlt || []).filter(anders).reduce((a, x) => (x.bis > a ? x.bis : a), '');
}

/**
 * Letzte Laufeinheiten in Folge mit Schmerz-Check „Nein“ (vor dem Datum). Einheiten ohne Antwort (z. B. 10 Min. Laufband
 * zum Aufwärmen) zählen nicht mit und unterbrechen nicht; „Leicht“ und „Ja“ setzen auf 0. Nach einer Steigerung im Plan
 * (Import mit gueltig_ab) beginnt die Zählung neu, sonst bliebe der Hinweis für immer stehen.
 */
export function schmerzfreiInFolge(state, vorDatum) {
  const seit = laufplanBis(state.einstellungen.plan || {});
  const l = laufVerlauf(state).map((x) => x.t).filter((t) => t.datum < vorDatum && t.datum > seit && t.schmerz);
  const i = l.findLastIndex((t) => t.schmerz !== 'nein');
  return l.length - 1 - i;
}
/** Hinweis am Lauftag, der Plan bleibt unverändert. */
export const STEIGERUNG_LAUF = 'Steigerung möglich – mit Claude abstimmen';
export const steigerungMoeglich = (state, datum) => schmerzfreiInFolge(state, datum) >= 2;

/** Einmalig (1.56): Vor dem Schmerz-Check stand „schmerzfrei“ nur in der Notiz. */
export function schmerzAusNotiz(state) {
  if (state.einstellungen.schmerzUebernommen) return;
  for (const t of state.trainings) {
    if (t.typ === 'cardio' && istLauf(t.art) && !t.schmerz && /\bschmerzfrei\b/i.test(t.notiz || '') && !/(nicht|kaum|fast) (ganz )?schmerzfrei\b/i.test(t.notiz)) t.schmerz = 'nein';
  }
  state.einstellungen.schmerzUebernommen = true;
}

/**
 * Überblick über alle Einträge einer Art (genau gleicher Name, Groß/klein egal):
 * { anzahl, minuten, km (nur gemessene), kmGeschaetzt, anzahlGeschaetzt, laengste (gemessener Eintrag mit der längsten Strecke | null),
 *   pulsSchnitt (Ø der Puls-Ø-Werte | null), kcalAktiv (Summe | null),
 *   tempoSchnitt, bestesTempo ({ tempo, datum }) – nur Laufeinheiten mit gemessener Strecke und Zeit, sonst null }
 */
export function cardioStatistik(state, art) {
  const key = String(art || '').toLowerCase();
  const liste = state.trainings.filter((t) => t.typ === 'cardio' && String(t.art || '').toLowerCase() === key);
  const mitKm = liste.filter((t) => zahl(t.km) && t.km > 0);
  const gemessen = mitKm.filter((t) => !t.km_geschaetzt);
  const geschaetzt = mitKm.filter((t) => t.km_geschaetzt);
  const summe = (l, f) => l.reduce((a, t) => a + (zahl(t[f]) ? t[f] : 0), 0);
  const mitTempo = gemessen.filter((t) => istLauf(t.art) && sekunden(t) > 0);
  const puls = liste.filter((t) => zahl(t.puls_schnitt));
  const kcal = liste.filter((t) => zahl(t.kcal_aktiv));
  return {
    anzahl: liste.length,
    minuten: summe(liste, 'dauer_min'),
    km: Math.round(summe(gemessen, 'km') * 100) / 100,
    kmGeschaetzt: Math.round(summe(geschaetzt, 'km') * 100) / 100,
    anzahlGeschaetzt: geschaetzt.length,
    laengste: gemessen.reduce((a, t) => (!a || t.km > a.km ? t : a), null),
    pulsSchnitt: puls.length ? Math.round(summe(puls, 'puls_schnitt') / puls.length) : null,
    kcalAktiv: kcal.length ? summe(kcal, 'kcal_aktiv') : null,
    tempoSchnitt: mitTempo.length ? mitTempo.reduce((a, t) => a + sekunden(t), 0) / 60 / summe(mitTempo, 'km') : null,
    bestesTempo: mitTempo.map((t) => ({ tempo: tempoVon(t), datum: t.datum })).reduce((a, x) => (!a || x.tempo < a.tempo ? x : a), null),
  };
}

/** Puls-Verlauf (z. B. für Fußball): [{ datum, schnitt, max }] nach Datum, nur Einträge mit Puls. */
export function pulsVerlauf(state, passt = istFussball) {
  return state.trainings
    .filter((t) => t.typ === 'cardio' && passt(t.art) && (zahl(t.puls_schnitt) || zahl(t.puls_max)))
    .sort(nachDatum)
    .map((t) => ({ datum: t.datum, schnitt: zahl(t.puls_schnitt) ? t.puls_schnitt : null, max: zahl(t.puls_max) ? t.puls_max : null }));
}
