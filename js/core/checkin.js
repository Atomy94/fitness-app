// Wochen-Check-in: berechnet die Werte einer Woche (Mo–So) und baut den Text für Claude.

import { plusTage, wochenTage, de, kw } from './datum.js';
import { fmt, runde } from './zahl.js';
import { wochenWertung, schnitt, fussballGespielt, GRUEN } from './bewertung.js';
import { planTag } from './ziele.js';
import { wochenProzent, streak } from './wertung.js';
import { wocheImUrlaub, urlaubStand, studioText } from './urlaub.js';
import { tagWerte } from './essen.js';
import { dauerText as schlafText } from './schlaf.js';
import { modusTitel } from './modus.js';
import { dauerText } from './cardio.js';

export function wochenWerte(state, mo, heuteIso) {
  const tage = wochenTage(mo);
  const so = tage[6];
  const feld = (f, liste = tage) => schnitt(liste.map((d) => tagWerte(state, d)[f]));
  const vorwoche = wochenTage(plusTage(mo, -7));
  const gewicht = feld('gewicht_kg');
  const gewichtVor = feld('gewicht_kg', vorwoche);

  const bauchListe = state.messungen
    .filter((m) => typeof m.bauch_cm === 'number' && !m.ungueltig && m.datum <= so)
    .sort((a, b) => (a.datum < b.datum ? 1 : -1));
  const bauch = bauchListe[0] || null;

  // Soll = Pflichttage laut Plan. Krafteinheiten an anderen Tagen (z. B. Samstag) zählen als Bonus.
  const pflichttage = tage.filter((d) => { const p = planTag(state.einstellungen, d); return p && p.typ === 'kraft'; });
  const krafttage = new Set(state.trainings.filter((t) => t.typ === 'kraft' && t.datum >= mo && t.datum <= so).map((t) => t.datum));
  const kraftSoll = pflichttage.length;
  const kraftIst = pflichttage.filter((d) => krafttage.has(d)).length;
  const kraftBonus = krafttage.size - kraftIst;

  let fussball = 'kein Fußballtag';
  const wertung = wochenWertung(state, mo, heuteIso);
  const ft = wertung.tage.find((t) => t.plan && t.plan.typ === 'fussball');
  if (ft) {
    if (ft.datum > heuteIso) fussball = 'steht noch an';
    else if (fussballGespielt(state, ft.datum, heuteIso) && (ft.training === GRUEN)) fussball = 'gespielt';
    else if (ft.training === GRUEN) fussball = 'ausgefallen, Spaziergang als Ersatz';
    else if (ft.datum === heuteIso) fussball = 'heute, noch offen';
    else fussball = 'ausgefallen';
  }

  // Urlaub: vereinfachter Check-in. Urlaubswochen und die Woche direkt danach (Wasser durch Reise, Salz, Essen)
  // werden nicht nach den Entscheidungsregeln ausgewertet.
  const imUrlaub = wocheImUrlaub(state.einstellungen, mo);
  const urlaub = imUrlaub.urlaub ? { ...urlaubStand(state, imUrlaub.urlaub, heuteIso < so ? heuteIso : so), tageInWoche: imUrlaub.urlaubTage } : null;

  return {
    montag: mo, sonntag: so, kw: kw(mo),
    urlaub, nachUrlaub: imUrlaub.nachUrlaub, regeln: imUrlaub.regeln,
    gewicht, gewichtVor, gewichtDiff: gewicht !== null && gewichtVor !== null ? gewicht - gewichtVor : null,
    bauch: bauch ? { cm: bauch.bauch_cm, datum: bauch.datum, inWoche: bauch.datum >= mo } : null,
    kraftIst, kraftSoll, kraftBonus, fussball,
    schritte: feld('schritte'), kcal: feld('kcal'), eiweiss: feld('eiweiss_g'),
    ballaststoffe: feld('ballaststoffe_g'), gesFett: feld('ges_fett_g'),
    fett: feld('fett_g'), kh: feld('kh_g'), zucker: feld('zucker_g'), salz: feld('salz_g'),
    schlaf: feld('schlaf_h'), schlafQualitaet: feld('schlaf_qualitaet'), stress: feld('stress'),
    wertung,
    prozent: wochenProzent(state, mo, heuteIso),
    streak: streak(state, heuteIso),
    minimal: wertung.tage.some((t) => t.minimal),
    ungenau: tage.some((d) => tagWerte(state, d).ungenau),
  };
}

const g = (v, stellen) => (v === null ? '–' : `${fmt(v, stellen)} g`);
const vz = (n, stellen = 1) => (n === null ? '–' : (n > 0 ? '+' : '') + fmt(n, stellen, true));

/** Zeilen für Anzeige und Text: [Bezeichnung, Wert]. */
export function checkinZeilen(w) {
  const wt = w.wertung;
  if (w.urlaub) {
    const u = w.urlaub;
    return [
      ['Urlaub', `${modusTitel(u.modus)}: ${u.tageInWoche} ${u.tageInWoche === 1 ? 'Urlaubstag' : 'Urlaubstage'} in dieser Woche`],
      ['Gewicht Ø', w.gewicht === null ? '–' : `${fmt(w.gewicht, 1, true)} kg${u.referenz === null ? '' : ` (Referenz vor dem Urlaub ${fmt(u.referenz, 1, true)} kg, ${vz(w.gewicht - u.referenz)} kg)`}`],
      ['Studio', `${studioText(u).replace('Studio ', '')} im ganzen Urlaub`],
      ['Schritte Ø', fmt(w.schritte)],
      ['Kalorien Ø', w.kcal === null ? '–' : `${fmt(w.kcal)} kcal`],
      ['Schlaf Ø', schlafText(w.schlaf)],
    ];
  }
  return [
    ['Gewicht Ø', w.gewicht === null ? '–' : `${fmt(w.gewicht, 1, true)} kg (${w.gewichtDiff === null ? 'keine Vorwoche' : vz(w.gewichtDiff) + ' kg zur Vorwoche'})`],
    ['Bauchumfang', w.bauch ? `${fmt(w.bauch.cm, 1)} cm (${de(w.bauch.datum)}${w.bauch.inWoche ? '' : ', ältere Messung'})` : '–'],
    ['Krafteinheiten', `${w.kraftIst} von ${w.kraftSoll}${w.kraftBonus ? ` + ${w.kraftBonus} Bonus` : ''}`],
    ['Fußball', w.fussball],
    ['Schritte Ø', fmt(w.schritte)],
    // alle 8 Nährwerte in fester Reihenfolge
    ['Kalorien Ø', w.kcal === null ? '–' : `${fmt(w.kcal)} kcal`],
    ['Fett Ø', g(w.fett, 0)],
    ['Gesättigte Fette Ø', g(w.gesFett, 1)],
    ['Kohlenhydrate Ø', g(w.kh, 0)],
    ['Zucker Ø', g(w.zucker, 1)],
    ['Ballaststoffe Ø', g(w.ballaststoffe, 1)],
    ['Eiweiß Ø', w.eiweiss === null ? '–' : `${fmt(w.eiweiss)} g${w.ungenau ? ' (teils ungenau, eher 5–15 g mehr)' : ''}`],
    ['Salz Ø', g(w.salz, 1)],
    ['Schlaf Ø', w.schlaf === null ? '–' : `${schlafText(w.schlaf)}${w.schlafQualitaet === null ? '' : ', Qualität ' + fmt(w.schlafQualitaet, 1) + ' von 5'}`],
    ['Stress Ø', w.stress === null ? '–' : `${fmt(w.stress, 1)} von 10`],
    ['Wochenwertung', w.prozent.prozent === null ? '–' : `${fmt(w.prozent.prozent)} %${w.prozent.vorlaeufig ? ' (vorläufig)' : ''} aus ${w.prozent.anzahl} ${w.prozent.anzahl === 1 ? 'gewerteten Tag' : 'gewerteten Tagen'} · Ernährung ${fmt(w.prozent.bereiche.ernaehrung)} % · Training ${fmt(w.prozent.bereiche.training)} % · Schritte ${fmt(w.prozent.bereiche.schritte)} %`],
    ['Streak', `${w.streak.aktuell} gute Tage in Folge (längster ${w.streak.laengster})`],
    ['Wertung Ernährung', `${wt.ernaehrung.x} von 7 Tagen`],
    ['Wertung Training', `${wt.training.x} von ${wt.training.von} Plantagen`],
    ['Wertung Schritte', `${wt.schritte.x} von 7 Tagen`],
  ];
}

export function checkinJson(w, frei = {}) {
  const wt = w.wertung;
  return {
    woche: { von: w.montag, bis: w.sonntag, kw: w.kw },
    minimalversion: w.minimal,
    entscheidungsregeln_anwenden: w.regeln,
    ...(w.regeln ? {} : { entscheidungsregeln_grund: w.urlaub ? 'Urlaubswoche' : 'Woche direkt nach dem Urlaub (Wasser durch Reise, Salz und Essen)' }),
    ...(w.urlaub ? { urlaub: { name: w.urlaub.modus.name || null, von: w.urlaub.modus.von, bis: w.urlaub.modus.bis, urlaubstage_in_woche: w.urlaub.tageInWoche, referenz_gewicht_kg: w.urlaub.referenz, studio: w.urlaub.studio, studio_ziel: w.urlaub.ziel, studio_bonus: w.urlaub.bonus } } : {}),
    gewicht_schnitt_kg: runde(w.gewicht, 2), gewicht_diff_vorwoche_kg: runde(w.gewichtDiff, 2),
    bauch_cm: w.bauch ? w.bauch.cm : null, bauch_datum: w.bauch ? w.bauch.datum : null,
    kraft_ist: w.kraftIst, kraft_soll: w.kraftSoll, kraft_bonus: w.kraftBonus, fussball: w.fussball,
    schritte_schnitt: runde(w.schritte, 0), kcal_schnitt: runde(w.kcal, 0), eiweiss_schnitt_g: runde(w.eiweiss, 0),
    fett_schnitt_g: runde(w.fett, 0), ges_fett_schnitt_g: runde(w.gesFett, 1), kh_schnitt_g: runde(w.kh, 0),
    zucker_schnitt_g: runde(w.zucker, 1), ballaststoffe_schnitt_g: runde(w.ballaststoffe, 1), salz_schnitt_g: runde(w.salz, 1),
    schlaf_schnitt_h: runde(w.schlaf, 1), schlaf_qualitaet_schnitt: runde(w.schlafQualitaet, 1), stress_schnitt: runde(w.stress, 1),
    wertung: {
      ernaehrung: `${wt.ernaehrung.x}/7`, training: `${wt.training.x}/${wt.training.von}`, schritte: `${wt.schritte.x}/7`,
      kcal_wochenschnitt: wt.kcalSchnittStatus,
      prozent: runde(w.prozent.prozent, 0), prozent_vorlaeufig: w.prozent.vorlaeufig, gewertete_tage: w.prozent.anzahl,
      prozent_ernaehrung: runde(w.prozent.bereiche.ernaehrung, 0), prozent_training: runde(w.prozent.bereiche.training, 0), prozent_schritte: runde(w.prozent.bereiche.schritte, 0),
    },
    tage: wt.tage.map((t) => ({
      datum: t.datum, kcal: t.tag.kcal ?? null, eiweiss_g: t.tag.eiweiss_g ?? null, schritte: t.tag.schritte ?? null,
      gewicht_kg: t.tag.gewicht_kg ?? null, ernaehrung: t.ernaehrung, training: t.training, schritte_status: t.schritte,
      einheiten: t.einheiten.map((e) => (e.typ === 'kraft' ? e.einheit : `${e.art} ${dauerText(e)}`.trim())),
    })),
    verdauung_saettigung: frei.verdauung || '', besonderheiten: frei.besonderheiten || '',
  };
}

export function checkinText(w, frei = {}) {
  const zeilen = checkinZeilen(w).map(([a, b]) => `${a}: ${b}`);
  return [
    `WOCHEN-CHECK-IN KW ${w.kw} (${de(w.montag)}–${de(w.sonntag)})${w.urlaub ? ` – ${modusTitel(w.urlaub.modus)} (Ziel: Gewicht und Bauchumfang halten)` : w.minimal ? ' – Minimalversion aktiv (Ziel: Gewicht und Bauchumfang halten)' : ''}`,
    ...(w.regeln ? [] : [w.urlaub ? 'Urlaubswoche: bitte keine Anpassungen (z. B. Kalorien) aus dieser Woche ableiten.' : 'Woche direkt nach dem Urlaub: mehr Gewicht ist meist Wasser (Reise, Salz, Essen). Bitte keine Anpassungen aus dieser Woche ableiten; bewertet wird der Schnitt nach 7 Tagen.']),
    '',
    ...zeilen,
    `Verdauung/Sättigung: ${frei.verdauung || '–'}`,
    `Besonderheiten: ${frei.besonderheiten || '–'}`,
    '',
    'JSON:',
    JSON.stringify(checkinJson(w, frei)),
  ].join('\n');
}
