// Kurzer Tagesstand als Text für den Claude-Chat (Knopf „An Claude schicken“ auf „Heute“). Reine Logik, in Node testbar.
// Der Wochentext kommt aus checkinText() in js/core/checkin.js.

import { de, tagLang } from './datum.js';
import { fmt } from './zahl.js';
import { tagBewertung, naehrwerte } from './bewertung.js';
import { MAHLZEITEN, eintraegeAm, mengeText } from './essen.js';
import { modusAm, modusTitel } from './modus.js';
import { nacht, dauerText } from './schlaf.js';
import { satzText } from './kraft.js';
import { checkZeile } from './check.js';
import { volumenText } from './volumen.js';
import { kmText, dauerText as cardioDauer, tempoText, uhrText, SCHMERZ } from './cardio.js';

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);
const reihe = (...teile) => teile.filter(Boolean).join(' · ');

function modusZeile(state, datum) {
  const m = modusAm(state.einstellungen, datum);
  return `Modus: ${modusTitel(m)}${m && m.bis ? ` (bis ${de(m.bis)})` : ''}${m && m.art !== 'normal' ? ', Ziel: Gewicht und Bauchumfang halten' : ''}`;
}

function schlafZeile(state, datum) {
  const n = nacht(state, datum);
  if (!n) return 'Schlaf: –';
  return `Schlaf: ${reihe(n.stunden === null ? null : dauerText(n.stunden), n.einschlafen || n.aufwachen ? `${n.einschlafen || '?'}–${n.aufwachen || '?'}` : null, n.qualitaet === null ? null : `Qualität ${fmt(n.qualitaet, 1)} von 5`) || '–'}`;
}

function naehrZeilen(b) {
  const k = b.ziele.kcal;
  return naehrwerte(b).map((n) => {
    const ziel = n.feld === 'kcal' ? `Ziel ${fmt(k.ziel)}, grün ${fmt(k.min)}–${fmt(k.max)}`
      : n.feld === 'eiweiss_g' ? `Ziel ${fmt(b.ziele.eiweiss.ziel)}, ${n.ziel}` : n.ziel || 'kein Ziel';
    return `- ${n.name}: ${n.wert === null ? '–' : `${n.mindestens ? 'mind. ' : ''}${fmt(n.wert, n.stellen)} ${n.einheit}`} (${ziel})`;
  });
}

/**
 * „Verbleibend: 875 kcal bis Ziel (max. 1.125 bis grün), 66 g Eiweiß“. Gerechnet mit den gerundeten Werten, wie sie darüber stehen.
 * Noch nichts eingetragen: volles Ziel (wie auf „Heute“). Fehlt nur einer der beiden Werte, entfällt sein Teil.
 */
export function restZeile(b) {
  const { kcal, eiweiss_g: eiweiss, mindestens = [] } = b.tag;
  const z = b.ziele;
  const leer = !zahl(kcal) && !zahl(eiweiss);
  const rest = (ziel, wert) => Math.round(ziel) - Math.round(wert || 0);
  const teile = [];
  if (leer || zahl(kcal)) {
    const ziel = rest(z.kcal.ziel, kcal), gruen = rest(z.kcal.max, kcal);
    teile.push(ziel >= 0 ? `${fmt(ziel)} kcal bis Ziel (max. ${fmt(gruen)} bis grün)`
      : gruen >= 0 ? `0 kcal bis Ziel (${fmt(-ziel)} drüber, max. ${fmt(gruen)} bis grün)`
        : `0 kcal (${fmt(-gruen)} über der Obergrenze grün)`);
  }
  if (leer || zahl(eiweiss)) {
    const g = rest(z.eiweiss.ziel, eiweiss);
    teile.push(g > 0 ? `${fmt(g)} g Eiweiß` : 'Eiweißziel erreicht');
  }
  const ungenau = (zahl(kcal) && mindestens.includes('kcal')) || (zahl(eiweiss) && mindestens.includes('eiweiss_g'));
  return `Verbleibend: ${teile.join(', ')}${ungenau ? ' – höchstens, bei einem Lebensmittel fehlen Werte' : ''}`;
}

function mahlzeitZeilen(state, datum) {
  return MAHLZEITEN.flatMap((m) => {
    const liste = eintraegeAm(state, datum, m);
    return liste.length ? [`${m}:`, ...liste.map((e) => `- ${e.name}${e.marke ? ` (${e.marke})` : ''}, ${mengeText(e, fmt)}${zahl(e.werte.kcal) ? `, ${fmt(e.werte.kcal)} kcal` : ''}`)] : [];
  });
}

function einheitZeilen(state, t) {
  if (t.typ !== 'kraft') {
    // je Wert eine Zeile; was fehlt, entfällt
    return [
      `${t.art}${t.notiz ? ` – ${t.notiz}` : ''}`,
      ...(t.dauer_min ? [`- Dauer: ${cardioDauer(t)}`] : []),
      ...(zahl(t.puls_schnitt) ? [`- Ø-Puls: ${fmt(t.puls_schnitt)}`] : []),
      ...(zahl(t.puls_max) ? [`- Max. Puls: ${fmt(t.puls_max)}`] : []),
      ...(kmText(t) ? [`- Strecke: ${kmText(t)}`] : []),
      ...(tempoText(t) ? [`- Tempo: ${tempoText(t)}`] : []),
      ...(t.schmerz ? [`- Schmerzen (Knie, Schienbein, Achillessehne): ${SCHMERZ[t.schmerz]}`] : []),
      ...(zahl(t.kcal_aktiv) ? [`- Aktive Kalorien: ${fmt(t.kcal_aktiv)} kcal`] : []),
    ];
  }
  const check = checkZeile(t);
  return [
    `${t.einheit}${t.ersetzt ? ' (durch Bewegung ersetzt)' : t.verkuerzt ? ' (verkürzt)' : ''}${t.dauer_min ? ` · ${fmt(t.dauer_min)} Min.` : ''}${t.notiz ? ` – ${t.notiz}` : ''}`,
    ...(uhrText(t) ? [uhrText(t)] : []),
    ...(volumenText(state, t) ? [volumenText(state, t)] : []),
    ...(check ? [check] : []),
    ...(t.uebungen || []).filter((u) => (u.saetze || []).length || u.notiz).map((u) => `- ${u.name}: ${satzText(u.saetze) || 'keine Sätze'}${u.notiz ? ` (${u.notiz})` : ''}`),
  ];
}

function trainingZeilen(state, b) {
  if (b.einheiten.length) return b.einheiten.flatMap((t) => einheitZeilen(state, t));
  return [b.plan ? `Noch nichts eingetragen, geplant: ${b.plan.text || b.plan.einheit || b.plan.typ}` : 'Nichts eingetragen, heute ist nichts geplant'];
}

/** Tagesstand als Text. uhrzeit "HH:MM" steht im Kopf, damit klar ist, dass der Tag noch läuft; testdaten = erfundene Werte. */
export function tagesText(state, datum, { uhrzeit = '', testdaten = false } = {}) {
  const b = tagBewertung(state, datum, datum);
  const t = b.tag;
  const bauch = (state.messungen || []).find((m) => m.datum === datum && zahl(m.bauch_cm) && !m.ungueltig);
  const eintraege = eintraegeAm(state, datum).length > 0;
  const quelle = t.ernaehrung_quelle === 'app' ? ' (aus der App)' : t.ernaehrung_quelle === 'import' ? ' (aus dem Import)' : '';
  return [
    `TAGESSTAND ${tagLang(datum)} ${datum.slice(0, 4)}${uhrzeit ? `, Stand ${uhrzeit} Uhr (Tag läuft noch)` : ''}`,
    ...(testdaten ? ['ACHTUNG: erfundene Testdaten, nicht auswerten.'] : []),
    modusZeile(state, datum),
    `Gewicht: ${zahl(t.gewicht_kg) ? `${fmt(t.gewicht_kg, 1, true)} kg` : '–'}`,
    ...(bauch ? [`Bauchumfang: ${fmt(bauch.bauch_cm, 1)} cm`] : []),
    schlafZeile(state, datum),
    `Schritte: ${zahl(t.schritte) ? fmt(t.schritte) : '–'} (Ziel ${fmt(b.ziele.schritte.ziel)})${b.schritteErsetzt ? ', Fußball ersetzt Schritte' : ''}`,
    '',
    `NÄHRWERTE${quelle}${t.ungenau ? ', ungenau' : ''}`,
    ...naehrZeilen(b),
    restZeile(b),
    '',
    `MAHLZEITEN${eintraege && t.ernaehrung_quelle === 'import' ? ' (in der App eingetragen, zählen heute nicht mit)' : ''}`,
    ...(eintraege ? mahlzeitZeilen(state, datum) : ['Keine Einträge in der App']),
    '',
    'TRAINING',
    ...trainingZeilen(state, b),
    ...(t.notiz ? ['', `Notiz: ${t.notiz}`] : []),
  ].join('\n');
}
