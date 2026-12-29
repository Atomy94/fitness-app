// Ziele und Grenzwerte.
// Jedes Ziel ist eine Zeile { id, schluessel, gueltig_ab, wert } in den DATEN (state.ziele).
// Hier steht nur, welche Schlüssel es gibt, wie sie heißen und mit welchem Startwert
// eine neue Installation beginnt. Bewertet wird immer mit dem Wert, der am jeweiligen Tag galt.

import { wochentag } from './datum.js';
import { modusAm } from './modus.js';

// schluessel: [Gruppe, Bezeichnung, Einheit, Startwert]
const LISTE = {
  kcal_mo_sa_ziel: ['Kalorien Mo–Sa', 'Tagesziel (Ring)', 'kcal', 2200],
  kcal_mo_sa_min: ['Kalorien Mo–Sa', 'Grün ab', 'kcal', 2100],
  kcal_mo_sa_max: ['Kalorien Mo–Sa', 'Grün bis', 'kcal', 2450],
  kcal_mo_sa_gelb_min: ['Kalorien Mo–Sa', 'Gelb ab (darunter rot)', 'kcal', 1950],
  kcal_mo_sa_gelb_max: ['Kalorien Mo–Sa', 'Gelb bis (darüber rot)', 'kcal', 2650],

  kcal_so_ziel: ['Kalorien Fußballtag', 'Tagesziel (Ring)', 'kcal', 2500],
  kcal_so_min: ['Kalorien Fußballtag', 'Grün ab', 'kcal', 2400],
  kcal_so_max: ['Kalorien Fußballtag', 'Grün bis', 'kcal', 2750],
  kcal_so_gelb_min: ['Kalorien Fußballtag', 'Gelb ab (darunter rot)', 'kcal', 2250],
  kcal_so_gelb_max: ['Kalorien Fußballtag', 'Gelb bis (darüber rot)', 'kcal', 2950],

  kcal_minimal_min: ['Kalorien Minimalversion', 'Grün ab', 'kcal', 2100],
  kcal_minimal_max: ['Kalorien Minimalversion', 'Grün bis', 'kcal', 2500],
  kcal_minimal_gelb_min: ['Kalorien Minimalversion', 'Gelb ab (darunter rot)', 'kcal', 1950],
  kcal_minimal_gelb_max: ['Kalorien Minimalversion', 'Gelb bis (darüber rot)', 'kcal', 2650],

  kcal_woche_min: ['Kalorien-Wochenschnitt', 'Grün ab', 'kcal', 2150],
  kcal_woche_max: ['Kalorien-Wochenschnitt', 'Grün bis', 'kcal', 2450],
  kcal_woche_gelb_min: ['Kalorien-Wochenschnitt', 'Gelb ab (darunter rot)', 'kcal', 2000],
  kcal_woche_gelb_max: ['Kalorien-Wochenschnitt', 'Gelb bis (darüber rot)', 'kcal', 2600],

  eiweiss_ziel: ['Eiweiß', 'Tagesziel (Ring)', 'g', 160],
  eiweiss_min: ['Eiweiß', 'Grün ab', 'g', 150],
  eiweiss_gelb_min: ['Eiweiß', 'Gelb ab (darunter rot)', 'g', 135],
  eiweiss_max: ['Eiweiß', 'Obergrenze (darüber gelb, ohne Einfluss auf die Wertung)', 'g', 180],

  schritte_ziel: ['Schritte', 'Tagesziel (Phase)', 'Schritte', 8000],
  schritte_minimal: ['Schritte', 'Tagesziel in der Minimalversion', 'Schritte', 6000],
  schritte_gelb_pct: ['Schritte', 'Gelb ab … % des Ziels', '%', 90],
  schritte_pflicht_grenze: ['Schritte', 'Laufband-Pflicht, wenn um 15 Uhr unter', 'Schritte', 2000],
  fussball_ersetzt_schritte_min: ['Schritte', 'Fußball ersetzt das Schrittziel ab', 'Min.', 45],

  laufband_min: ['Training', 'Laufband grün ab', 'Min.', 25],
  laufband_gelb_min: ['Training', 'Laufband gelb ab', 'Min.', 15],
  spaziergang_min: ['Training', 'Spaziergang als Fußball-Ersatz ab', 'Min.', 45],

  ballaststoffe_min: ['Weitere Werte', 'Ballaststoffe grün ab', 'g', 30],
  ballaststoffe_gelb_min: ['Weitere Werte', 'Ballaststoffe gelb ab', 'g', 25],
  ges_fett_max: ['Weitere Werte', 'Gesättigte Fette grün bis', 'g', 25],
  ges_fett_gelb_max: ['Weitere Werte', 'Gesättigte Fette gelb bis', 'g', 30],
  fett_min: ['Weitere Werte', 'Fett grün ab (darunter gelb)', 'g', 55],
  fett_max: ['Weitere Werte', 'Fett grün bis (darüber gelb; Grenze der Abend-Vorschläge)', 'g', 75],
  salz_max: ['Weitere Werte', 'Salz grün bis', 'g', 6],
  salz_gelb_max: ['Weitere Werte', 'Salz gelb bis (darüber rot)', 'g', 7],

  // Tageswertung in Prozent: Gewichte der Teile (zusammen 100), siehe js/core/wertung.js
  wertung_kcal_pct: ['Tageswertung', 'Gewicht Kalorien', '%', 30],
  wertung_eiweiss_pct: ['Tageswertung', 'Gewicht Eiweiß', '%', 20],
  wertung_training_pct: ['Tageswertung', 'Gewicht Training', '%', 25],
  wertung_schritte_pct: ['Tageswertung', 'Gewicht Schritte', '%', 25],
  wertung_kcal_null_abstand: ['Tageswertung', 'Kalorien: 0 % bei … kcal Abstand zum Korridor', 'kcal', 500],
  wertung_guter_tag: ['Tageswertung', 'Guter Tag ab', '%', 80],

  // Schlaf (nur Anzeige, keine Wertung): Bezugslinie im Diagramm und Vorbelegung im Check vor dem Training
  schlaf_bedarf_h: ['Schlaf', 'Schlafbedarf pro Nacht', 'Std.', 7.5],

  // Check vor dem Training: Summe der drei Antworten (3–15), siehe js/core/check.js
  check_normal_ab: ['Check vor dem Training', 'Plan normal ab Summe', '', 11],
  check_leicht_ab: ['Check vor dem Training', 'Einfache Version ab Summe', '', 7],
  check_reduziert_ab: ['Check vor dem Training', 'Reduzierte Einheit ab Summe (darunter Spaziergang)', '', 4],

  // Urlaubsmodus (siehe js/core/urlaub.js): gilt an allen Urlaubstagen, auch sonntags
  urlaub_kcal_min: ['Urlaubsmodus', 'Kalorien grün ab', 'kcal', 2200],
  urlaub_kcal_max: ['Urlaubsmodus', 'Kalorien grün bis', 'kcal', 2600],
  urlaub_kcal_gelb_min: ['Urlaubsmodus', 'Kalorien gelb ab (darunter rot)', 'kcal', 2000],
  urlaub_kcal_gelb_max: ['Urlaubsmodus', 'Kalorien gelb bis (darüber rot)', 'kcal', 2900],
  urlaub_eiweiss_min: ['Urlaubsmodus', 'Eiweiß grün ab', 'g', 130],
  urlaub_eiweiss_gelb_min: ['Urlaubsmodus', 'Eiweiß gelb ab (darunter rot)', 'g', 110],
  urlaub_schritte_ziel: ['Urlaubsmodus', 'Schritte Tagesziel', 'Schritte', 7000],
  urlaub_trainings_ziel: ['Urlaubsmodus', 'Studio-Einheiten im ganzen Urlaub (Ziel)', 'Einheiten', 3],
  urlaub_trainings_bonus: ['Urlaubsmodus', 'Studio-Einheiten (Bonus)', 'Einheiten', 4],
  urlaub_halten_kg: ['Urlaubsmodus', 'Gewicht halten: erlaubte Abweichung', 'kg', 1],
  urlaub_halten_cm: ['Urlaubsmodus', 'Bauchumfang halten: erlaubte Abweichung', 'cm', 1],

  bauch_start: ['Bauchumfang', 'Startwert', 'cm', 102],
  bauch_ziel: ['Bauchumfang', 'Zielwert', 'cm', 92],

  // Tempo und Prognose (js/core/tempo.js): Abnahme pro Woche als positive Zahl
  gewicht_ziel: ['Gewicht und Tempo', 'Zielgewicht (für die Prognose)', 'kg', 89],
  tempo_gruen_min: ['Gewicht und Tempo', 'Abnahme pro Woche grün ab', 'kg', 0.3],
  tempo_gruen_max: ['Gewicht und Tempo', 'Abnahme pro Woche grün bis (schneller: gelb)', 'kg', 0.8],
};

export const ZIEL_INFO = Object.fromEntries(
  Object.entries(LISTE).map(([k, [gruppe, name, einheit, standard]]) => [k, { gruppe, name, einheit, standard }]),
);

/** Startwerte als Datenzeilen. schritte: [[gueltig_ab, wert], …] für die Phasen. */
export function standardZiele(start, schritte) {
  const ziele = [];
  for (const [schluessel, info] of Object.entries(ZIEL_INFO)) {
    if (schluessel === 'schritte_ziel' && schritte) continue;
    ziele.push({ id: `${schluessel}|${start}`, schluessel, gueltig_ab: start, wert: info.standard });
  }
  for (const [ab, wert] of schritte || []) {
    ziele.push({ id: `schritte_ziel|${ab}`, schluessel: 'schritte_ziel', gueltig_ab: ab, wert });
  }
  return ziele;
}

/** Wert eines Ziels, wie er am Datum galt (letzter Eintrag mit gueltig_ab <= datum). */
export function zielWert(ziele, schluessel, datum) {
  let treffer = null;
  let fruehester = null;
  for (const z of ziele) {
    if (z.schluessel !== schluessel) continue;
    if (!fruehester || z.gueltig_ab < fruehester.gueltig_ab) fruehester = z;
    if (z.gueltig_ab <= datum && (!treffer || z.gueltig_ab > treffer.gueltig_ab)) treffer = z;
  }
  if (treffer) return treffer.wert;
  if (fruehester) return fruehester.wert; // Tage vor dem ersten Eintrag
  return ZIEL_INFO[schluessel] ? ZIEL_INFO[schluessel].standard : null;
}

/** Alle Einträge eines Ziels, ältester zuerst. */
export function zielVerlauf(ziele, schluessel) {
  return ziele.filter((z) => z.schluessel === schluessel).sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1));
}

/** Setzt ein Ziel ab einem Datum (ersetzt einen Eintrag mit demselben Datum). */
export function setzeZiel(ziele, schluessel, gueltig_ab, wert) {
  const id = `${schluessel}|${gueltig_ab}`;
  const vorhanden = ziele.find((z) => z.schluessel === schluessel && z.gueltig_ab === gueltig_ab);
  if (vorhanden) vorhanden.wert = wert;
  else ziele.push({ id, schluessel, gueltig_ab, wert });
}

/** Ist die Minimalversion an diesem Tag aktiv? (Modus "minimal", siehe js/core/modus.js) */
export function minimalAktiv(einstellungen, datum) {
  const m = modusAm(einstellungen, datum);
  return !!m && m.art === 'minimal';
}

/** Ist der Urlaubsmodus an diesem Tag aktiv? */
export function urlaubAktiv(einstellungen, datum) {
  const m = modusAm(einstellungen, datum);
  return !!m && m.art === 'urlaub';
}

/** Planeintrag des Wochentags (oder null). */
export function planTag(einstellungen, datum) {
  // Im Urlaub gilt der Wochenplan nicht (Training an frei wählbaren Tagen, siehe js/core/urlaub.js).
  if (urlaubAktiv(einstellungen, datum)) return null;
  const plan = einstellungen.plan || {};
  // Frühere Wochenpläne gelten für Tage bis zu ihrem "bis"-Datum weiter.
  const frueher = (plan.wochenplanAlt || []).filter((a) => datum <= a.bis).sort((a, b) => (a.bis < b.bis ? -1 : 1))[0];
  const wp = (frueher ? frueher.wochenplan : plan.wochenplan) || {};
  const e = wp[wochentag(datum)];
  return e && e.typ && e.typ !== 'frei' ? e : null;
}

/**
 * Einheiten, die an einem Plantag zur Auswahl stehen: [{ text, einheit }].
 * Normal genau eine; mit "wahl" (z. B. Samstag: alleine oder im Studio) mehrere.
 */
export function planAuswahl(planEintrag) {
  if (!planEintrag || (planEintrag.typ !== 'kraft' && planEintrag.typ !== 'bonus')) return [];
  const wahl = (planEintrag.wahl || []).filter((w) => w && w.einheit);
  if (wahl.length >= 2) return wahl.map((w) => ({ text: w.text || w.einheit, einheit: w.einheit }));
  return planEintrag.einheit ? [{ text: planEintrag.einheit, einheit: planEintrag.einheit }] : [];
}

/** Kürzt an einer Wortgrenze auf höchstens max Zeichen (dann mit „…“). */
function kuerze(text, max) {
  if (text.length <= max) return text;
  const teil = text.slice(0, max); // Platz für „…“ ist eingerechnet
  const wort = teil.lastIndexOf(' ');
  return `${teil.slice(0, wort > 0 ? wort : max - 1).replace(/[\s,;.(–+-]+$/, '')}…`;
}

/**
 * Kurzname eines Plantags für die Karte auf „Heute“. Reihenfolge: Feld "kurz" → Text vor dem ersten Doppelpunkt
 * → Name der Einheit (nicht bei mehreren zur Auswahl) → erste Wörter des Texts.
 * Ein Doppelpunkt direkt vor einer Ziffer (Uhrzeit „18:30“) trennt nicht.
 */
export function planKurzname(p) {
  const sauber = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const kurz = sauber(p.kurz);
  if (kurz) return kuerze(kurz, 40);
  const text = sauber(p.text);
  const vor = text.search(/:(?!\d)/);
  if (vor > 0) return kuerze(text.slice(0, vor).trim(), 40);
  if (p.einheit && planAuswahl(p).length < 2) return kuerze(p.einheit, 25);
  return kuerze(text, 25) || { laufband: 'Laufband', fussball: 'Fußball' }[p.typ] || 'Training';
}

/**
 * Alle Grenzwerte, die an einem Tag gelten.
 * fussball: Hat an diesem Tag Fußball stattgefunden (bzw. ist er geplant)?
 */
export function tagesZiele(state, datum, fussball) {
  const z = (k) => zielWert(state.ziele, k, datum);
  const minimal = minimalAktiv(state.einstellungen, datum);
  const urlaub = urlaubAktiv(state.einstellungen, datum);
  const plan = planTag(state.einstellungen, datum);
  const fussballtag = !!plan && plan.typ === 'fussball' && !!fussball;

  let kcal;
  if (urlaub) {
    // Ring-Ziel: wie sonst 100 kcal über dem Beginn des grünen Bereichs
    kcal = { art: 'urlaub', ziel: Math.min(z('urlaub_kcal_min') + 100, z('urlaub_kcal_max')), min: z('urlaub_kcal_min'), max: z('urlaub_kcal_max'), gelbMin: z('urlaub_kcal_gelb_min'), gelbMax: z('urlaub_kcal_gelb_max') };
  } else if (fussballtag) {
    kcal = { art: 'fussball', ziel: z('kcal_so_ziel'), min: z('kcal_so_min'), max: z('kcal_so_max'), gelbMin: z('kcal_so_gelb_min'), gelbMax: z('kcal_so_gelb_max') };
  } else if (minimal) {
    kcal = { art: 'minimal', ziel: z('kcal_mo_sa_ziel'), min: z('kcal_minimal_min'), max: z('kcal_minimal_max'), gelbMin: z('kcal_minimal_gelb_min'), gelbMax: z('kcal_minimal_gelb_max') };
  } else {
    kcal = { art: 'normal', ziel: z('kcal_mo_sa_ziel'), min: z('kcal_mo_sa_min'), max: z('kcal_mo_sa_max'), gelbMin: z('kcal_mo_sa_gelb_min'), gelbMax: z('kcal_mo_sa_gelb_max') };
  }

  return {
    minimal,
    urlaub,
    kcal,
    eiweiss: urlaub
      ? { ziel: z('eiweiss_ziel'), min: z('urlaub_eiweiss_min'), gelbMin: z('urlaub_eiweiss_gelb_min') }
      : { ziel: z('eiweiss_ziel'), min: z('eiweiss_min'), gelbMin: z('eiweiss_gelb_min') },
    schritte: { ziel: urlaub ? z('urlaub_schritte_ziel') : minimal ? z('schritte_minimal') : z('schritte_ziel'), gelbPct: z('schritte_gelb_pct'), pflichtGrenze: z('schritte_pflicht_grenze') },
    ballaststoffe: { min: z('ballaststoffe_min'), gelbMin: z('ballaststoffe_gelb_min') },
    gesFett: { max: z('ges_fett_max'), gelbMax: z('ges_fett_gelb_max') },
    fettMax: z('fett_max'),
    fett: { min: z('fett_min'), max: z('fett_max') },
    salz: { max: z('salz_max'), gelbMax: z('salz_gelb_max') },
    eiweissMax: z('eiweiss_max'),
    laufband: { min: z('laufband_min'), gelbMin: z('laufband_gelb_min') },
    spaziergangMin: z('spaziergang_min'),
    kcalWoche: { min: z('kcal_woche_min'), max: z('kcal_woche_max'), gelbMin: z('kcal_woche_gelb_min'), gelbMax: z('kcal_woche_gelb_max') },
  };
}
