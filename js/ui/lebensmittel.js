// Bildschirm "Lebensmittel": suchen, ansehen, anlegen, bearbeiten, löschen. Rezepte erscheinen in derselben Suche.
// Adressen: #lebensmittel · #lebensmittel/neu · #lebensmittel/ID · #lebensmittel/ID/bearbeiten
// mengenRechner() und lebensmittelFormular() sind so gebaut, dass Erfassen und Scannen sie wiederverwenden.

import { S, speichern, meldung, neu } from '../store.js';
import { h, karte, marke, zahlFeld, textFeld } from './dom.js';
import { bestaetige, melde } from './bausteine.js';
import { WERTE_100G, neuesLebensmittel, pruefeVollstaendig, fehlendeWerte, findeLebensmittel, barcodeLesen, parseMenge, alsAuswahl, berechne, suche } from '../core/lebensmittel.js';
import { gemerkte, vergiss } from '../core/barcode.js';
import { scannen, scanKnopf, gemerkteListe } from './scannen.js';
import { bruchText } from '../core/essen.js';
import { fmt, fmtEingabe } from '../core/zahl.js';

const HOECHSTENS = 60; // so viele Treffer werden gezeichnet; mehr findet man über die Suche
const sicht = { text: '' };
const sichere = () => speichern('lebensmittel');

export const kurz = (x, bezug) => [
  typeof x.kcal === 'number' ? `${fmt(x.kcal)} kcal` : null,
  typeof x.eiweiss_g === 'number' ? `${fmt(x.eiweiss_g, 1)} g Eiweiß` : null,
  bezug,
].filter(Boolean).join(' · ');

function zeile({ art, x }) {
  const rezept = art === 'rezept';
  return h('a', { href: `#${rezept ? 'rezepte' : 'lebensmittel'}/${x.id}` },
    h('span', { class: 'wachs' },
      h('b', null, x.name || 'Ohne Namen'), x.marke ? h('span', { class: 'klein' }, ` ${x.marke}`) : null,
      h('div', { class: 'klein' }, kurz(x, rezept && x.bezug !== '100g' ? 'pro Portion' : 'pro 100 g'))),
    rezept ? h('span', { class: 'marke neutral' }, 'Rezept') : x.unvollstaendig ? marke('gelb', 'unvollständig') : null,
    h('span', { class: 'pfeil' }, '›'));
}

/** Suchfeld, das bei jedem Buchstaben meldet. */
/** type, name und Platzhalter ohne „Name“: Sonst hält iOS es für ein Kontaktfeld und blendet „Kontakt autom. ausfüllen“ ein. */
export function suchFeld(wert, onText) {
  const feld = h('input', { type: 'search', name: 'lebensmittelsuche', placeholder: 'Suchen (Produkt, Marke, Barcode)', 'aria-label': 'Suchen', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', value: wert,
    oninput: () => onText(feld.value), onkeydown: (e) => { if (e.key === 'Enter') feld.blur(); } });
  return h('div', { class: 'abstand-u' }, feld);
}

function liste() {
  // Lebensmittel und Rezepte in einer Suche; "x" ist der gespeicherte Eintrag
  const alle = [
    ...S.state.lebensmittel.map((x) => ({ art: 'lebensmittel', x, name: x.name, marke: x.marke, barcode: x.barcode })),
    ...S.state.rezepte.map((x) => ({ art: 'rezept', x, name: x.name, marke: '' })),
  ];
  const treffer = h('div');
  const zeige = () => {
    const l = suche(alle, sicht.text);
    treffer.replaceChildren(
      l.length ? h('div', { class: 'liste' }, l.slice(0, HOECHSTENS).map(zeile))
        : h('p', { class: 'leer' }, sicht.text.trim() ? `Nichts gefunden zu „${sicht.text.trim()}“` : 'Noch keine Lebensmittel. Lege das erste an oder lass dir von Claude eine Startliste geben.'),
      l.length > HOECHSTENS ? h('p', { class: 'klein mitte' }, `${fmt(l.length - HOECHSTENS)} weitere – tippe mehr Buchstaben ein.`) : '');
  };
  zeige();
  const scan = (code = null) => scannen({ code, onLebensmittel: (l) => { location.hash = `#lebensmittel/${l.id}`; } });
  return { titel: 'Essen', knoten: h('div', null,
    h('div', { class: 'zeile' }, h('div', { class: 'wachs' }, suchFeld(sicht.text, (t) => { sicht.text = t; zeige(); })), scanKnopf(() => scan())),
    h('a', { class: 'knopf haupt breit abstand-u', href: '#lebensmittel/neu' }, '+ Neues Lebensmittel'),
    karte(null, treffer),
    gemerkteListe(scan, neu),
  ) };
}

/** Tabelle der 8 Werte in fester Reihenfolge; Unbekanntes steht als „fehlt“ da, nicht als 0. */
export function werteTabelle(werte, titel) {
  return h('table', { class: 'tabelle' },
    h('thead', null, h('tr', null, h('th', null, 'Nährwerte'), h('th', { class: 'r' }, titel))),
    h('tbody', null, WERTE_100G.map(([f, name, einheit, stellen]) => h('tr', null,
      h('td', { class: name.startsWith('davon') ? 'einzug' : 'fett' }, name),
      h('td', { class: 'r' }, typeof werte[f] === 'number' ? `${fmt(werte[f], stellen)} ${einheit}` : marke('rot', 'fehlt'))))));
}

const BRUECHE = ['1/8', '1/6', '1/5', '1/4', '1/3', '1/2', '1'];

/** Eine Zeile statt der ganzen Tabelle: beim Eintragen zählt Tempo. */
const knappeWerte = (r) => h('div', null,
  h('b', { class: 'kartenzahl' }, typeof r.werte.kcal === 'number' ? `${fmt(r.werte.kcal)} kcal` : 'kcal unbekannt'),
  h('div', { class: 'klein' }, WERTE_100G.filter(([f]) => f !== 'kcal' && typeof r.werte[f] === 'number').map(([f, name, , st]) => `${name.replace('davon g', 'G').replace('davon ', '')} ${fmt(r.werte[f], st)} g`).join(' · ')),
  r.fehlt.length ? h('div', { class: 'klein abstand-s' }, marke('gelb', 'unvollständig')) : null);

/**
 * Menge (Zahl, Komma oder Bruch) und Einheit wählen; darunter die Werte dafür.
 * menge/einheit: Vorbelegung · knapp: Werte in einer Zeile · onChange({ menge, einheit } | null) auch beim Aufbau
 */
export function mengenRechner(auswahl, { menge: vorMenge = null, einheit: vorEinheit = null, knapp = false, onChange = () => {} } = {}) {
  const vorbelegt = vorMenge && auswahl.einheiten.some((e) => e.name === vorEinheit);
  let einheit = vorbelegt ? vorEinheit : auswahl.einheiten[0].name;
  const ergebnis = h('div');
  const brueche = h('div', { class: 'chips' });
  const feld = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Menge', placeholder: 'Menge',
    oninput: () => rechne(), onkeydown: (e) => { if (e.key === 'Enter') feld.blur(); } });
  const wahl = h('select', { 'aria-label': 'Einheit', onchange: () => { einheit = wahl.value; startwert(); } },
    auswahl.einheiten.map((e) => h('option', { value: e.name }, e.gramm && e.name !== 'g' ? `${e.name} (${fmt(e.gramm, 1)} g)` : e.name)));
  function rechne() {
    const menge = parseMenge(feld.value);
    const r = berechne(auswahl, menge, einheit);
    feld.classList.toggle('falsch', !!feld.value.trim() && !r);
    onChange(r ? { menge, einheit } : null);
    ergebnis.replaceChildren(r && knapp ? knappeWerte(r) : r ? werteTabelle(r.werte, r.gramm === null ? `für ${feld.value.trim()} ${einheit}` : `für ${fmt(r.gramm, 1)} g`)
      : h('p', { class: 'klein' }, feld.value.trim() ? 'Bitte eine Menge wie 120, 1,5 oder 1/6 eingeben.' : 'Menge eingeben.'));
  }
  function startwert(wert = einheit === 'g' ? '100' : '1') {
    feld.value = wert;
    // Die Zahlentastatur des iPhones hat keinen Schrägstrich: übliche Anteile zum Antippen
    brueche.replaceChildren(...(einheit === 'g' ? [] : BRUECHE.map((b) => h('button', { type: 'button', class: 'chip', onclick: () => { feld.value = b; rechne(); } }, b))));
    rechne();
  }
  wahl.value = einheit;
  startwert(vorbelegt ? bruchText(vorMenge) || fmtEingabe(vorMenge) : undefined);
  return h('div', null, h('div', { class: 'zeile' }, h('div', { class: 'mengenfeld' }, feld), h('div', { class: 'wachs' }, wahl)), brueche, h('div', { class: 'abstand' }, ergebnis));
}

function ansicht(l) {
  const fehlt = fehlendeWerte(l);
  return { titel: 'Lebensmittel', zurueck: 'lebensmittel', knoten: h('div', null,
    h('section', { class: 'karte' },
      h('p', { class: 'kartenzahl' }, l.name),
      h('p', { class: 'klein abstand-s' }, [l.marke, l.barcode ? `Barcode ${l.barcode}` : null, `Quelle: ${l.quelle}`].filter(Boolean).join(' · ')),
      (l.portionen || []).length ? h('div', { class: 'chips' }, l.portionen.map((p) => h('span', { class: 'chip' }, `${p.name} = ${fmt(p.gramm, 1)} g`))) : null),
    fehlt.length ? h('div', { class: 'hinweis info' }, 'Unvollständig', h('small', null, `Es fehlt: ${fehlt.map((f) => WERTE_100G.find(([x]) => x === f)[1].replace('davon gesättigt', 'gesättigte Fette').replace('davon ', '')).join(', ')}.`)) : null,
    h('section', { class: 'karte' }, werteTabelle(l, 'pro 100 g')),
    karte('Menge berechnen', mengenRechner(alsAuswahl(l))),
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'knopf', onclick: () => { l.favorit = !l.favorit; sichere(); neu(); } }, l.favorit ? '★ Favorit' : '☆ Favorit'),
      h('a', { class: 'knopf', href: `#lebensmittel/${l.id}/bearbeiten` }, 'Bearbeiten')),
  ) };
}

/**
 * Formular für ein Lebensmittel. Gearbeitet wird auf einer Kopie: Erst „Speichern“ ändert die Liste.
 * onGespeichert(lebensmittel) bestimmt, wie es danach weitergeht. fehlendeZeigen: leere Nährwerte rot markieren.
 */
export function lebensmittelFormular(vorlage, onGespeichert, { fehlendeZeigen = false } = {}) {
  const l = structuredClone(vorlage);
  const portionen = h('div');
  const zeigePortionen = () => portionen.replaceChildren(...l.portionen.map((p, i) => h('div', { class: 'zeile abstand-u' },
    h('div', { class: 'wachs' }, textFeld({ platzhalter: 'z. B. 1 Stück', wert: p.name, onChange: (v) => { p.name = v; } })),
    h('div', { class: 'mengenfeld' }, zahlFeld({ platzhalter: 'Gramm', wert: p.gramm, min: 0.1, max: 10000, onChange: (v) => { p.gramm = v; } })),
    h('span', { class: 'klein' }, 'g'),
    h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Portion löschen', onclick: () => { l.portionen.splice(i, 1); zeigePortionen(); } }, '✕'))));
  zeigePortionen();

  const speichereEs = async () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // letzte Eingabe übernehmen
    if (!l.name) { await melde('Bitte gib dem Lebensmittel einen Namen.'); return; }
    if (knoten.querySelector('input.falsch')) { await melde('Ein rot markiertes Feld enthält keinen gültigen Wert. Nährwerte gelten pro 100 g.'); return; }
    if (l.portionen.some((p) => !!p.name !== !!p.gramm)) { await melde('Jede Portion braucht einen Namen und ein Gewicht in Gramm.'); return; }
    if (findeLebensmittel(S.state.lebensmittel, l.name, l.marke, l.id)) { await melde('Es gibt schon ein Lebensmittel mit diesem Namen und dieser Marke.'); return; }
    const gleicherCode = l.barcode && S.state.lebensmittel.find((x) => x.id !== l.id && x.barcode === l.barcode);
    if (gleicherCode) { await melde(`Diesen Barcode hat schon „${gleicherCode.name}“.`); return; }
    l.portionen = l.portionen.filter((p) => p.name);
    pruefeVollstaendig(l);
    const i = S.state.lebensmittel.findIndex((x) => x.id === l.id);
    if (i >= 0) S.state.lebensmittel[i] = l; else S.state.lebensmittel.push(l);
    if (l.barcode && gemerkte(S.state.einstellungen).length) { vergiss(S.state.einstellungen, l.barcode); speichern('einstellungen'); }
    sichere();
    meldung('Lebensmittel gespeichert');
    onGespeichert(l);
  };

  const barcode = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'optional', value: l.barcode, onchange: () => {
    const code = barcodeLesen(barcode.value);
    barcode.classList.toggle('falsch', !!barcode.value.trim() && !code);
    if (code || !barcode.value.trim()) l.barcode = barcode.value = code || '';
  } });
  const knoten = h('div', { 'data-formular': '' },
    karte('Lebensmittel',
      textFeld({ label: 'Name', wert: l.name, onChange: (v) => { l.name = v; } }),
      textFeld({ label: 'Marke', wert: l.marke, platzhalter: 'optional', onChange: (v) => { l.marke = v; } }),
      h('label', { class: 'feld' }, h('span', null, 'Barcode'), barcode)),
    karte('Nährwerte pro 100 g',
      h('div', { class: 'raster2' }, WERTE_100G.map(([f, name, einheit, , max]) => {
        const wertFeld = zahlFeld({ label: name, einheit, wert: l[f] ?? null, min: 0, max, platzhalter: fehlendeZeigen ? 'fehlt' : '', onChange: (v) => { if (v === null) delete l[f]; else l[f] = v; } });
        if (fehlendeZeigen) wertFeld.classList.add('fehlt-rot');
        return wertFeld;
      })),
      h('p', { class: 'klein' }, 'Unbekannte Werte leer lassen, nicht 0 eintragen.')),
    karte('Portionen', portionen,
      h('button', { type: 'button', class: 'knopf schmal breit', onclick: () => { l.portionen.push({ name: '', gramm: null }); zeigePortionen(); } }, '+ Portion')),
    h('button', { type: 'button', class: 'knopf haupt gross breit', onclick: speichereEs }, 'Speichern'),
  );
  return knoten;
}

function bearbeiten(l) {
  const knoten = lebensmittelFormular(l, () => { location.hash = `#lebensmittel/${l.id}`; });
  knoten.append(h('button', { type: 'button', class: 'knopf gefahr breit abstand', onclick: async () => {
    if (!await bestaetige(`Lebensmittel „${l.name}“ löschen?`, 'Löschen')) return;
    S.state.lebensmittel = S.state.lebensmittel.filter((x) => x.id !== l.id);
    sichere(); meldung('Lebensmittel gelöscht'); location.hash = '#lebensmittel';
  } }, 'Lebensmittel löschen'));
  return { titel: 'Bearbeiten', zurueck: `lebensmittel/${l.id}`, knoten };
}

export function lebensmittelScreen([id, modus]) {
  if (!id) return liste();
  if (id === 'neu') {
    // Was gerade gesucht wurde, ist meist der Name (außer es war ein Barcode)
    const text = sicht.text.trim();
    const code = barcodeLesen(text);
    const vorlage = neuesLebensmittel(code ? { barcode: code } : { name: text });
    return { titel: 'Neues Lebensmittel', zurueck: 'lebensmittel', knoten: lebensmittelFormular(vorlage, (l) => { sicht.text = ''; location.hash = `#lebensmittel/${l.id}`; }) };
  }
  const l = S.state.lebensmittel.find((x) => x.id === id);
  if (!l) return { titel: 'Lebensmittel', zurueck: 'lebensmittel', knoten: h('p', { class: 'leer' }, 'Dieses Lebensmittel gibt es nicht mehr.') };
  return modus === 'bearbeiten' ? bearbeiten(l) : ansicht(l);
}
