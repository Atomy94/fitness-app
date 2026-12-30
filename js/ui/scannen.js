// Fenster „Barcode scannen“: Kamera → eigene Liste → Open Food Facts → Bestätigungsseite. Ausweichweg: Nummer eintippen.
// Ergebnis ist immer ein gespeichertes Lebensmittel: onLebensmittel(lebensmittel).

import { S, speichern, meldung } from '../store.js';
import { h } from './dom.js';
import { sheet } from './bausteine.js';
import { symbol } from './symbole.js';
import { lebensmittelFormular } from './lebensmittel.js';
import { neuesLebensmittel, fehlendeWerte, WERTE_100G } from '../core/lebensmittel.js';
import { barcodeNorm, findeBarcode, holeProdukt, merke, vergiss, gemerkte } from '../core/barcode.js';
import { starteScanner, kameraFehler } from '../scanner.js';
import { VERSION } from '../version.js';

export const scanKnopf = (onclick) => h('button', { type: 'button', class: 'knopf scanknopf abstand-u', 'aria-label': 'Barcode scannen', onclick }, symbol('barcode'));

/** Liste der gemerkten Barcodes; onWahl(code) schlägt nach. null, wenn keine da sind. */
export function gemerkteListe(onWahl, danach) {
  const liste = gemerkte(S.state.einstellungen);
  if (!liste.length) return null;
  return h('div', { class: 'abstand' }, h('h2', { class: 'abschnitt' }, 'Gemerkte Barcodes'),
    h('ul', { class: 'liste' }, liste.map((c) => h('li', null, h('span', { class: 'wachs' }, c),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => onWahl(c) }, 'Nachschlagen'),
      h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': `Barcode ${c} vergessen`, onclick: () => { vergiss(S.state.einstellungen, c); speichern('einstellungen'); danach(); } }, '✕')))));
}

/** Bestätigungsseite für Scan und Online-Suche: Erst „Speichern“ legt das Produkt an. text: eigener Hinweis statt „Gefunden …“ */
export function bestaetigung(vorgabe, { text = null, regel = null, fertig }) {
  const l = neuesLebensmittel(vorgabe);
  const fehlt = fehlendeWerte(l).length;
  const auf0 = regel ? regel.felder.map((f) => WERTE_100G.find(([x]) => x === f)[1].replace('davon ', '')) : [];
  return [
    h('div', { class: 'hinweis info' }, text ? 'Neues Lebensmittel' : 'Bitte mit der Packung vergleichen',
      h('small', null, text || `Gefunden bei Open Food Facts.${fehlt ? ` ${fehlt === 1 ? 'Ein Wert fehlt und ist' : `${fehlt} Werte fehlen und sind`} rot markiert.` : ''}${auf0.length ? ` Nicht angegeben und deshalb auf 0 gesetzt (${regel.art === 'oel' ? 'Öl' : 'tierisches Produkt'}): ${auf0.join(', ')}.` : ''}`)),
    lebensmittelFormular(l, fertig, { fehlendeZeigen: true })];
}

/** code: gleich diesen Barcode nachschlagen, ohne Kamera. */
export function scannen({ onLebensmittel, code: startCode = null }) {
  const inhalt = h('div');
  let abbruch = new AbortController();
  let zu = false;
  let ansicht = '';
  const kameraAus = () => abbruch.abort();
  const zeige = (name, ...kinder) => { kameraAus(); ansicht = name; inhalt.replaceChildren(...kinder.filter(Boolean)); };

  const fertig = (l) => { fenster.zu(); onLebensmittel(l); };

  function kamera() {
    zeige('kamera');
    abbruch = new AbortController();
    const meiner = abbruch;
    // Attribute für iOS: ohne playsinline und muted öffnet Safari den Vollbild-Player
    const video = h('video', { playsinline: '', muted: '', autoplay: '', 'aria-label': 'Kamerabild' });
    video.muted = true;
    const rahmen = h('div', { class: 'scanner' }, video, h('div', { class: 'zielrahmen', 'aria-hidden': 'true' }));
    const unten = h('p', { class: 'klein mitte abstand-s' }, 'Strichcode in den Rahmen halten, etwa 15–20 cm Abstand.');
    const lichtPlatz = h('div');
    const scheitert = (name) => {
      if (zu || meiner !== abbruch || name === 'Abgebrochen') return;
      kameraAus();
      rahmen.replaceWith(h('div', { class: 'hinweis warn' }, 'Kamera startet nicht', h('small', null, `${kameraFehler(name)} Oder tippe unten die Nummer ein, die unter dem Strichcode steht.`)));
      unten.replaceWith(h('button', { type: 'button', class: 'knopf breit abstand', onclick: kamera }, 'Kamera erneut versuchen'));
      lichtPlatz.replaceChildren();
    };
    starteScanner(video, { abbruch: meiner.signal, onFehler: scheitert, onCode: (c) => { if (!zu && meiner === abbruch) nachschlagen(c); } }).then(({ licht }) => {
      if (!licht || meiner.signal.aborted) return;
      let an = false;
      const knopf = h('button', { type: 'button', class: 'knopf schmal breit abstand-u', onclick: async () => {
        try { await licht(!an); an = !an; knopf.textContent = an ? 'Taschenlampe aus' : 'Taschenlampe an'; } catch { meldung('Die Taschenlampe lässt sich gerade nicht schalten.'); }
      } }, 'Taschenlampe an');
      lichtPlatz.replaceChildren(knopf);
    }, (e) => scheitert(e.name));

    const falsch = h('p', { class: 'klein', role: 'alert' });
    const feld = h('input', { type: 'search', name: 'barcodesuche', inputmode: 'numeric', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'z. B. 13 Ziffern', 'aria-label': 'Barcode-Nummer', onkeydown: (e) => { if (e.key === 'Enter') suche(); } });
    const suche = () => {
      const c = barcodeNorm(feld.value);
      feld.classList.toggle('falsch', !c);
      if (c) nachschlagen(c); else falsch.textContent = 'Diese Nummer stimmt nicht. Bitte alle Ziffern unter dem Strichcode prüfen (8, 12 oder 13 Stück).';
    };
    inhalt.replaceChildren(rahmen, unten, lichtPlatz,
      h('div', { class: 'gruppe' }, h('b', null, 'Nummer eintippen'),
        h('div', { class: 'zeile abstand-s' }, h('div', { class: 'wachs' }, feld), h('button', { type: 'button', class: 'knopf', onclick: suche }, 'Suchen')), falsch),
      gemerkteListe(nachschlagen, kamera) || '');
  }

  async function nachschlagen(code) {
    const da = findeBarcode(S.state.lebensmittel, code);
    if (da) { vergiss(S.state.einstellungen, code); speichern('einstellungen'); fertig(da); return; }
    zeige('suche', h('p', { class: 'leer', role: 'status' }, `Suche ${code} bei Open Food Facts …`));
    const r = await holeProdukt(code, { fetch: window.fetch.bind(window), version: VERSION, kontakt: S.state.einstellungen.offKontakt });
    if (zu || ansicht !== 'suche') return;
    if (r.art === 'gefunden') formular(r.produkt, null, r.regel);
    else if (r.art === 'unbekannt') formular({ barcode: code }, 'Open Food Facts kennt diesen Barcode nicht. Trag Name und Werte von der Packung ein.');
    else {
      merke(S.state.einstellungen, code);
      speichern('einstellungen');
      zeige('gemerkt',
        h('div', { class: 'hinweis warn' }, r.art === 'offline' ? 'Kein Internet' : 'Open Food Facts antwortet gerade nicht', h('small', null, `Der Barcode ${code} ist gemerkt. Du findest ihn später hier und unter „Lebensmittel“. Gespeicherte Produkte funktionieren auch ohne Internet.`)),
        h('button', { type: 'button', class: 'knopf haupt breit abstand', onclick: () => nachschlagen(code) }, 'Erneut versuchen'),
        h('button', { type: 'button', class: 'knopf breit abstand-s', onclick: () => formular({ barcode: code }, 'Trag Name und Werte von der Packung ein.') }, 'Selbst eintragen'),
        h('button', { type: 'button', class: 'knopf breit abstand-s', onclick: kamera }, 'Anderen Barcode scannen'));
    }
  }

  function formular(vorgabe, text, regel = null) {
    zeige('formular', ...bestaetigung(vorgabe, { text, regel, fertig }),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: kamera }, 'Verwerfen und neu scannen'));
  }

  // Beim Verlassen der App sofort aus; bei der Rückkehr neu starten
  const sichtbarkeit = () => {
    if (ansicht !== 'kamera') return;
    if (document.hidden) kameraAus(); else kamera();
  };
  document.addEventListener('visibilitychange', sichtbarkeit);
  const fenster = sheet({ titel: 'Barcode scannen', inhalt, beimSchliessen: () => { zu = true; kameraAus(); document.removeEventListener('visibilitychange', sichtbarkeit); }, beimZugehen: kameraAus });
  if (startCode) nachschlagen(startCode); else kamera();
}
