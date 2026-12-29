// Kraft-Index: Karte im Unterreiter „Trends“ und Pflege der Zuordnung (#mehr/kraftindex).

import { S, heuteIso, neu, speichern, meldung } from '../store.js';
import { h, karte, diagramm, zahlFeld } from './dom.js';
import { sheet, listenZeile } from './bausteine.js';
import { fmt } from '../core/zahl.js';
import { deKurz, kw, plusTage } from '../core/datum.js';
import { uebungsSchluessel } from '../core/state.js';
import { bandReihe } from '../core/band.js';
import { kraftIndex, nichtZugeordnet, saetzeOhneBand, MIN_EINHEITEN, MIN_FAMILIEN } from '../core/kraftindex.js';

let woche = null; // angetippte Woche
let familie = null; // aufgeklappte Familie

const wochenName = (mo) => `KW ${kw(mo)} (${deKurz(mo)}–${deKurz(plusTage(mo, 6))})`;
const zahl = (n) => fmt(Math.round(n));

function wochenTafel(w) {
  return h('div', { class: 'abstand' },
    h('div', { class: 'zeile' }, h('strong', { class: 'wachs' }, wochenName(w.woche)), h('b', null, zahl(w.index))),
    h('p', { class: 'klein' }, `${w.einheiten} ${w.einheiten === 1 ? 'Krafteinheit' : 'Krafteinheiten'}${w.laeuft ? ' · Woche läuft noch' : ''}${w.wenigDaten ? ' · wenig Daten' : ''}`),
    h('table', { class: 'tabelle abstand' },
      h('thead', null, h('tr', null, h('th', null, 'Bester Satz'), h('th', { class: 'r' }, 'Index'))),
      h('tbody', null, Object.entries(w.familien).map(([f, x]) => h('tr', null, h('td', null, h('b', null, f), h('div', { class: 'klein' }, `${x.uebung}: ${x.text}`)), h('td', { class: 'r' }, zahl(x.index)))))));
}

/** Graph über die Wochen; Wochen mit wenig Daten nur als hohler Punkt ohne Linie. wert(w) = Zahl der Woche */
function graph(wochen, wert, tafel, name) {
  const p = (w) => ({ x: w.woche, y: wert(w), vorlaeufig: w.wenigDaten || w.laeuft, zusatz: w.laeuft ? 'läuft noch' : '' });
  const fest = wochen.filter((w) => !w.wenigDaten), wenig = wochen.filter((w) => w.wenigDaten);
  return diagramm({ wochen: true, hoehe: 180,
    serien: [{ name: fest.length ? name : '', klasse: 'c1', punkte: fest.map(p), dick: 3, radius: 4 },
      { name: wenig.length ? 'wenig Daten' : '', klasse: 'cg', punkte: wenig.map(p), linie: false, radius: 4 }],
    hLinien: [{ y: 100, text: 'Basis 100' }],
    xMarken: wochen.map((w) => ({ x: w.woche, text: `KW ${kw(w.woche)}` })),
    ...(tafel ? { gewaehlt: woche, antippen: (x) => { woche = x; tafel.replaceChildren(wochenTafel(wochen.find((w) => w.woche === x))); } } : {}) });
}

export function kraftIndexKarte({ von }) {
  const alle = kraftIndex(S.state, heuteIso()).filter((w) => w.index !== null);
  const wochen = alle.filter((w) => plusTage(w.woche, 6) >= von);
  const link = h('a', { class: 'knopf schmal abstand', href: '#mehr/kraftindex' }, 'Zuordnung und Faktoren');
  if (!wochen.length) return karte('Kraft-Index', h('p', { class: 'leer' }, 'Noch kein Krafttraining in diesem Zeitraum'), link);
  const offen = nichtZugeordnet(S.state), ohneBand = saetzeOhneBand(S.state);
  if (!wochen.some((w) => w.woche === woche)) woche = null;
  const tafel = h('div', { 'aria-live': 'polite' }, woche ? wochenTafel(wochen.find((w) => w.woche === woche)) : h('p', { class: 'klein abstand' }, 'Tippe auf einen Punkt, um die Woche im Einzelnen zu sehen.'));
  const letzte = [...wochen].reverse().find((w) => !w.wenigDaten) || wochen.at(-1);
  const familien = ((S.state.einstellungen.kraftIndex || {}).familien || []).filter((f) => wochen.some((w) => w.familien[f]));
  return karte('Kraft-Index',
    h('div', { class: 'zeile' }, h('div', { class: 'wachs' }, h('div', { class: 'titelzahl' }, zahl(letzte.index)), h('div', { class: 'klein' }, `${wochenName(letzte.woche)}${letzte.wenigDaten ? ' · wenig Daten' : ''}`)),
      h('div', { class: 'klein rechtsb' }, '100 = deine ersten', h('br'), '2 Wochen')),
    h('div', { class: 'abstand' }, graph(wochen, (w) => w.index, tafel, 'Kraft-Index')),
    tafel,
    h('h3', { class: 'abstand' }, 'Übungsfamilien'),
    h('div', { class: 'liste' }, familien.flatMap((f) => {
      const mit = wochen.filter((w) => w.familien[f]);
      const x = mit.at(-1);
      const auf = familie === f;
      return [listenZeile({ titel: f, unter: `${x.familien[f].uebung}: ${x.familien[f].text} · KW ${kw(x.woche)}`, rechts: h('b', null, zahl(x.familien[f].index)), onclick: () => { familie = auf ? null : f; neu(); } }),
        auf ? h('div', { class: 'abstand' }, graph(mit.map((w) => ({ ...w, wenigDaten: false })), (w) => w.familien[f].index, null, f)) : null];
    })),
    h('p', { class: 'klein abstand' }, `Pro Familie zählt der beste Satz der Woche. Neue Geräte starten auf dem Stand, den die Familie gerade hat. Hohle Punkte: Woche läuft noch oder „wenig Daten“ (unter ${MIN_EINHEITEN} Krafteinheiten oder unter ${MIN_FAMILIEN} Familien).`),
    offen.length ? h('p', { class: 'klein abstand' }, `Noch keiner Familie zugeordnet: ${offen.join(', ')}.`) : null,
    ohneBand.length ? h('p', { class: 'klein abstand' }, `Ohne eingetragenes Band nicht gezählt: ${ohneBand.map((x) => `${x.uebung} ${deKurz(x.datum)}`).join(', ')}.`) : null,
    link);
}

// ---------- Pflege ----------

function uebungFenster(name) {
  const k = S.state.einstellungen.kraftIndex;
  const alt = k.uebungen.find((u) => uebungsSchluessel(u.name) === uebungsSchluessel(name));
  const f = { name, familie: null, gruppe: null, faktor: 1, ...alt };
  // Auswahl: „Familie · Gruppe“, dazu je Familie „eigenes Gerät“
  const ziele = [['', 'Zählt nicht']];
  for (const fam of k.familien) {
    const gruppen = [...k.uebungen.filter((u) => u.familie === fam && u !== alt).map((u) => u.gruppe), ...(alt && alt.familie === fam ? [alt.gruppe] : [])];
    for (const g of [...new Set(gruppen)]) ziele.push([JSON.stringify([fam, g]), `${fam} · wie ${g}`]);
    if (!gruppen.includes(name)) ziele.push([JSON.stringify([fam, name]), `${fam} · eigenes Gerät`]);
  }
  const wert = f.familie ? JSON.stringify([f.familie, f.gruppe]) : '';
  const haken = (feld, text) => h('label', { class: 'hakenzeile' }, h('span', { class: 'wachs' }, text), h('input', { type: 'checkbox', checked: !!f[feld], onchange: (ev) => { if (ev.target.checked) f[feld] = true; else delete f[feld]; } }));
  const fenster = sheet({ titel: name, inhalt: [
    h('label', { class: 'feld' }, h('span', null, 'Familie und Vergleich'),
      h('select', { onchange: (ev) => { [f.familie, f.gruppe] = ev.target.value ? JSON.parse(ev.target.value) : [null, null]; } }, ziele.map(([v, t]) => h('option', { value: v, selected: v === wert }, t)))),
    zahlFeld({ label: 'Faktor (1 = normale Variante, höher = schwerer)', wert: f.faktor, min: 0.1, max: 10, stellen: 2, onChange: (v) => { f.faktor = v; } }),
    haken('doppelt', 'Gewicht zählt doppelt (eine Hantel, einarmig)'),
    haken('band', 'Mit Widerstandsband (Bandfaktor zählt)'),
    h('p', { class: 'klein abstand-u' }, 'Direkt verglichen werden nur Übungen am gleichen Gerät. „Eigenes Gerät“ startet auf dem Stand, den die Familie gerade hat. Änderungen gelten auch rückwirkend.'),
    h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (!(f.faktor > 0)) { meldung('Bitte einen Faktor eintragen, z. B. 1,15.'); return; }
      if (alt) Object.assign(k, { uebungen: k.uebungen.map((u) => (u === alt ? f : u)) }); else k.uebungen.push(f);
      speichern('einstellungen');
      meldung('Zuordnung gespeichert');
      fenster.zu();
      neu();
    } }, 'Speichern'),
  ] });
}

export function kraftIndexScreen() {
  const e = S.state.einstellungen;
  const k = e.kraftIndex;
  const offen = nichtZugeordnet(S.state);
  const zeile = (u) => listenZeile({ titel: u.name, unter: u.familie ? `wie ${u.gruppe}${u.doppelt ? ' · Gewicht doppelt' : ''}${u.band ? ' · mit Band' : ''}` : 'zählt nicht', rechts: u.familie ? h('b', null, `× ${fmt(u.faktor, 2)}`) : null, onclick: () => uebungFenster(u.name) });
  return { titel: 'Kraft-Index', zurueck: 'mehr/einstellungen', knoten: h('div', null,
    offen.length ? karte('Noch nicht zugeordnet', h('p', { class: 'klein' }, 'Diese Übungen zählen erst mit, wenn du sie einer Familie zuordnest.'),
      h('div', { class: 'liste' }, offen.map((n) => listenZeile({ titel: n, rechts: h('span', { class: 'pfeil' }, '›'), onclick: () => uebungFenster(n) })))) : null,
    k.familien.map((f) => karte(f, h('div', { class: 'liste' }, k.uebungen.filter((u) => u.familie === f).sort((a, b) => k.uebungen.findIndex((x) => x.gruppe === a.gruppe) - k.uebungen.findIndex((x) => x.gruppe === b.gruppe)).map(zeile)))),
    karte('Zählt nicht', h('div', { class: 'liste' }, k.uebungen.filter((u) => !u.familie).map(zeile))),
    karte('Bandfaktoren', h('p', { class: 'klein' }, 'Weniger Hilfe = höherer Faktor. Wiederholungen mit Band werden damit malgenommen. Die Bänder selbst pflegst du unter Mehr → Einstellungen → Bänder.'),
      h('div', { class: 'raster2' }, bandReihe(e).map((b) => {
        const key = Object.keys(k.bandFaktoren).find((x) => x.toLowerCase() === b.toLowerCase()) || b;
        return zahlFeld({ label: b, wert: k.bandFaktoren[key] ?? null, min: 0.1, max: 10, stellen: 2, platzhalter: 'fehlt', onChange: (v) => { if (v === null) delete k.bandFaktoren[key]; else k.bandFaktoren[key] = v; speichern('einstellungen'); } });
      }))),
  ) };
}
