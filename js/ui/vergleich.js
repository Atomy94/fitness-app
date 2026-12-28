// Parallelbetrieb mit Yazio: Ernährungsquelle wählen und Werte vergleichen. Adresse: #mehr/vergleich

import { S, heuteIso, neu, meldung, speichern } from '../store.js';
import { h, karte, marke, datumFeld } from './dom.js';
import { sheet, listenZeile } from './bausteine.js';
import { WERTE_100G } from '../core/lebensmittel.js';
import { QUELLEN_WAHL, quelleWahl, setzeQuelle } from '../core/essen.js';
import { vergleich } from '../core/vergleich.js';
import { fmt } from '../core/zahl.js';
import { de, deMitTag } from '../core/datum.js';

/** Einstellung „Ernährungsquelle“ (gilt ab heute; vergangene Tage behalten ihre Quelle). */
export function quelleKarte() {
  const e = S.state.einstellungen;
  const aktiv = quelleWahl(e, heuteIso());
  return karte('Ernährungsquelle',
    h('p', { class: 'klein' }, 'Welche Werte zählen für Bewertung, Check-in und Claude? Gilt ab heute, vergangene Tage bleiben, wie sie sind.'),
    h('div', { class: 'liste', role: 'group', 'aria-label': 'Ernährungsquelle' }, Object.entries(QUELLEN_WAHL).map(([k, [name, text]]) => {
      const z = listenZeile({ titel: name, unter: text, rechts: k === aktiv ? marke('gruen', 'gewählt') : null, onclick: () => {
        if (k === aktiv) return;
        setzeQuelle(e, k, heuteIso()); speichern('einstellungen'); meldung(`Ernährungsquelle: ${name}`); neu();
      } });
      z.setAttribute('aria-pressed', String(k === aktiv));
      return z;
    })));
}

const FELDER = WERTE_100G.map(([f, name, einheit, st]) => [f, name.replace('davon gesättigt', 'gesättigt').replace('davon ', ''), einheit, st]);
const diffText = (n, st) => (n === null ? '–' : `${n > 0 ? '+' : ''}${fmt(n, st)}`);
const wert = (n, st) => (n === null ? '–' : fmt(n, st));

const zeitenText = (t) => [
  t.zeiten.map((z) => `${z.zeit}${z.anzahl > 1 ? ` (${z.anzahl}×)` : ''}`).join(', '),
  t.nachgetragen ? `${t.nachgetragen} an einem anderen Tag eingetragen` : '',
  t.vonClaude ? `${t.vonClaude} von Claude importiert` : '',
].filter(Boolean).join(' · ');
const anzahlText = (n) => (n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}` : 'keine Einträge');

function tagFenster(t) {
  sheet({ titel: deMitTag(t.datum), inhalt: [
    h('table', { class: 'tabelle' },
      h('thead', null, h('tr', null, h('th', null, 'Wert'), h('th', { class: 'r' }, 'Yazio'), h('th', { class: 'r' }, 'App'), h('th', { class: 'r' }, 'Differenz'))),
      h('tbody', null, FELDER.map(([f, name, einheit, st]) => { const x = t.felder[f]; return h('tr', null, h('td', null, name, h('span', { class: 'klein' }, ` ${einheit}`)), h('td', { class: 'r' }, wert(x.yazio, st)), h('td', { class: 'r' }, x.mindestens ? h('span', { class: 'klein' }, 'mind. ') : null, wert(x.app, st)), h('td', { class: 'r fett' }, diffText(x.diff, st))); }))),
    h('p', { class: 'klein abstand' }, `${anzahlText(t.anzahl)}${t.anzahl ? `: ${zeitenText(t)}` : ''}`),
    h('p', { class: 'klein abstand-s' }, `Für diesen Tag zählt: ${t.quelle === 'app' ? 'App' : 'Yazio'}. Differenz = App minus Yazio.`),
    h('a', { class: 'knopf breit abstand', href: `#essen/${t.datum}` }, 'Mahlzeiten ansehen')] });
}

export function vergleichScreen() {
  const v = vergleich(S.state, heuteIso(), S.state.einstellungen.vergleichAb);
  const tagZeile = (t) => {
    const k = t.felder.kcal;
    return listenZeile({ titel: `${deMitTag(t.datum)}${t.datum === heuteIso() ? ' (läuft noch)' : ''}`,
      unter: h('span', null, `Yazio ${wert(k.yazio, 0)} · App ${k.mindestens ? 'mind. ' : ''}${wert(k.app, 0)} kcal`, h('br'), `${anzahlText(t.anzahl)}${t.zeiten.length ? ` · ${t.zeiten[0].zeit}${t.zeiten.length > 1 ? `–${t.zeiten.at(-1).zeit}` : ''} Uhr` : ''}`),
      rechts: k.diff === null ? null : h('b', null, `${diffText(k.diff, 0)} kcal`), onclick: () => tagFenster(t) });
  };
  return { titel: 'Yazio und App', zurueck: 'mehr', knoten: h('div', null,
    quelleKarte(),
    !v.von ? karte('Vergleich', h('p', { class: 'leer' }, 'Noch keine eigenen Einträge. Sobald du Essen einträgst und die Yazio-Werte importiert sind, steht hier der Vergleich.')) : [
      karte('Durchschnittliche Abweichung',
        datumFeld({ label: 'Vergleichen ab', wert: v.von, onChange: (d) => { S.state.einstellungen.vergleichAb = d; speichern('einstellungen'); neu(); } }),
        h('table', { class: 'tabelle' },
          h('thead', null, h('tr', null, h('th', null, 'App minus Yazio'), h('th', { class: 'r' }, 'im Schnitt'), h('th', { class: 'r' }, 'Abstand'), h('th', { class: 'r' }, 'Tage'))),
          h('tbody', null, FELDER.map(([f, name, einheit, st]) => { const x = v.schnitt[f]; return h('tr', null, h('td', null, name), h('td', { class: 'r fett' }, x.diff === null ? '–' : `${diffText(x.diff, st)} ${einheit}`), h('td', { class: 'r' }, wert(x.betrag, st)), h('td', { class: 'r' }, String(x.tage))); }))),
        h('p', { class: 'klein abstand' }, '„Im Schnitt“ rechnet mehr und weniger gegeneinander auf, „Abstand“ zählt jede Abweichung. Gezählt werden abgeschlossene Tage mit beiden Werten, ohne „mind.“-Werte.')),
      karte('Klappt es im Alltag?', h('p', null, v.fertigeTage ? `An ${v.tageMitEintrag} von ${v.fertigeTage} ${v.fertigeTage === 1 ? 'Tag' : 'Tagen'} eingetragen${v.tageMitEintrag ? `, im Schnitt ${fmt(v.eintraegeSchnitt, 1)} Einträge` : ''}.` : 'Ab morgen steht hier, an wie vielen Tagen du eingetragen hast.'), h('p', { class: 'klein abstand-s' }, `Seit ${de(v.von)}, ohne heute. Die Uhrzeiten siehst du beim Antippen eines Tages.`)),
      karte('Tage', h('div', { class: 'liste' }, v.tage.map(tagZeile))),
    ],
  ) };
}
