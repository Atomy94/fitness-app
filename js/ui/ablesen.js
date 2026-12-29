// Wisch-Anzeige für alle Graphen: senkrechte Linie, hervorgehobener Punkt und Glaskarte mit Datum und Werten.
// Punktfindung und Lage der Karte rechnet js/core/ablesen.js. Linie und Punkte entstehen erst beim Berühren,
// die Zeichnung selbst bleibt unverändert.

import { h, s, phasenSichtbar } from './dom.js';
import { heuteIso } from '../store.js';
import { haltepunkte, naechsterPunkt, ableseDatum, phasenAm, kartenLage, richtung } from '../core/ablesen.js';

const DRUECKEN = 180; // ms: so lange liegt der Finger still, bis die Anzeige auch ohne Wischen erscheint
const TIPPEN = 500; // ms: kürzer gilt als Antippen, die Karte bleibt dann kurz stehen
const BLEIBT = 4000; // ms nach dem Antippen

let offen = null; // Funktion, die die gerade sichtbare Anzeige schließt
const schliesse = () => { if (offen) offen(); };

const phasenDazu = (datum, wochen) => phasenAm(phasenSichtbar(), datum, wochen);

const kartenInhalt = (p, wochen, einzeln) => [
  h('div', { class: 'abdatum' }, ableseDatum(p.datum, heuteIso(), wochen)),
  p.werte.map((w) => h('div', { class: 'abzeile' }, h('i', { class: w.klasse }), einzeln || !w.name ? null : h('span', null, w.name), h('b', null, w.text))),
  phasenDazu(p.datum, wochen).map((x) => h('div', { class: 'abzeile' }, h('i', { class: `phasenpunkt ph-${x.farbe}` }), h('span', null, x.name))),
];

/**
 * Macht einen Graphen ablesbar.
 * breite: Breite der viewBox · oben/unten: Ende der senkrechten Linie · einzeln: nur eine Reihe, Name weglassen
 * werte: [{ datum, x, y, klasse, name, text }] · bevorzugt: siehe naechsterPunkt()
 * onPunkt(datum): bei jedem neuen Haltepunkt · nurWischen: Antippen bleibt dem Link um den Graphen überlassen
 */
export function ablesbar(svg, { breite, oben, unten, werte, wochen = false, einzeln = false, bevorzugt = [], onPunkt = null, nurWischen = false }) {
  const punkte = haltepunkte(werte);
  if (!punkte.length) return;
  let ebene = null, box = null, aktuell = null, uhr = null;
  let start = null; // { x, y, zeit, aktiv, bewegt } solange der Finger aufliegt
  let klickSperren = false;

  const weg = () => {
    clearTimeout(uhr);
    if (ebene) ebene.remove();
    if (box) box.remove();
    ebene = box = aktuell = null;
    window.removeEventListener('scroll', gescrollt);
    window.removeEventListener('hashchange', weg);
    document.removeEventListener('pointerdown', daneben, true);
    if (offen === weg) offen = null;
  };
  const gescrollt = () => { if (!start) weg(); };
  const daneben = (ev) => { if (!svg.contains(ev.target)) weg(); };

  const zeige = (cx, cy) => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const mass = r.width / breite;
    const p = naechsterPunkt(punkte, (cx - r.left) / mass, (cy - r.top) / mass, bevorzugt);
    if (!box) {
      schliesse();
      ebene = s('g', { class: 'abebene' });
      box = h('div', { class: 'abkarte', 'aria-hidden': 'true' }); // Vorlesen übernimmt vorleseListe()
      svg.append(ebene);
      document.body.append(box);
      window.addEventListener('scroll', gescrollt, { passive: true });
      window.addEventListener('hashchange', weg);
      document.addEventListener('pointerdown', daneben, true);
      offen = weg;
    }
    if (p !== aktuell) {
      aktuell = p;
      const x = p.x.toFixed(1);
      ebene.replaceChildren(s('line', { class: 'trwahl', x1: x, x2: x, y1: oben, y2: unten }),
        ...p.werte.filter((w) => w.y !== null && w.y !== undefined).map((w) => s('circle', { class: `${w.klasse} abpunkt`, cx: x, cy: w.y.toFixed(1), r: 5 })));
      box.replaceChildren(...kartenInhalt(p, wochen, einzeln).flat());
      if (onPunkt) onPunkt(p.datum);
    }
    const ys = p.werte.map((w) => w.y).filter((y) => typeof y === 'number');
    const lage = kartenLage({ x: r.left + p.x * mass, y: r.top + (ys.length ? Math.min(...ys) : oben) * mass, fingerY: cy, breite: box.offsetWidth, hoehe: box.offsetHeight, schirm: document.documentElement.clientWidth });
    box.style.left = `${lage.links}px`;
    box.style.top = `max(calc(var(--oben) + var(--a2)), ${lage.oben}px)`; // nie unter der Uhrzeit
  };

  const aktiviere = () => { if (start) { start.aktiv = true; zeige(start.x, start.y); } };
  const bewege = (cx, cy) => {
    if (!start) return;
    const wohin = richtung(cx - start.x0, cy - start.y0);
    if (wohin) start.bewegt = true;
    if (!start.aktiv) {
      if (wohin === 'scrollen') { clearTimeout(start.uhr); start = null; return; } // die Seite scrollt ganz normal
      if (wohin === 'wischen') { clearTimeout(start.uhr); start.aktiv = true; }
    }
    start.x = cx; start.y = cy;
    if (start.aktiv) zeige(cx, cy);
  };

  svg.addEventListener('pointerdown', (ev) => {
    if (!ev.isPrimary || ev.button) return;
    clearTimeout(uhr);
    klickSperren = false;
    start = { x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, zeit: ev.timeStamp, aktiv: false, bewegt: false };
    start.uhr = setTimeout(aktiviere, DRUECKEN);
    if (ev.pointerType === 'mouse') { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); }
  });
  svg.addEventListener('pointermove', (ev) => { if (ev.isPrimary) bewege(ev.clientX, ev.clientY); });
  // Sobald abgelesen wird, darf die Seite nicht mehr scrollen
  svg.addEventListener('touchmove', (ev) => {
    if (ev.touches.length === 1) bewege(ev.touches[0].clientX, ev.touches[0].clientY);
    if (start && start.aktiv && ev.cancelable) ev.preventDefault();
  }, { passive: false });
  svg.addEventListener('pointerup', (ev) => {
    if (!start) return;
    clearTimeout(start.uhr);
    const { aktiv, bewegt, zeit } = start;
    start = null;
    klickSperren = aktiv;
    if (!nurWischen && !bewegt && ev.timeStamp - zeit < TIPPEN) { zeige(ev.clientX, ev.clientY); uhr = setTimeout(weg, BLEIBT); } else weg();
  });
  svg.addEventListener('pointercancel', () => { if (start) clearTimeout(start.uhr); start = null; weg(); });
  svg.addEventListener('contextmenu', (ev) => { if (start) ev.preventDefault(); }); // langes Drücken: kein Menü
  svg.addEventListener('dragstart', (ev) => ev.preventDefault());
  if (nurWischen) svg.addEventListener('click', (ev) => { if (klickSperren) { ev.preventDefault(); ev.stopPropagation(); klickSperren = false; } });
}

/** Für VoiceOver und Tastatur: ein Knopf, der alle Datenpunkte (neueste zuerst) als Liste aufklappt. Sonst unsichtbar. */
export function vorleseListe(werte, { wochen = false, einzeln = false } = {}) {
  const punkte = haltepunkte(werte).reverse();
  if (!punkte.length) return null;
  const liste = h('ul', { class: 'nurvorlesen' });
  const knopf = h('button', { type: 'button', class: 'nurvorlesen', 'aria-expanded': 'false', onclick: () => {
    const auf = knopf.getAttribute('aria-expanded') !== 'true';
    knopf.setAttribute('aria-expanded', String(auf));
    liste.replaceChildren(...(auf ? punkte.map((p) => h('li', null, vorleseText(p, wochen, einzeln))) : []));
  } }, `Alle Werte des Graphen (${punkte.length})`);
  return h('div', { class: 'vorlesen' }, knopf, liste);
}

/** „Mo, 28.12.: Tageswerte 91,2 kg, 7-Tage-Schnitt 91,6 kg, Phase Urlaub“ */
export const vorleseText = (p, wochen, einzeln) => `${ableseDatum(p.datum, heuteIso(), wochen)}: ${[
  ...p.werte.map((w) => (einzeln || !w.name ? w.text : `${w.name} ${w.text}`)),
  ...phasenDazu(p.datum, wochen).map((x) => `Phase ${x.name}`)].join(', ')}`;
