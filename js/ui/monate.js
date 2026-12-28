// Karte „Monatsvergleich“ im Unterreiter „Trends“.

import { S, heuteIso, meldung } from '../store.js';
import { h, karte, kopiere } from './dom.js';
import { MONATS_ZEILEN, monatsWerte, monatsPfeil, monatsText, monatsTabelle, phasenText } from '../core/monate.js';
import { de, deKurz } from '../core/datum.js';

export function monatsKarte() {
  const d = heuteIso();
  const l = monatsWerte(S.state, d);
  if (!l.length) return karte('Monatsvergleich', h('p', { class: 'leer' }, 'Noch keine Werte'));
  const zelle = (feld, m, i) => {
    const p = monatsPfeil(feld, m, l[i - 1]);
    return h('td', { class: 'r' }, monatsText(feld, m), feld === 'eiweiss' && m.eiweiss_ungenau ? ' *' : '',
      p ? h('span', { class: `mpfeil s-${p.status}`, 'aria-label': `${p.pfeil === '↑' ? 'gestiegen' : 'gesunken'}, ${p.status === 'gruen' ? 'gut' : 'nicht gut'}` }, ` ${p.pfeil}`) : null,
      feld === 'bauch' && m.bauch_datum ? h('div', { class: 'klein' }, deKurz(m.bauch_datum)) : null);
  };
  const rolle = h('div', { class: 'mrolle', tabindex: 0, role: 'region', 'aria-label': 'Monatstabelle, seitlich scrollbar' },
    h('table', { class: 'tabelle' },
      h('thead', null, h('tr', null, h('th', null, ''), l.map((m) => h('th', { class: 'r' }, m.name, m.laeuft ? h('div', { class: 'mlaeuft' }, 'läuft') : m.von.endsWith('-01') ? null : h('div', { class: 'klein' }, `ab ${deKurz(m.von)}`))))),
      h('tbody', null,
        Object.entries(MONATS_ZEILEN).map(([feld, z]) => h('tr', null, h('th', { scope: 'row' }, z.name), l.map((m, i) => zelle(feld, m, i)))),
        h('tr', null, h('th', { scope: 'row' }, 'Phasen'), l.map((m) => h('td', { class: 'r' }, phasenText(m).length ? phasenText(m).map((t) => h('div', null, t)) : '–'))))));
  // Neuester Monat rechts: gleich dorthin scrollen
  requestAnimationFrame(() => { rolle.scrollLeft = rolle.scrollWidth; });
  return karte('Monatsvergleich',
    rolle,
    h('p', { class: 'klein abstand' }, `Pfeile zeigen die Veränderung zum Vormonat: grün ist gut, rot nicht. Training zählt erledigte Plantage seit ${de(l[0].von)}. Kalorien, Ballaststoffe, Eiweiß und Schritte von heute zählen erst ab morgen.`),
    l.some((m) => m.eiweiss_ungenau) ? h('p', { class: 'klein' }, '* An einigen Tagen ungenau, eher etwas mehr.') : null,
    h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => {
      meldung(await kopiere(monatsTabelle(S.state, heuteIso())) ? 'Kopiert – jetzt bei Claude einfügen' : 'Kopieren hat nicht geklappt');
    } }, 'Für Claude kopieren'));
}
