// Vorschau eines Claude-Imports (alter Wert → neuer Wert) mit "Übernehmen".
// Wird vom Einfüge-Import (Mehr → Import) und vom Dropbox-Eingang benutzt.

import { h } from './dom.js';
import { verarbeite, FELD_NAMEN } from '../core/import.js';
import { fmt } from '../core/zahl.js';
import { dauerText } from '../core/schlaf.js';

const ART_TEXT = { neu: 'neu', aenderung: 'wird geändert', ersetzt: 'wird ersetzt', gleich: 'unverändert', uebersprungen: 'wird übersprungen' };
const ART_STATUS = { neu: 'gruen', aenderung: 'gelb', ersetzt: 'gelb', gleich: 'grau', uebersprungen: 'grau' };
export const wertText = (v, feld) => (feld === 'schlaf_h' ? dauerText(v) : v === null || v === undefined ? '–' : v === true ? 'ja' : v === false ? 'nein' : typeof v === 'number' ? fmt(v, 2) : String(v));

/** Zeile für einen Wert, den eine Auto-Datei nicht überschreibt. */
export const geschuetztZeile = (x) => h('div', { class: 'klein' }, `${FELD_NAMEN[x.feld] || x.feld}: ${wertText(x.wert, x.feld)} bleibt (von Hand eingetragen), ${wertText(x.import, x.feld)} aus dem Import wird nicht übernommen`);

/** Zeile für einen unglaubwürdigen Wert (z. B. Salz). Nur ein Hinweis, übernommen wird trotzdem. */
export const auffaelligZeile = (text) => h('div', { class: 'klein abstand-s' }, h('span', { class: 'marke s-gelb' }, 'bitte prüfen'), ` ${text}`);

/**
 * ergebnis: Rückgabe von leseImport(). ersetzen: { [index]: false } für abgewählte Trainings.
 * auto: Datei aus dem Kurzbefehl (import-auto-…), von Hand gesetzte Werte bleiben dann stehen.
 * onWahl(): neu zeichnen · onUebernehmen(neuerStand, anzahl) · onAbbrechen()
 */
export function vorschauKarte({ ergebnis: r, ersetzen, state, auto = false, titel = '', abbrechenText = 'Abbrechen', onWahl, onUebernehmen, onAbbrechen }) {
  const erg = r.ok ? verarbeite(state, r.eintraege, { ersetzen, auto }) : null;
  const fehler = r.ok ? erg.fehler : r.fehler;
  if (fehler.length) {
    return h('section', { class: 'karte' }, h('h2', null, `${titel ? titel + ': ' : ''}abgelehnt – nichts wurde gespeichert`),
      h('ul', { class: 'aufzaehlung' }, fehler.map((t) => h('li', null, t))),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: onAbbrechen }, abbrechenText));
  }
  const { state: neuerStand, posten } = erg;
  const wirksam = posten.filter((p) => p.art !== 'gleich' && p.art !== 'uebersprungen').length;
  return h('section', { class: 'karte' }, h('h2', null, `${titel ? titel + ' · ' : 'Vorschau: '}${posten.length} ${posten.length === 1 ? 'Eintrag' : 'Einträge'}, ${wirksam} mit Änderungen`),
    posten.map((p) => h('div', { class: 'vorschau-posten' },
      h('div', { class: 'zeile' }, h('b', { class: 'wachs' }, p.titel), h('span', { class: `marke s-${ART_STATUS[p.art]}` }, ART_TEXT[p.art])),
      p.felder.map((x) => h('div', { class: 'diff' }, `${FELD_NAMEN[x.feld] || x.feld}: `, x.alt === null || x.alt === undefined ? null : [h('s', null, wertText(x.alt, x.feld)), ' → '], h('b', null, wertText(x.neu, x.feld)))),
      (p.geschuetzt || []).map(geschuetztZeile),
      (p.auffaellig || []).map(auffaelligZeile),
      p.rueckfrage ? (() => {
        const haken = h('input', { type: 'checkbox', onchange: () => { ersetzen[p.index] = haken.checked; onWahl(); } });
        haken.checked = ersetzen[p.index] !== false;
        return h('label', { class: 'hakenzeile' }, haken, h('span', { class: 'wachs' }, 'Vorhandene Einheit ersetzen'));
      })() : null,
    )),
    r.hinweise.length ? h('div', { class: 'hinweis ruhig abstand' }, h('b', null, 'Hinweise'), r.hinweise.map((t) => h('small', null, t))) : null,
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf', onclick: onAbbrechen }, abbrechenText),
      h('button', { type: 'button', class: 'knopf haupt', disabled: wirksam === 0, onclick: () => onUebernehmen(neuerStand, wirksam) }, 'Übernehmen'),
    ),
  );
}
