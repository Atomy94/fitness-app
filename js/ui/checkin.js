// Bildschirm "Wochen-Check-in" (#checkin, Unterreiter von „Fortschritt“): Wochenwerte ansehen, ergänzen, für Claude kopieren.

import { S, heuteIso, neu, speichern, meldung } from '../store.js';
import { h, karte, textFeld, kopiere, marke } from './dom.js';
import { schickenKnopf } from './schicken.js';
import { wochenWerte, checkinZeilen, checkinText } from '../core/checkin.js';
import { de, deKurz, montag, plusTage } from '../core/datum.js';

const blur = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };

let ciWoche = null;

export function checkinScreen() {
  const d = heuteIso();
  if (!ciWoche) ciWoche = montag(d);
  const w = wochenWerte(S.state, ciWoche, d);
  const frei = S.state.checkins[ciWoche] || (S.state.checkins[ciWoche] = {});
  const merke = (feld) => (v) => { frei[feld] = v; speichern('checkins'); };
  const wt = w.wertung;
  const wochenText = () => `${S.modus === 'demo' ? 'ACHTUNG: erfundene Testdaten, nicht auswerten.\n' : ''}${checkinText(wochenWerte(S.state, ciWoche, d), S.state.checkins[ciWoche])}`;
  const knoten = h('div', null,
    h('div', { class: 'zeile abstand-u' },
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': 'Vorwoche', onclick: () => { ciWoche = plusTage(ciWoche, -7); neu(); } }, '‹'),
      h('b', { class: 'wachs mitte' }, `KW ${w.kw} · ${deKurz(w.montag)}–${de(w.sonntag)}`),
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': 'Folgewoche', disabled: plusTage(ciWoche, 7) > d, onclick: () => { ciWoche = plusTage(ciWoche, 7); neu(); } }, '›'),
    ),
    w.minimal ? h('div', { class: 'hinweis ruhig' }, h('b', null, 'Minimalversion aktiv'), h('small', null, 'Erfolg in dieser Woche: Gewicht und Bauchumfang halten.')) : null,
    karte('Werte der Woche (Mo–So)',
      h('ul', { class: 'liste' }, checkinZeilen(w).map(([name, wert]) => h('li', null, h('span', { class: 'wachs' }, name), h('b', { class: 'rechtsb schmalwert' }, wert)))),
      h('p', { class: 'abstand' }, 'Kalorien-Wochenschnitt: ', wt.kcalSchnitt === null ? '–' : marke(wt.kcalSchnittStatus)),
    ),
    karte('Deine Angaben',
      textFeld({ label: 'Verdauung / Sättigung', wert: frei.verdauung, mehrzeilig: true, onChange: merke('verdauung') }),
      textFeld({ label: 'Besonderheiten', wert: frei.besonderheiten, mehrzeilig: true, onChange: merke('besonderheiten') }),
      schickenKnopf(wochenText),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => {
        blur();
        const ok = await kopiere(wochenText());
        meldung(ok ? 'Check-in kopiert – jetzt in Claude einfügen' : 'Kopieren nicht möglich');
      } }, 'Für Claude kopieren'),
    ),
  );
  return { titel: 'Fortschritt', knoten };
}
