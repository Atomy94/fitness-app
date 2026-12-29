// Muskelkarte: Körper von vorne und hinten, trainierte Muskeln eingefärbt. Gedacht für das Fenster „Ausführung“.

import { h, s } from './dom.js';
import { KOERPER, ANSICHTEN, BAUCHLINIEN, muskelRolle, muskelBeschreibung } from '../core/muskelflaechen.js';

/** Karte zu einer Übungsinfo oder null, wenn keine Muskeln eingetragen sind. */
export function muskelKarte(info) {
  const text = info ? muskelBeschreibung(info) : '';
  if (!text) return null;
  // Eine Hälfte zeichnen, die andere spiegeln
  const figur = ({ name, muskeln }, i) => {
    const haelfte = (spiegel) => s('g', { transform: `translate(${80 + i * 170} 0)${spiegel ? ' scale(-1 1)' : ''}` },
      s('path', { d: KOERPER, class: 'mk-koerper' }),
      Object.entries(muskeln).map(([m, d]) => s('path', { d, class: `mk-muskel ${muskelRolle(info, m) || ''}`.trim(), 'data-muskel': m })),
      name === 'Vorne' ? s('path', { d: BAUCHLINIEN, class: 'mk-linie' }) : null);
    return s('g', null, haelfte(false), haelfte(true), s('text', { x: 80 + i * 170, y: 418, class: 'mk-name' }, name));
  };
  const probe = (rolle, name) => h('span', null, h('i', { class: `mk-probe ${rolle}` }), name);
  return h('figure', { class: 'muskelkarte' },
    s('svg', { viewBox: '0 0 330 424', role: 'img', 'aria-label': text }, ANSICHTEN.map(figur)),
    h('figcaption', { class: 'legende', 'aria-hidden': 'true' },
      info.muskeln_haupt.length ? probe('haupt', 'Hauptmuskeln') : null,
      info.muskeln_hilf.length ? probe('hilf', 'Hilfsmuskeln') : null));
}
