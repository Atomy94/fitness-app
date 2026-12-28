// Karte „Tempo und Prognose“ im Unterreiter „Trends“.

import { S, heuteIso } from '../store.js';
import { h, karte } from './dom.js';
import { fmt, runde } from '../core/zahl.js';
import { de } from '../core/datum.js';
import { modusAm } from '../core/modus.js';
import { tempo, tempoStatus, planVergleich, spanneText, TAGE_DANACH } from '../core/tempo.js';

const ART = {
  gewicht: { name: 'Gewicht', einheit: 'kg', werte: 'Gewichtstage' },
  bauch: { name: 'Bauchumfang', einheit: 'cm', werte: 'Bauchmessungen' },
};

/** „−0,4“, „+0,2“ oder „±0,0“ */
function mitVorzeichen(n) {
  const r = runde(n, 1);
  return `${r < 0 ? '−' : r > 0 ? '+' : '±'}${fmt(Math.abs(r), 1, true)}`;
}

function grundText(reihe, t) {
  const { einheit, werte } = ART[reihe];
  if (t.grund === 'daten') return `${werte} der letzten 4 Wochen, die zählen: ${t.kurz.anzahl} (nötig: ${t.mindestens}).`;
  if (t.grund === 'fern') return 'Beim aktuellen Tempo wären es mehr als zwei Jahre.';
  return `Das Tempo zeigt gerade nicht Richtung Ziel (4 Wochen: ${mitVorzeichen(t.kurz.proWoche)}, 8 Wochen: ${mitVorzeichen(t.lang.proWoche)} ${einheit}/Woche).`;
}

function block(reihe, d) {
  const t = tempo(S.state, reihe, d);
  const { name, einheit } = ART[reihe];
  const ziel = `${name === 'Bauchumfang' ? 'Bauch' : name} ${fmt(t.ziel, 1)} ${einheit}`;
  const status = reihe === 'gewicht' ? tempoStatus(S.state, t.tempo, d) : null;
  const pfad = S.state.einstellungen.zielpfad;
  return h('div', { class: 'abstand' },
    h('div', { class: 'zeile' },
      h('div', { class: 'wachs' }, h('h3', null, name), h('div', { class: 'klein' }, 'Tempo der letzten 4 Wochen')),
      t.tempo === null ? h('b', null, '–') : h('span', { class: status ? `marke s-${status}` : 'fett' }, `${mitVorzeichen(t.tempo)} ${einheit}/Woche`)),
    h('p', { class: 'abstand' }, t.erreicht ? `${ziel}: Ziel erreicht` : t.prognose ? [`${ziel}: `, h('b', null, `ca. ${spanneText(t.prognose)}`)] : [`${ziel}: `, h('b', null, 'Noch keine verlässliche Prognose')]),
    t.grund ? h('p', { class: 'klein' }, grundText(reihe, t)) : null,
    reihe === 'bauch' && pfad ? h('p', { class: 'klein' }, `Zielpfad: ${fmt(t.ziel, 1)} cm bis ${de(pfad.bis)}`, t.prognose ? [' · ', h('b', null, planVergleich(t.prognose, pfad.bis))] : null) : null,
    t.ausgelassen.tage ? h('p', { class: 'klein' }, `Nicht eingerechnet: ${t.ausgelassen.tage} ${reihe === 'gewicht' ? (t.ausgelassen.tage === 1 ? 'Gewichtstag' : 'Gewichtstage') : (t.ausgelassen.tage === 1 ? 'Messung' : 'Messungen')} wegen ${t.ausgelassen.namen.join(', ')} (samt ${TAGE_DANACH} Tagen danach, Wasserschwankungen).`) : null);
}

export function tempoKarte() {
  const d = heuteIso();
  const m = modusAm(S.state.einstellungen, d);
  return karte('Tempo und Prognose',
    block('gewicht', d),
    block('bauch', d),
    m && (m.art === 'minimal' || m.art === 'urlaub') ? h('p', { class: 'klein abstand' }, `${m.art === 'minimal' ? 'In der Minimalversion' : 'Im Urlaubsmodus'} gilt Halten schon als Erfolg.`) : null,
    h('p', { class: 'klein abstand' }, 'Die Spanne kommt aus dem Tempo der letzten 4 und der letzten 8 Wochen. Sie zeigt, wann du ankommst, wenn es genau so weitergeht. Ziele und Grenzen: Mehr → Einstellungen → Gewicht und Tempo.'));
}
