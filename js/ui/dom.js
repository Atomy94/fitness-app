// Bausteine für die Oberfläche: Elemente erzeugen, Eingabefelder, Statuspunkte, Diagramme.
// Texte werden immer als Text eingefügt (nie als HTML) – Notizen können nichts kaputt machen.

import { parseZahl, fmt, fmtEingabe, runde, zeitText, leseZeit, zeitEingabe } from '../core/zahl.js';
import { stundenMinuten, alsStunden } from '../core/schlaf.js';
import { deKurz, diffTage, plusTage } from '../core/datum.js';
import { phasen, phasenFlaechen, phasenZeit, beschriftungen } from '../core/ereignisse.js';
import { S, heuteIso, speichern } from '../store.js';
import { ablesbar, vorleseListe } from './ablesen.js';

function setze(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'value') el.value = v;
    else if (k === 'style') el.style.cssText = v; // als Attribut würde es die Content-Security-Policy blockieren
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
}

function haenge(el, kinder) {
  for (const k of kinder.flat(Infinity)) {
    if (k === null || k === undefined || k === false || k === '') continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}

/** HTML-Element: h('div', { class: 'karte' }, 'Text', kind) */
export function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  setze(el, attrs);
  return haenge(el, kinder);
}

/** SVG-Element */
export function s(tag, attrs, ...kinder) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  setze(el, attrs);
  return haenge(el, kinder);
}

export const karte = (titel, ...kinder) => h('section', { class: 'karte' }, titel ? h('h2', null, titel) : null, ...kinder);

export const STATUS_TEXT = { gruen: 'geschafft', gelb: 'knapp daneben', rot: 'verfehlt', grau: 'trifft nicht zu', leer: 'keine Daten', offen: 'noch offen' };
export const STATUS_ZEICHEN = { gruen: '✓', gelb: '≈', rot: '✕', grau: '–', leer: '', offen: '○' };

/** Farbiger Punkt mit Buchstabe (E, T, S); Stern = Zusatztraining. */
export function punkt(status, buchstabe, stern = false) {
  return h('span', { class: `punkt s-${status}`, title: STATUS_TEXT[status] }, buchstabe, stern ? h('span', { class: 'stern' }, '★') : null);
}

export const marke = (status, text) => h('span', { class: `marke s-${status}` }, text || STATUS_TEXT[status]);

/**
 * Zahlenfeld mit Komma-Eingabe. onChange(zahl | null) wird nur bei gültiger Eingabe aufgerufen.
 */
export function zahlFeld({ label, wert, einheit, onChange, platzhalter = '', ganz = false, min = null, max = null, stellen = null }) {
  const input = h('input', {
    type: 'text', inputmode: ganz ? 'numeric' : 'decimal', autocomplete: 'off', enterkeyhint: 'done',
    placeholder: platzhalter, value: fmtEingabe(wert),
    onchange: () => {
      const text = input.value.trim();
      const roh = text === '' ? null : parseZahl(text);
      const n = roh !== null && stellen !== null ? runde(roh, stellen) : roh;
      const ungueltig = (text !== '' && n === null) || (n !== null && ((ganz && !Number.isInteger(n)) || (min !== null && n < min) || (max !== null && n > max)));
      input.classList.toggle('falsch', ungueltig);
      if (ungueltig) return;
      input.value = fmtEingabe(n);
      onChange(n);
    },
    onkeydown: (e) => { if (e.key === 'Enter') input.blur(); },
  });
  if (!label) return input;
  return h('label', { class: 'feld' }, h('span', null, label), einheit ? h('div', { class: 'mit-einheit' }, input, h('em', null, einheit)) : input);
}

/**
 * Zeitfeld mm:ss bzw. h:mm:ss; onChange(Sekunden | null). Ziffern reichen ("2830" → "28:30"), die Zahlentastatur hat keinen Doppelpunkt.
 */
export function zeitFeld({ label, wert, einheit, onChange, platzhalter = 'mm:ss', min = 1, max = 86399 }) {
  const input = h('input', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', placeholder: platzhalter, value: zeitText(wert),
    oninput: () => { input.value = zeitEingabe(input.value); },
    onchange: () => {
      const text = input.value.trim();
      const sek = text === '' ? null : leseZeit(text);
      const ungueltig = text !== '' && (sek === null || sek < min || sek > max);
      input.classList.toggle('falsch', ungueltig);
      if (ungueltig) return;
      input.value = zeitText(sek);
      onChange(sek);
    },
    onkeydown: (e) => { if (e.key === 'Enter') input.blur(); },
  });
  return h('label', { class: 'feld' }, h('span', null, label), einheit ? h('div', { class: 'mit-einheit' }, input, h('em', null, einheit)) : input);
}

/**
 * Dauer in zwei Feldern „Std.“ und „Min.“; wert und onChange in Dezimalstunden (null = beide leer).
 * onFertig(): erst, wenn der Finger beide Felder verlassen hat. Neu zeichnen nur dort, sonst verschwindet das zweite Feld beim Antippen.
 */
export function dauerFeld({ label, wert, onChange, onFertig = null, maxStd = 14 }) {
  const t = stundenMinuten(wert);
  let geaendert = false;
  const feld = (name, start, max) => {
    const input = h('input', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', maxlength: 2, 'aria-label': `${label}, ${name}`,
      placeholder: '–', value: start === null ? '' : String(start), onchange: () => uebernehmen(),
      onkeydown: (e) => { if (e.key === 'Enter') input.blur(); },
    });
    const lies = () => { const text = input.value.trim(); return text === '' ? null : /^\d{1,2}$/.test(text) && Number(text) <= max ? Number(text) : NaN; };
    return { input, lies };
  };
  const std = feld('Stunden', t && t.std, maxStd), min = feld('Minuten', t && t.min, 59);
  const gueltig = () => !Number.isNaN(std.lies()) && !Number.isNaN(min.lies());
  function uebernehmen() {
    for (const f of [std, min]) f.input.classList.toggle('falsch', Number.isNaN(f.lies()));
    if (!gueltig()) return;
    const s = std.lies(), m = min.lies();
    geaendert = true;
    onChange(s === null && m === null ? null : alsStunden(s || 0, m || 0));
  }
  const box = h('div', { class: 'dauerfeld', onfocusout: () => setTimeout(() => {
    if (!geaendert || !gueltig() || box.contains(document.activeElement)) return;
    geaendert = false;
    if (onFertig) onFertig();
  }) },
  h('div', { class: 'mit-einheit' }, std.input, h('em', null, 'Std.')), h('div', { class: 'mit-einheit' }, min.input, h('em', null, 'Min.')));
  return h('div', { class: 'feld', role: 'group', 'aria-label': label }, h('span', null, label), box);
}

export function textFeld({ label, wert, onChange, mehrzeilig = false, platzhalter = '' }) {
  const input = h(mehrzeilig ? 'textarea' : 'input', {
    type: mehrzeilig ? null : 'text', placeholder: platzhalter, value: wert || '', rows: mehrzeilig ? 2 : null,
    onchange: () => onChange(input.value.trim()),
  });
  if (!label) return input;
  return h('label', { class: 'feld' }, h('span', null, label), input);
}

export function datumFeld({ label, wert, onChange }) {
  const input = h('input', { type: 'date', value: wert || '', onchange: () => { if (input.value) onChange(input.value); } });
  if (!label) return input;
  return h('label', { class: 'feld' }, h('span', null, label), input);
}

/** Auswahlknöpfe (z. B. 1–5). Erneutes Tippen auf den gewählten Wert löscht ihn. */
export function wahl({ label, werte, wert, onChange, texte = null }) {
  const reihe = h('div', { class: 'wahl', style: `grid-template-columns: repeat(${Math.min(werte.length, 5)}, 1fr)` });
  let aktuell = wert;
  const knoepfe = werte.map((w, i) => h('button', {
    type: 'button', class: w === aktuell ? 'an' : '',
    onclick: () => {
      aktuell = aktuell === w ? null : w;
      knoepfe.forEach((k, j) => k.classList.toggle('an', werte[j] === aktuell));
      onChange(aktuell);
    },
  }, texte ? texte[i] : String(w)));
  reihe.append(...knoepfe);
  return h('div', { class: 'feld' }, h('span', null, label), reihe);
}

let toastZeit = null;
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  // als Popover liegt der Hinweis auch über einem offenen Fenster (<dialog>)
  if (el.showPopover) { el.popover = 'manual'; if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); }
  el.classList.add('an');
  clearTimeout(toastZeit);
  toastZeit = setTimeout(() => el.classList.remove('an'), 2600);
}

export async function kopiere(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = h('textarea', { class: 'unsichtbar' });
    t.value = text;
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

/** Phasen (Ereignisse, Urlaub, Minimalversion) im Zeitraum eines Graphen. */
const phasenVon = (x0, x1, wochen) => (S.state ? phasenFlaechen(phasen(S.state, heuteIso()), x0, x1, wochen) : []);
const phasenAn = () => !S.state || S.state.einstellungen.phasenAnzeigen !== false;

/** Alle Phasen für die Wisch-Anzeige; leer, wenn sie ausgeblendet sind. */
export const phasenSichtbar = () => (S.state && phasenAn() ? phasen(S.state, heuteIso()) : []);

/** Flächen der Phasen für kleine Verlaufslinien ohne Beschriftung. x(tage) rechnet Tage ab x0 in px um. */
export const phasenRechtecke = (x0, x1, x, y, hoehe) => (phasenAn() ? phasenVon(x0, x1).map((p) => s('rect', { class: `phase ph-${p.farbe}`, x: x(p.a).toFixed(1), y, width: Math.max(2, x(p.b) - x(p.a)).toFixed(1), height: hoehe })) : []);

function phasenSchalten() {
  S.state.einstellungen.phasenAnzeigen = !phasenAn();
  speichern('einstellungen');
  for (const el of document.querySelectorAll('.diagramm')) if (el.zeichne) el.zeichne();
}

/**
 * Phasen eines Graphen, gemeinsam für diagramm() und den Kombi-Graphen (js/ui/trends.js).
 * vonLinks(tage) rechnet Tage ab x0 in px um, rechts = rechter Rand der Zeichenfläche.
 * kopf = Platz für die Beschriftungen über der Zeichenfläche; zeichne(svg, unten) vor allem anderen aufrufen.
 */
export function phasenBild(x0, x1, vonLinks, rechts, wochen = false) {
  const vorhanden = phasenVon(x0, x1, wochen);
  const flaechen = phasenAn() ? vorhanden : [];
  const namen = beschriftungen(flaechen.map((p) => ({ name: p.name, x: vonLinks(p.a) })), { breite: (t) => t.length * 5.8, rechts, reihen: 3 });
  const kopf = namen.length ? (Math.max(...namen.map((n) => n.reihe)) + 1) * 14 : 0;
  const zeichne = (svg, unten) => {
    for (const p of flaechen) svg.append(s('rect', { class: `phase ph-${p.farbe}`, x: vonLinks(p.a).toFixed(1), y: kopf, width: Math.max(2, vonLinks(p.b) - vonLinks(p.a)).toFixed(1), height: unten - kopf }));
    for (const n of namen) svg.append(s('text', { class: `phasentext ph-${flaechen[n.index].farbe}`, x: n.x.toFixed(1), y: 10 + (kopf / 14 - 1 - n.reihe) * 14 }, n.text));
  };
  return { vorhanden, flaechen, kopf, zeichne };
}

/** Legende der Phasen und Schalter zum Ausblenden; leer, wenn keine Phase im Zeitraum liegt. */
export function phasenLegende({ vorhanden, flaechen }) {
  if (!vorhanden.length) return [];
  const gezeigt = flaechen.slice(-6); // bei sehr vielen die neuesten
  return [h('div', { class: 'dlegende phasenlegende' },
    gezeigt.map((p) => h('span', null, h('i', { class: `phasenpunkt ph-${p.farbe}` }), `${p.name} ${phasenZeit(p)}`)),
    flaechen.length > gezeigt.length ? h('span', null, `+ ${flaechen.length - gezeigt.length} ältere`) : null),
  h('div', null, h('button', { type: 'button', class: 'phasenschalter', 'aria-pressed': String(phasenAn()), onclick: phasenSchalten }, phasenAn() ? 'Phasen ausblenden' : 'Phasen einblenden'))];
}

/**
 * Liniendiagramm über die Zeit. Phasen (js/core/ereignisse.js) liegen automatisch als blasse Flächen dahinter,
 * ein- und ausblendbar für alle Graphen zugleich. Ohne Phasen im Zeitraum sieht der Graph aus wie bisher.
 * wochen: true, wenn jeder Punkt (am Montag) für eine ganze Woche steht.
 * serien: [{ name, klasse: 'c1'|'c2'|'c3'|'cg'|'ct', punkte: [{ x: 'JJJJ-MM-TT', y }], linie, punkteZeigen, strich, dick, hohl }]
 * hLinien: [{ y, text }] (Ziellinien)
 * baender: [{ von, bis }] Zielbereiche als blasse Flächen (null = bis zum Rand)
 * xMarken: [{ x, text }] eigene Beschriftung der X-Achse (z. B. Kalenderwochen) statt Datumsangaben
 * Punkt mit vorlaeufig: true → hohl gezeichnet, die Linie dorthin gestrichelt (laufende Woche).
 * Serie mit form: 'quadrat' | 'raute' → andere Punktform, damit Linien auch ohne Farbe unterscheidbar sind.
 * Serie mit stufen: true → Treppenlinie (z. B. Bandstärke). Punkt mit text → Beschriftung über dem Punkt.
 * Ablesen (js/ui/ablesen.js, für jeden Graphen automatisch): Wischen oder Antippen zeigt Datum und Werte.
 *   ablesen: { einheit, stellen } = kurze Einheit und Nachkommastellen in der Karte (sonst stellen des Graphen).
 *   Punkt mit wertText → eigener Text statt der Zahl, mit zusatz → „(…)“ dahinter.
 *   Serie mit wertAm: (x) => Zahl | null → kein Haltepunkt, aber der Wert steht mit in der Karte (z. B. Zielpfad).
 * antippen: (x) => … Ablesen wählt zusätzlich den Punkt; gewaehlt: x des schon gewählten Punkts (senkrechte Linie).
 * zahlText: (y) => Text für Achse und Karte statt der Dezimalzahl (Schlaf: „6:39“).
 * yTexte: [{ y, text }] eigene Beschriftung der Y-Achse (z. B. Bandnamen) statt Zahlen.
 */
export function diagramm(angaben) {
  const teile = diagrammTeile(angaben);
  if (!teile) return h('p', { class: 'leer' }, 'Noch keine Daten');
  const el = h('div', { class: 'diagramm' }, teile);
  el.zeichne = () => el.replaceChildren(...diagrammTeile(angaben));
  return el;
}

function diagrammTeile({ serien, hLinien = [], baender = [], hoehe = 190, yMin = null, yMax = null, stellen = 0, einheit = '', xMarken = null, hinweis = '', yTexte = null, wochen = false, antippen = null, gewaehlt = null, ablesen = {}, zahlText = null }) {
  const alle = serien.flatMap((se) => se.punkte).filter((p) => p.y !== null && p.y !== undefined);
  if (!alle.length) return null;
  const B = 340, L = yTexte ? 54 : 36, R = 10, U = 22;
  let O = yTexte ? 16 : 10;
  let x0 = alle.reduce((m, p) => (p.x < m ? p.x : m), alle[0].x);
  let x1 = alle.reduce((m, p) => (p.x > m ? p.x : m), alle[0].x);
  if (x0 === x1) { x0 = plusTage(x0, -1); x1 = plusTage(x1, 1); }
  const tage = diffTage(x0, x1);
  const ys = [...alle.map((p) => p.y), ...hLinien.map((l) => l.y)];
  let lo = yMin !== null ? yMin : Math.min(...ys);
  let hi = yMax !== null ? yMax : Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  if (yMin === null) lo -= (hi - lo) * 0.08;
  if (yMax === null) hi += (hi - lo) * 0.08;
  const px = (x) => L + (diffTage(x0, x) / tage) * (B - L - R);
  const py = (y) => O + (1 - (y - lo) / (hi - lo)) * (hoehe - O - U);

  // Phasen: Beschriftung in eigenen Zeilen über der Zeichenfläche, damit sie keine Linie verdeckt
  const bild = phasenBild(x0, x1, (n) => L + (n / tage) * (B - L - R), B - R, wochen);
  O += bild.kopf;
  hoehe += bild.kopf;

  const svg = s('svg', { viewBox: `0 0 ${B} ${hoehe}`, role: 'img' });
  bild.zeichne(svg, hoehe - U);
  for (const b of baender) {
    const oben = py(Math.min(hi, b.bis ?? hi)), unten = py(Math.max(lo, b.von ?? lo));
    if (unten > oben) svg.append(s('rect', { class: 'zielband', x: L, y: oben, width: B - L - R, height: unten - oben, rx: 4 }));
  }
  if (yTexte) {
    for (const m of yTexte) svg.append(s('line', { class: 'gitter', x1: L, x2: B - R, y1: py(m.y), y2: py(m.y) }), s('text', { x: L - 5, y: py(m.y) + 3, 'text-anchor': 'end' }, m.text));
  } else for (let i = 0; i <= 4; i++) {
    const y = lo + ((hi - lo) * i) / 4;
    svg.append(s('line', { class: 'gitter', x1: L, x2: B - R, y1: py(y), y2: py(y) }), s('text', { x: L - 5, y: py(y) + 3, 'text-anchor': 'end' }, zahlText ? zahlText(y) : fmt(y, stellen)));
  }
  if (xMarken) {
    // höchstens etwa 6 Beschriftungen, die letzte immer
    const schritt = Math.ceil(xMarken.length / 6);
    xMarken.forEach((m, i) => { if ((xMarken.length - 1 - i) % schritt === 0) svg.append(s('text', { x: px(m.x), y: hoehe - 6, 'text-anchor': xMarken.length > 1 && i === 0 ? 'start' : xMarken.length > 1 && i === xMarken.length - 1 ? 'end' : 'middle' }, m.text)); });
  } else {
    const marken = tage >= 4 ? [x0, plusTage(x0, Math.round(tage / 2)), x1] : [x0, x1];
    marken.forEach((x, i) => svg.append(s('text', { x: px(x), y: hoehe - 6, 'text-anchor': i === 0 ? 'start' : i === marken.length - 1 ? 'end' : 'middle' }, deKurz(x))));
  }
  for (const l of hLinien) {
    svg.append(s('line', { class: 'ziel', x1: L, x2: B - R, y1: py(l.y), y2: py(l.y) }), s('text', { class: 'ziel-t', x: B - R, y: py(l.y) - 4, 'text-anchor': 'end' }, l.text));
  }
  for (const se of serien) {
    const p = se.punkte.filter((q) => q.y !== null && q.y !== undefined).sort((a, b) => (a.x < b.x ? -1 : 1));
    if (!p.length) continue;
    const weg = (liste) => liste.map((q, i) => (i && se.stufen ? `H${px(q.x).toFixed(1)} V${py(q.y).toFixed(1)}` : `${i ? 'L' : 'M'}${px(q.x).toFixed(1)} ${py(q.y).toFixed(1)}`)).join(' ');
    const fest = p.filter((q) => !q.vorlaeufig);
    const offen = p.filter((q) => q.vorlaeufig);
    if (se.linie !== false) {
      if (fest.length > 1) svg.append(s('path', { class: se.klasse, d: weg(fest), 'stroke-width': se.dick || 2, 'stroke-dasharray': se.strich || null }));
      // Strecke zum vorläufigen Punkt: gestrichelt
      if (offen.length && fest.length) svg.append(s('path', { class: se.klasse, d: weg([fest.at(-1), ...offen]), 'stroke-width': se.dick || 2, 'stroke-dasharray': '4 4', 'stroke-opacity': 0.75 }));
    }
    if (se.punkteZeigen !== false) {
      for (const q of p) {
        const r = se.radius || 3;
        const x = px(q.x), y = py(q.y);
        const stil = q.vorlaeufig
          ? { class: `${se.klasse} hohlpunkt`, 'stroke-width': 2 }
          : { class: q.aus ? 'cg' : se.klasse, 'fill-opacity': se.hohl ? 0.35 : 1, 'stroke-width': 0 };
        if (se.form === 'quadrat') svg.append(s('rect', { ...stil, x: x - r, y: y - r, width: 2 * r, height: 2 * r }));
        else if (se.form === 'raute') svg.append(s('rect', { ...stil, x: x - r, y: y - r, width: 2 * r, height: 2 * r, transform: `rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})` }));
        else svg.append(s('circle', { ...stil, cx: x, cy: y, r }));
        if (q.text) svg.append(s('text', { class: 'ptext', x, y: y - r - 4, 'text-anchor': x < L + 20 ? 'start' : x > B - R - 20 ? 'end' : 'middle' }, q.text));
      }
    }
  }
  let beiPunkt = null;
  if (antippen) {
    const strich = s('line', { class: 'trwahl', y1: O, y2: hoehe - U, visibility: 'hidden' });
    const setze = (x) => { for (const k of ['x1', 'x2']) strich.setAttribute(k, px(x).toFixed(1)); strich.setAttribute('visibility', 'visible'); };
    if (gewaehlt) setze(gewaehlt);
    svg.append(strich);
    svg.setAttribute('class', 'antippbar');
    beiPunkt = (x) => { setze(x); antippen(x); };
  }
  const st = ablesen.stellen ?? stellen;
  const wertText = (y) => `${zahlText ? zahlText(y) : fmt(y, st, st === 1)}${ablesen.einheit ? ` ${ablesen.einheit}` : ''}`;
  const alsWert = (se, x, y, q = {}) => ({ datum: x, x: px(x), y: py(y), klasse: se.klasse, name: se.name || '', text: (q.wertText || wertText(y)) + (q.zusatz ? ` (${q.zusatz})` : '') });
  const halte = new Set(serien.filter((se) => !se.wertAm).flatMap((se) => se.punkte).filter((q) => q.y !== null && q.y !== undefined).map((q) => q.x));
  const werte = serien.flatMap((se) => (se.wertAm
    ? [...halte].filter((x) => typeof se.wertAm(x) === 'number').map((x) => alsWert(se, x, se.wertAm(x)))
    : se.punkte.filter((q) => q.y !== null && q.y !== undefined).map((q) => alsWert(se, q.x, q.y, q))));
  const einzeln = serien.filter((se) => se.punkte.length).length === 1;
  ablesbar(svg, { breite: B, oben: O, unten: hoehe - U, werte, wochen, einzeln, onPunkt: beiPunkt });
  const legende = h('div', { class: 'dlegende' },
    serien.filter((se) => se.name).map((se) => h('span', null, h('i', { class: `${se.klasse} ${se.strich ? 'strich' : ''} ${se.linie === false ? 'punkte' : ''} ${se.dick >= 3 ? 'dick' : ''}` }), se.form === 'quadrat' ? '■ ' : se.form === 'raute' ? '◆ ' : se.form === 'kreis' ? '● ' : '', se.name)),
    hLinien.filter((l) => l.name).map((l) => h('span', null, h('i', { class: 'ziel' }), l.name)),
    einheit ? h('span', null, `Angaben in ${einheit}`) : null,
    hinweis ? h('span', null, hinweis) : null,
  );
  return [svg, legende, ...phasenLegende(bild), vorleseListe(werte, { wochen, einzeln })].filter(Boolean);
}
