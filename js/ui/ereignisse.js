// Karte „Ereignisse“ (Mehr → Einstellungen): anlegen, bearbeiten, löschen. Sie markieren nur die Graphen.

import { S, heuteIso, neu, speichern, meldung } from '../store.js';
import { h, karte, textFeld, datumFeld } from './dom.js';
import { bestaetige, plusKnopf, sheet, listenZeile } from './bausteine.js';
import { neueId } from '../core/state.js';
import { zeitraumText } from '../core/modus.js';
import { EREIGNIS_ARTEN, EREIGNIS_FARBEN, ereignisListe, ereignisFehler, phasen } from '../core/ereignisse.js';

const sichere = () => { speichern('ereignisse'); neu(); };
const auswahl = (label, werte, wert, onChange) => h('label', { class: 'feld' }, h('span', null, label),
  h('select', { onchange: (ev) => onChange(ev.target.value) }, werte.map(([k, name]) => h('option', { value: k, selected: k === wert }, name))));

function formular(vorhanden) {
  const f = vorhanden ? { ...vorhanden } : { von: heuteIso(), bis: heuteIso(), art: 'feiertage', name: '' };
  const hinweis = h('p', { class: 'klein abstand-u' });
  const zeigeHinweis = () => { hinweis.textContent = f.art === 'urlaub' || f.art === 'minimal'
    ? 'Das markiert nur die Graphen. Damit auch die Ziele und der Wochenplan wechseln, trage den Zeitraum unter Mehr → Modus ein; er erscheint dann von selbst in den Graphen.'
    : 'Das markiert nur die Graphen. Ziele und Bewertung bleiben gleich.'; };
  zeigeHinweis();
  const fenster = sheet({ titel: vorhanden ? 'Ereignis bearbeiten' : 'Ereignis anlegen', inhalt: [
    textFeld({ label: 'Name', platzhalter: 'z. B. Weihnachten', wert: f.name, onChange: (v) => { f.name = v; } }),
    auswahl('Art', Object.entries(EREIGNIS_ARTEN).map(([k, a]) => [k, a.name]), f.art, (v) => { f.art = v; zeigeHinweis(); }),
    h('div', { class: 'raster2' },
      datumFeld({ label: 'Von (inklusive)', wert: f.von, onChange: (v) => { f.von = v; } }),
      datumFeld({ label: 'Bis (inklusive)', wert: f.bis, onChange: (v) => { f.bis = v; } })),
    auswahl('Farbe', [['', 'Automatisch (nach Art)'], ...Object.entries(EREIGNIS_FARBEN)], f.farbe || '', (v) => { if (v) f.farbe = v; else delete f.farbe; }),
    hinweis,
    h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      const fehler = ereignisFehler(f);
      if (fehler) { meldung(fehler); return; }
      const liste = S.state.ereignisse || (S.state.ereignisse = []);
      if (vorhanden) S.state.ereignisse = liste.map((e) => (e.id === f.id ? f : e));
      else liste.push({ id: neueId(), ...f });
      meldung('Ereignis gespeichert');
      fenster.zu();
      sichere();
    } }, 'Speichern'),
    vorhanden ? h('button', { type: 'button', class: 'knopf gefahr breit abstand', onclick: async () => {
      if (!await bestaetige(`„${f.name}“ löschen? Die Markierung verschwindet aus den Graphen, deine Werte bleiben.`, 'Löschen')) return;
      S.state.ereignisse = S.state.ereignisse.filter((e) => e.id !== f.id);
      fenster.zu();
      sichere();
    } }, 'Ereignis löschen') : null,
  ] });
}

export function ereignisKarte() {
  const eigene = ereignisListe(S.state).reverse();
  const modi = phasen(S.state, heuteIso()).filter((p) => p.quelle === 'modus').reverse();
  const punkt = (p) => h('i', { class: `phasenpunkt ph-${p.farbe || EREIGNIS_ARTEN[p.art].farbe}` });
  return karte('Ereignisse',
    h('p', { class: 'klein' }, 'Erscheinen als blasse Flächen in allen Verlaufs-Graphen, damit du Schwankungen einordnen kannst. Urlaubsmodus und Minimalversion sind automatisch dabei.'),
    eigene.length ? h('div', { class: 'liste abstand' }, eigene.map((e) => listenZeile({ titel: e.name, unter: `${EREIGNIS_ARTEN[e.art].name} · ${zeitraumText(e)}`, rechts: punkt(e), onclick: () => formular(e) }))) : h('p', { class: 'klein abstand' }, 'Noch kein Ereignis eingetragen.'),
    h('div', { class: 'abstand' }, plusKnopf('Ereignis anlegen', () => formular(null))),
    modi.length ? [h('h3', { class: 'abstand' }, 'Automatisch aus dem Modus'),
      h('ul', { class: 'liste' }, modi.map((p) => listenZeile({ titel: p.name, unter: p.offen ? zeitraumText({ von: p.von }) : zeitraumText(p), rechts: punkt(p) })))] : null,
  );
}
