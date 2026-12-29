// Tagesformular (Schnelleingabe auf "Heute", vollständig in der Tagesansicht) und Tagesdetail.

import { S, speichern, heuteIso } from '../store.js';
import { kmText, dauerText as cardioDauer } from '../core/cardio.js';
import { h, karte, zahlFeld, dauerFeld, textFeld, wahl, punkt, marke, STATUS_TEXT } from './dom.js';
import { quelleAm } from '../core/essen.js';
import { tagBewertung, naehrwerte } from '../core/bewertung.js';
import { tagWertung, streak } from '../core/wertung.js';
import { wertungBlock } from './wertung.js';
import { nacht, dauerText } from '../core/schlaf.js';
import { schlafMarke } from './schlaf.js';
import { neueId, merkeHerkunft, setzeVonHand } from '../core/state.js';
import { FELD_NAMEN } from '../core/import.js';
import { fmt } from '../core/zahl.js';
import { deMitTag, plusTage, WT_LANG, wochentag, istDatum } from '../core/datum.js';

function setzeFeld(datum, feld, wert) {
  setzeVonHand(S.state, datum, feld, wert);
  speichern('tage');
}

function bauchAm(datum) {
  return S.state.messungen.find((m) => m.datum === datum && (m.quelle || '') === 'Maßband') || null;
}

function setzeBauch(datum, wert) {
  let m = bauchAm(datum);
  if (wert === null) {
    if (m) { delete m.bauch_cm; if (Object.keys(m).length <= 3) S.state.messungen = S.state.messungen.filter((x) => x !== m); }
  } else {
    if (!m) { m = { id: neueId(), datum, quelle: 'Maßband' }; S.state.messungen.push(m); }
    m.bauch_cm = wert;
  }
  merkeHerkunft(S.state, datum, 'bauch_cm', wert === null ? null : 'manuell');
  speichern('messungen', 'tage');
}

/** Die 8 Nährwerte eines Tages zum Eintragen (gleiche Reihenfolge wie die Anzeige). Speichert sofort. */
export function naehrFelder(datum, onChange = () => {}) {
  const tag = S.state.tage[datum] || {};
  const z = (label, name, einheit, max) => zahlFeld({ label, wert: tag[name], einheit, min: 0, max, onChange: (w) => { setzeFeld(datum, name, w); onChange(); } });
  return h('div', { class: 'raster2' },
    z('Kalorien', 'kcal', 'kcal', 15000), z('Fett', 'fett_g', 'g', 1000), z('Gesättigte Fette', 'ges_fett_g', 'g', 500), z('Kohlenhydrate', 'kh_g', 'g', 2000),
    z('Zucker', 'zucker_g', 'g', 1000), z('Ballaststoffe', 'ballaststoffe_g', 'g', 500), z('Eiweiß', 'eiweiss_g', 'g', 1000), z('Salz', 'salz_g', 'g', 100));
}

/**
 * Eingabefelder für einen Tag. voll = auch Ernährungswerte (zum Nachtragen).
 * Jede Änderung wird sofort gespeichert; onChange aktualisiert die Anzeige darüber.
 */
export function tagFormular(datum, { voll = false, onChange = () => {} } = {}) {
  const tag = S.state.tage[datum] || {};
  const b = tagBewertung(S.state, datum, heuteIso());
  const feld = (name) => (wert) => { setzeFeld(datum, name, wert); onChange(); };
  const z = (label, name, einheit, extra = {}) => zahlFeld({ label, wert: tag[name], einheit, onChange: feld(name), ...extra });
  const istFussballtag = b.plan && b.plan.typ === 'fussball';

  const teile = [];
  if (voll) {
    teile.push(karte('Ernährung (aus Yazio)',
      quelleAm(S.state, datum) === 'app' ? h('p', { class: 'klein abstand-u' }, 'Für diesen Tag zählen deine Einträge unter „Essen“. Die Werte hier werden getrennt gespeichert.') : null,
      naehrFelder(datum, () => onChange()),
      tag.ungenau ? h('button', { type: 'button', class: 'knopf schmal', onclick: () => { setzeFeld(datum, 'ungenau', null); onChange(true); } }, 'Markierung „Werte ungenau“ entfernen') : null,
    ));
  }
  teile.push(karte(voll ? 'Tageswerte' : 'Schnelleingabe',
    h('div', { class: 'raster2' },
      z('Gewicht', 'gewicht_kg', 'kg', { min: 20, max: 400, stellen: 1 }),
      z('Schritte', 'schritte', null, { ganz: true, min: 0, max: 200000 }),
      voll ? zahlFeld({ label: 'Bauchumfang', wert: bauchAm(datum) ? bauchAm(datum).bauch_cm : null, einheit: 'cm', min: 30, max: 250, onChange: (w) => { setzeBauch(datum, w); onChange(); } }) : null,
    ),
    voll ? dauerFeld({ label: 'Schlaf (Korrektur)', wert: tag.schlaf_h, onChange: feld('schlaf_h') }) : null,
    wahl({ label: 'Stress (1 = entspannt, 10 = sehr hoch)', werte: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], wert: tag.stress, onChange: feld('stress') }),
    wahl({ label: 'Kreatin genommen', werte: [true, false], texte: ['Ja', 'Nein'], wert: tag.kreatin, onChange: feld('kreatin') }),
    istFussballtag ? wahl({ label: 'Fußball hat stattgefunden', werte: [true, false], texte: ['Ja', 'Nein, ausgefallen'], wert: tag.fussball, onChange: feld('fussball') }) : null,
    textFeld({ label: 'Notiz', wert: tag.notiz, mehrzeilig: true, onChange: feld('notiz') }),
  ));
  return h('div', null, teile);
}

const wertZeile = (name, wert, status, zusatz, auto) => h('li', null,
  h('span', { class: 'wachs' }, name, auto ? [' ', h('span', { class: 'marke neutral' }, 'auto')] : null, zusatz ? h('div', { class: 'klein' }, zusatz) : null),
  h('span', { class: status ? `wert-s s-${status}` : 'fett' }, wert),
);

export function einheitText(t) {
  if (t.typ === 'kraft') return `${t.einheit}${t.ersetzt ? ' (durch Bewegung ersetzt)' : t.verkuerzt ? ' (verkürzt)' : ''}${t.dauer_min ? ` · ${t.dauer_min} Min.` : ''}`;
  return `${t.art}${cardioDauer(t) ? ` · ${cardioDauer(t)}` : ''}${kmText(t) ? ` · ${kmText(t)}` : ''}`;
}

/** Schlaf der Nacht zu diesem Tag: Dauer und die übrigen Werte (stehen klein darunter, sonst bleibt für den Namen kein Platz). */
function schlafText(datum) {
  const n = nacht(S.state, datum);
  if (!n) return { dauer: '–', rest: '' };
  const teile = [n.einschlafen || n.aufwachen ? `${n.einschlafen || '?'}–${n.aufwachen || '?'}` : null,
    n.ruhepuls !== null ? `Puls ${fmt(n.ruhepuls)}` : null, n.hrv !== null ? `HRV ${fmt(n.hrv)}` : null, n.qualitaet ? `Qualität ${n.qualitaet}/5` : null];
  return { dauer: n.stunden !== null ? dauerText(n.stunden) : '–', rest: teile.filter(Boolean).join(' · ') };
}

/** Die drei Bereiche eines Tages mit allen Einzelwerten. */
export function bereicheDetail(datum, nachher) {
  const b = tagBewertung(S.state, datum, heuteIso());
  const t = b.tag;
  const k = b.ziele.kcal;
  const kopf = (buchstabe, name, status, stern) => h('h2', null, h('span', { class: 'zeile' }, punkt(status, buchstabe, stern), h('span', { class: 'wachs' }, name), marke(status)));
  const g = (v, einheit, stellen = 0) => (v === null || v === undefined ? '–' : `${fmt(v, stellen)} ${einheit}`);

  // Herkunft der Tagesfelder; bei den Nährwerten nur, wenn die importierten Werte zählen
  const herkunft = (S.state.tage[datum] || {}).herkunft || {};
  const importZaehlt = quelleAm(S.state, datum) === 'import';
  const auto = (feld) => herkunft[feld] === 'auto';
  const schlafDa = ['einschlafen', 'aufwachen', 'ruhepuls', 'hrv_ms', 'schlaf_qualitaet'].filter((f) => (S.state.tage[datum] || {})[f] !== undefined);
  const schlafAuto = schlafDa.filter(auto);
  const schlaf = schlafText(datum);
  const bauch = bauchAm(datum);

  const mind = (feld) => ((t.mindestens || []).includes(feld) ? 'mind. ' : '');

  const ernaehrung = h('section', { class: 'karte' }, kopf('E', 'Ernährung', b.ernaehrung),
    h('ul', { class: 'liste' },
      wertZeile('Kalorien', mind('kcal') + g(t.kcal, 'kcal'), b.kcal, `grün ${fmt(k.min)}–${fmt(k.max)} · Ziel ${fmt(k.ziel)}${k.art === 'fussball' ? ' (Fußballtag)' : k.art === 'minimal' ? ' (Minimalversion)' : k.art === 'urlaub' ? ' (Urlaub)' : ''}`, importZaehlt && auto('kcal')),
      // Alle 8 Nährwerte in fester Reihenfolge; nur Kalorien und Eiweiß bestimmen den Bereich
      naehrwerte(b).filter((n) => n.feld !== 'kcal').map((n) => wertZeile(n.name, mind(n.feld) + g(n.wert, n.einheit, n.stellen), n.status || undefined,
        n.feld === 'eiweiss_g'
          ? `grün ab ${fmt(b.ziele.eiweiss.min)} g · Ziel ${fmt(b.ziele.eiweiss.ziel)} g · Obergrenze ${fmt(b.ziele.eiweissMax)} g${n.hinweis ? ' · ' + n.hinweis : ''}${t.ungenau ? ' · Werte ungenau (eher 5–15 g mehr)' : ''}`
          : n.status ? `${n.ziel} · ohne Einfluss auf den Bereich` : 'kein Ziel', importZaehlt && auto(n.feld))),
      wertZeile('Kreatin', t.kreatin === true ? 'ja' : t.kreatin === false ? 'nein' : '–', b.kreatin, 'ohne Einfluss auf den Bereich', auto('kreatin')),
    ),
    h('a', { class: 'knopf schmal breit abstand', href: `#essen/${datum}` }, 'Mahlzeiten ansehen'),
  );

  const planText = b.plan ? b.plan.text || b.plan.einheit || '' : 'Kein Trainingsziel';
  const training = h('section', { class: 'karte' }, kopf('T', 'Training', b.training, b.zusatz),
    h('p', { class: 'klein' }, `Plan: ${planText}${b.minimal && b.plan && b.plan.typ === 'laufband' ? ' (Minimalversion: ohne Wertung)' : ''}`),
    b.einheiten.length
      ? h('div', { class: 'liste abstand' }, b.einheiten.map((e) => h('a', { href: `#training/einheit/${e.id}` }, h('span', { class: 'wachs' }, einheitText(e)), b.zusatz ? h('span', { class: 'klein' }, '★ Zusatz') : null, h('span', { class: 'pfeil' }, '›'))))
      : h('p', { class: 'klein abstand' }, 'Keine Einheit eingetragen.'),
    h('div', { class: 'knopfreihe abstand' },
      h('a', { class: 'knopf schmal', href: `#training/cardio/Laufband/${datum}` }, '+ Cardio'),
      h('a', { class: 'knopf schmal', href: `#training/nachtrag/${datum}` }, '+ Kraft'),
    ),
  );

  const sz = b.ziele.schritte;
  const schritte = h('section', { class: 'karte' }, kopf('S', 'Schritte', b.schritte),
    h('ul', { class: 'liste' }, wertZeile('Schritte', fmt(t.schritte), b.schritte, `Ziel ${fmt(sz.ziel)}${b.minimal ? ' (Minimalversion)' : b.urlaub ? ' (Urlaub)' : ''} · gelb ab ${fmt((sz.ziel * sz.gelbPct) / 100)}`, auto('schritte'))),
    b.schritteErsetzt ? h('p', { class: 'klein abstand' }, 'Fußball ersetzt Schritte') : null,
  );

  const sonstiges = h('section', { class: 'karte' }, h('h2', null, 'Ohne Wertung'),
    h('ul', { class: 'liste' },
      wertZeile('Gewicht', g(t.gewicht_kg, 'kg', 1), null, null, auto('gewicht_kg')),
      bauch && typeof bauch.bauch_cm === 'number' ? wertZeile('Bauchumfang', g(bauch.bauch_cm, 'cm', 1), null, null, auto('bauch_cm')) : null,
      wertZeile(['Schlaf (Nacht zu diesem Tag)', schlafMarke(datum, nachher)], schlaf.dauer, null, [schlaf.rest, schlafAuto.length && schlafAuto.length < schlafDa.length ? `auto: ${schlafAuto.map((f) => FELD_NAMEN[f]).join(', ')}` : ''].filter(Boolean).join(' · ') || null, schlafDa.length > 0 && schlafAuto.length === schlafDa.length),
      wertZeile('Stress', t.stress === undefined ? '–' : `${t.stress}/10`, null, null, auto('stress')),
      t.notiz ? wertZeile('Notiz', '', null, t.notiz, auto('notiz')) : null,
    ),
  );
  return [ernaehrung, training, schritte, sonstiges];
}

export function tagScreen([datum]) {
  if (!istDatum(datum)) datum = heuteIso();
  const oben = h('div');
  const formular = h('div');
  const zeichneOben = () => {
    const w = tagWertung(S.state, datum, heuteIso());
    const bw = tagBewertung(S.state, datum, heuteIso());
    oben.replaceChildren(...[
      karte('Tageswertung', wertungBlock({ prozent: w.prozent, bereiche: w.bereiche, schwelle: w.schwelle, vorlaeufig: w.vorlaeufig && w.gewertet, status: { ernaehrung: bw.ernaehrung, training: bw.training, schritte: bw.schritte }, leerText: datum > heuteIso() ? 'liegt in der Zukunft' : 'ohne Ernährungsdaten nicht gewertet' })),
      streak(S.state, heuteIso()).joker.includes(datum) ? h('div', { class: 'hinweis ruhig' }, h('b', null, 'Joker-Tag'), h('small', null, 'Kein guter Tag, aber der eine Joker der Woche hat den Streak gehalten. Der Tag zählt nicht mit.')) : null,
      ...bereicheDetail(datum, () => { zeichneOben(); zeichneFormular(); }),
    ].filter(Boolean)); // replaceChildren würde null als Text „null“ zeigen
  };
  const zeichneFormular = () => formular.replaceChildren(tagFormular(datum, { voll: true, onChange: (allesNeu) => { zeichneOben(); if (allesNeu) zeichneFormular(); } }));
  zeichneOben();
  zeichneFormular();
  const b = tagBewertung(S.state, datum, heuteIso());
  const knoten = h('div', null,
    h('div', { class: 'knopfreihe abstand-u' },
      h('a', { class: 'knopf schmal', href: `#tag/${plusTage(datum, -1)}` }, '‹ Vortag'),
      h('a', { class: 'knopf schmal', href: `#tag/${plusTage(datum, 1)}` }, 'Folgetag ›'),
    ),
    b.minimal ? h('div', { class: 'hinweis ruhig' }, 'Minimalversion aktiv') : null,
    b.urlaub ? h('div', { class: 'hinweis ruhig' }, 'Urlaubsmodus: kein Wochenplan, jede Krafteinheit macht den Tag grün. Ziel: Gewicht und Bauchumfang halten.') : null,
    oben,
    h('h2', { class: 'abschnitt' }, `${WT_LANG[wochentag(datum) - 1]} – Werte nachtragen oder ändern`),
    formular,
  );
  return { titel: deMitTag(datum), zurueck: 'kalender', knoten };
}

export { STATUS_TEXT };
