// Knopf „ⓘ“ neben einer Übung und das Fenster „Ausführung“: Bilder, Muskelkarte, Muskeln, Tipps.
// Das Fenster zeichnet nichts neu: Ein laufendes Training zählt darunter weiter.

import { S } from '../store.js';
import { h } from './dom.js';
import { sheet } from './bausteine.js';
import { symbol } from './symbole.js';
import { uebungsBilder } from './uebungsbild.js';
import { muskelKarte } from './muskelkarte.js';
import { uebungsinfo } from '../core/uebungsinfo.js';
import { uebungsName } from '../core/state.js';

/** Inhalt des Fensters; Fehlendes entfällt ohne Lücke. */
export function ausfuehrungInhalt(info, name) {
  const muskeln = info ? [['Haupt', info.muskeln_haupt], ['Hilfs', info.muskeln_hilf]].filter(([, l]) => l.length).map(([t, l]) => `${t}: ${l.join(', ')}`).join(' · ') : '';
  const teile = info ? [
    uebungsBilder(info, name),
    muskelKarte(info),
    muskeln ? h('p', { class: 'mitte' }, muskeln) : null,
    info.tipps.length ? h('ul', { class: 'tipps' }, info.tipps.map((t) => h('li', null, t))) : null,
    info.fehler ? h('p', null, h('b', null, 'Typischer Fehler: '), info.fehler) : null,
  ].filter(Boolean) : [];
  return h('div', { class: 'ausfuehrung' }, teile.length ? teile : h('p', { class: 'leer' }, 'Noch keine Infos – Claude kann sie ergänzen'));
}

export function ausfuehrungKnopf(uebung) {
  const name = uebungsName(uebung);
  return h('button', { type: 'button', class: 'infoknopf', 'aria-label': `Ausführung: ${name}`, onclick: () => sheet({ titel: name, inhalt: ausfuehrungInhalt(uebungsinfo(S.state, uebung), name) }) }, symbol('info'));
}
