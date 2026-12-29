// Monatsvergleich: Durchschnittswerte je Kalendermonat ab dem Start des Plans. Reine Logik, in Node testbar.

import { plusTage, MONATE } from './datum.js';
import { fmt, runde } from './zahl.js';
import { zielWert } from './ziele.js';
import { tagBewertung } from './bewertung.js';
import { nacht, dauerText } from './schlaf.js';
import { bauchMessungen } from './trends.js';
import { kraftIndex } from './kraftindex.js';
import { phasen, EREIGNIS_ARTEN } from './ereignisse.js';

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);
const schnitt = (w) => { const l = w.filter(zahl); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };

/**
 * Zeilen der Tabelle: feld → { name, einheit, stellen, bereich(m) }.
 * bereich = [von, bis], in dem der Wert gut ist: Die Veränderung ist gut, wenn der neue Wert darin liegt oder ihm näher kommt.
 */
export const MONATS_ZEILEN = {
  gewicht: { name: 'Ø Gewicht', einheit: 'kg', stellen: 1 },
  gewicht_diff: { name: 'Zum Vormonat', einheit: 'kg', stellen: 1 },
  bauch: { name: 'Bauch (letzte Messung)', einheit: 'cm', stellen: 1, bereich: () => [-Infinity, -Infinity] },
  kcal: { name: 'Ø Kalorien', einheit: 'kcal', stellen: 0, bereich: (m) => m.ziele.kcal },
  eiweiss: { name: 'Ø Eiweiß', einheit: 'g', stellen: 0, bereich: (m) => m.ziele.eiweiss },
  ballaststoffe: { name: 'Ø Ballaststoffe', einheit: 'g', stellen: 0, bereich: (m) => m.ziele.ballaststoffe },
  schritte: { name: 'Ø Schritte', einheit: '', stellen: 0, bereich: () => [Infinity, Infinity] },
  schlaf: { name: 'Ø Schlaf', einheit: 'Std.', stellen: 1, bereich: (m) => m.ziele.schlaf },
  training: { name: 'Training', einheit: '%', stellen: 0, bereich: () => [Infinity, Infinity] },
  kraft: { name: 'Kraft-Index', einheit: '', stellen: 0, bereich: () => [Infinity, Infinity] },
};

/** Monate von Start bis heute, ältester zuerst. */
export function monatsWerte(state, heuteIso) {
  const start = state.einstellungen.start;
  const alle = phasen(state, heuteIso);
  const wochen = kraftIndex(state, heuteIso).filter((w) => w.index !== null && !w.wenigDaten && !w.laeuft);
  const aus = [];
  for (let erster = `${start.slice(0, 7)}-01`; erster <= heuteIso; erster = `${plusTage(erster, 31).slice(0, 7)}-01`) {
    const monat = erster.slice(0, 7);
    const letzter = plusTage(`${plusTage(erster, 31).slice(0, 7)}-01`, -1);
    const von = erster < start ? start : erster;
    const bis = letzter < heuteIso ? letzter : heuteIso;
    if (von > bis) continue;
    const tage = [];
    for (let d = von; d <= bis; d = plusTage(d, 1)) tage.push(tagBewertung(state, d, heuteIso));
    // Der heutige Tag läuft noch: Essen und Schritte zählen erst morgen, ein offenes Training noch nicht als geplant.
    const fertig = tage.filter((b) => b.datum < heuteIso);
    const mitKcal = fertig.filter((b) => zahl(b.tag.kcal)), mitEiweiss = fertig.filter((b) => zahl(b.tag.eiweiss_g));
    const plan = tage.filter((b) => ['gruen', 'gelb', 'rot'].includes(b.training));
    const erledigt = plan.filter((b) => b.training === 'gruen').length;
    const bauch = bauchMessungen(state).filter((x) => x.datum >= von && x.datum <= bis).at(-1) || null;
    const jeArt = {};
    for (const p of alle) for (let d = p.von > von ? p.von : von; d <= p.bis && d <= bis; d = plusTage(d, 1)) (jeArt[p.art] ||= new Set()).add(d);
    const vorher = aus.at(-1);
    const gewicht = schnitt(tage.map((b) => b.tag.gewicht_kg));
    aus.push({
      monat, von, bis, laeuft: letzter >= heuteIso, name: `${MONATE[Number(monat.slice(5)) - 1].slice(0, 3)} ${monat.slice(0, 4)}`,
      gewicht, gewicht_diff: gewicht !== null && vorher && vorher.gewicht !== null ? gewicht - vorher.gewicht : null,
      bauch: bauch && bauch.wert, bauch_datum: bauch && bauch.datum,
      kcal: schnitt(mitKcal.map((b) => b.tag.kcal)), eiweiss: schnitt(mitEiweiss.map((b) => b.tag.eiweiss_g)),
      ballaststoffe: schnitt(fertig.map((b) => b.tag.ballaststoffe_g)), schritte: schnitt(fertig.map((b) => b.tag.schritte)),
      schlaf: schnitt(tage.map((b) => (nacht(state, b.datum) || {}).stunden)),
      training: plan.length ? (erledigt / plan.length) * 100 : null, training_erledigt: erledigt, training_geplant: plan.length,
      kraft: schnitt(wochen.filter((w) => plusTage(w.woche, 3).startsWith(monat)).map((w) => w.index)), // Woche gehört zum Monat ihres Donnerstags
      phasen: Object.keys(EREIGNIS_ARTEN).filter((a) => jeArt[a]).map((art) => ({ art, tage: jeArt[art].size })),
      eiweiss_ungenau: mitEiweiss.some((b) => b.tag.ungenau),
      ziele: { // Durchschnitt der Tagesziele, damit Urlaub, Minimalversion und Fußball berücksichtigt sind
        kcal: [schnitt(mitKcal.map((b) => b.ziele.kcal.min)), schnitt(mitKcal.map((b) => b.ziele.kcal.max))],
        eiweiss: [schnitt(mitEiweiss.map((b) => b.ziele.eiweiss.min)), zielWert(state.ziele, 'eiweiss_max', bis)],
        ballaststoffe: [zielWert(state.ziele, 'ballaststoffe_min', bis), Infinity],
        schlaf: [zielWert(state.ziele, 'schlaf_bedarf_h', bis), Infinity],
      },
    });
  }
  return aus;
}

/**
 * Pfeil zur Veränderung gegenüber dem Vormonat: { pfeil: '↑' | '↓', status: 'gruen' | 'rot' } oder null
 * (kein Vormonat, kein Wert oder angezeigt gleich). Beim Gewicht steht der Pfeil in der Zeile „Zum Vormonat“.
 */
export function monatsPfeil(feld, m, vorher) {
  const { stellen, bereich } = MONATS_ZEILEN[feld];
  if (feld === 'gewicht') return null;
  if (feld === 'gewicht_diff') {
    const d = runde(m.gewicht_diff, 1);
    return d ? { pfeil: d > 0 ? '↑' : '↓', status: d < 0 ? 'gruen' : 'rot' } : null;
  }
  if (!vorher || !zahl(m[feld]) || !zahl(vorher[feld])) return null;
  const wie = (v) => (feld === 'schlaf' ? Math.round(v * 60) / 60 : runde(v, stellen)); // Schlaf wird minutengenau angezeigt
  const neu = wie(m[feld]), alt = wie(vorher[feld]);
  if (neu === alt) return null;
  const [von, bis] = bereich(m);
  let gut;
  if (von === Infinity) gut = neu > alt;
  else if (bis === -Infinity) gut = neu < alt;
  else {
    const abstand = (x) => (x < von ? von - x : x > bis ? x - bis : 0);
    gut = abstand(neu) === 0 || abstand(neu) < abstand(alt);
  }
  return { pfeil: neu > alt ? '↑' : '↓', status: gut ? 'gruen' : 'rot' };
}

/** Wert einer Zelle als Text, „–“ ohne Wert. */
export function monatsText(feld, m) {
  const { einheit, stellen } = MONATS_ZEILEN[feld];
  if (!zahl(m[feld])) return '–';
  if (feld === 'training') return `${m.training_erledigt}/${m.training_geplant} (${fmt(m.training)} %)`;
  if (feld === 'schlaf') return dauerText(m.schlaf);
  const r = runde(m[feld], stellen);
  const t = feld === 'gewicht_diff' ? `${r > 0 ? '+' : r < 0 ? '−' : '±'}${fmt(Math.abs(r), 1, true)}` : fmt(r, stellen, stellen > 0);
  return `${t}${einheit ? ` ${einheit}` : ''}`;
}

export const phasenText = (m) => m.phasen.map((p) => `${p.tage} ${p.tage === 1 ? 'Tag' : 'Tage'} ${EREIGNIS_ARTEN[p.art].name}`);

/** Tabelle als Text (Markdown) für Claude. */
export function monatsTabelle(state, heuteIso) {
  const l = monatsWerte(state, heuteIso);
  const zeile = (name, zellen) => `| ${[name, ...zellen].join(' | ')} |`;
  return [
    'Monatsvergleich aus der Fitness-App',
    '',
    zeile('', l.map((m) => `${m.name}${m.laeuft ? ' (läuft)' : ''}`)),
    zeile('---', l.map(() => '---')),
    ...Object.keys(MONATS_ZEILEN).map((f) => zeile(MONATS_ZEILEN[f].name, l.map((m) => `${monatsText(f, m)}${f === 'eiweiss' && m.eiweiss_ungenau ? ' (teils ungenau, eher mehr)' : ''}`))),
    zeile('Phasen', l.map((m) => phasenText(m).join(', ') || '–')),
    '',
    'Training = erledigte von geplanten Plantagen (nur grüne). Kraft-Index: Basis 100, ohne Wochen mit wenig Daten.',
  ].join('\n');
}

/** Für stand.md und Export. */
export const monatswerteFuerClaude = (state, heuteIso) => monatsWerte(state, heuteIso).map((m) => ({
  monat: m.monat, ...(m.laeuft ? { laeuft: true } : {}), gewicht_schnitt_kg: runde(m.gewicht, 1), gewicht_veraenderung_kg: runde(m.gewicht_diff, 1),
  bauch_cm: m.bauch, bauch_datum: m.bauch_datum, kcal_schnitt: runde(m.kcal, 0), eiweiss_schnitt_g: runde(m.eiweiss, 0), ...(m.eiweiss_ungenau ? { eiweiss_ungenau: true } : {}),
  ballaststoffe_schnitt_g: runde(m.ballaststoffe, 0), schritte_schnitt: runde(m.schritte, 0), schlaf_schnitt_h: runde(m.schlaf, 1),
  training_erledigt: m.training_erledigt, training_geplant: m.training_geplant, kraft_index: runde(m.kraft, 0),
  phasen_tage: Object.fromEntries(m.phasen.map((p) => [p.art, p.tage])),
}));
