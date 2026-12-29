// Fenster „Online suchen“: Textsuche bei Open Food Facts → Trefferliste → Bestätigungsseite (dieselbe wie beim Scannen).
// Gesucht wird nur beim Öffnen, also nach dem Tippen auf den Knopf. Gespeichert wird erst mit „Speichern“.

import { S } from '../store.js';
import { h } from './dom.js';
import { sheet } from './bausteine.js';
import { bestaetigung } from './scannen.js';
import { sucheOnline, holeProdukt, findeBarcode } from '../core/barcode.js';
import { fmt } from '../core/zahl.js';
import { VERSION } from '../version.js';

const zeiten = []; // letzte Suchanfragen, gegen das Limit von Open Food Facts
const HINWEIS = {
  leer: ['Nichts gefunden', 'Versuch es mit weniger oder anderen Wörtern, zum Beispiel „Skyr Natur“ statt des ganzen Namens.'],
  warten: ['Kurz warten', 'Es waren zu viele Suchen in kurzer Zeit. In einer Minute geht es weiter.'],
  offline: ['Keine Verbindung – später erneut versuchen', 'Deine eigenen Lebensmittel und Rezepte findest du auch ohne Internet.'],
  stoerung: ['Open Food Facts antwortet gerade nicht', 'Bitte später erneut versuchen.'],
};

/** onLebensmittel(l) bekommt ein gespeichertes Lebensmittel. */
export function onlineSuchen({ text, onLebensmittel }) {
  const inhalt = h('div');
  let zu = false;
  let vorgang = 0; // spätere Schritte machen Antworten auf frühere ungültig
  const zeige = (...kinder) => inhalt.replaceChildren(...kinder);
  const netz = () => ({ fetch: window.fetch.bind(window), version: VERSION, kontakt: S.state.einstellungen.offKontakt });
  const fertig = (l) => { fenster.zu(); onLebensmittel(l); };

  async function suchen() {
    const meiner = ++vorgang;
    zeige(h('p', { class: 'leer', role: 'status' }, `Suche „${text}“ bei Open Food Facts …`));
    const r = await sucheOnline(text, { ...netz(), zeiten });
    if (zu || meiner !== vorgang) return;
    if (r.art === 'gefunden') { liste(r.treffer); return; }
    const [titel, erklaerung] = HINWEIS[r.art];
    zeige(h('div', { class: `hinweis ${r.art === 'leer' ? 'info' : 'warn'}`, role: 'status' }, titel, h('small', null, erklaerung)),
      r.art === 'leer' ? '' : h('button', { type: 'button', class: 'knopf haupt breit abstand', onclick: suchen }, 'Erneut versuchen'));
  }

  function liste(treffer) {
    vorgang++;
    zeige(h('p', { class: 'klein abstand-u' }, `${treffer.length} Treffer für „${text}“, pro 100 g. Daten: Open Food Facts.`),
      h('ul', { class: 'liste' }, treffer.map((x) => h('li', { class: 'schnellzeile' },
        h('button', { type: 'button', class: 'wachs', onclick: () => waehle(x, treffer) },
          h('b', null, x.produkt.name),
          h('div', { class: 'klein' }, [x.marken, x.packung].filter(Boolean).join(' · ') || 'ohne Marke')),
        h('span', { class: 'klein' }, typeof x.produkt.kcal === 'number' ? `${fmt(x.produkt.kcal)} kcal` : 'kcal fehlt')))));
  }

  /** Schon gespeichert → direkt weiter. Sonst die vollständigen Produktdaten holen; klappt das nicht, gelten die aus der Suche. */
  async function waehle(x, treffer) {
    const code = x.produkt.barcode;
    const da = code && findeBarcode(S.state.lebensmittel, code);
    if (da) { fertig(da); return; }
    const meiner = ++vorgang;
    let produkt = x.produkt;
    let regel = null;
    if (code) {
      zeige(h('p', { class: 'leer', role: 'status' }, `Lade ${produkt.name} …`));
      const r = await holeProdukt(code, netz());
      if (zu || meiner !== vorgang) return;
      if (r.art === 'gefunden') regel = r.regel;
      if (r.art === 'gefunden') produkt = { ...r.produkt, name: r.produkt.name || produkt.name, marke: r.produkt.marke || produkt.marke };
    }
    zeige(...bestaetigung(produkt, { regel, fertig }), h('button', { type: 'button', class: 'knopf breit abstand', onclick: () => liste(treffer) }, 'Verwerfen und zurück zu den Treffern'));
  }

  const fenster = sheet({ titel: 'Online suchen', inhalt, beimSchliessen: () => { zu = true; } });
  suchen();
}
