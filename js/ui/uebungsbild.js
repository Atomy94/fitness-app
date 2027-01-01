// Bilder einer Übung: volle Breite, Antippen öffnet das Vollbild mit Zoom. Gedacht für das Fenster „Ausführung“.

import { h } from './dom.js';
import { zeigtStartUndEnde } from '../core/uebungsbilder.js';

const MAX_ZOOM = 4, TIPP_ZOOM = 2.5;

/** Bildbereich einer Übungsinfo oder null ohne Bilder. Ein Bild: volle Breite. Mehrere: zum Durchwischen mit „Start“ und „Ende“. */
export function uebungsBilder(info, name) {
  const bilder = (info && info.bilder) || [];
  if (!bilder.length) return null;
  const mehrere = bilder.length > 1;
  const teil = (pfad, i) => {
    const phase = mehrere ? (i === 0 ? 'Start' : i === bilder.length - 1 ? 'Ende' : `Bild ${i + 1}`) : '';
    const alt = `${name}: ${phase || (zeigtStartUndEnde(pfad) ? 'Start und Ende nebeneinander' : 'Ausführung')}`;
    return h('figure', null,
      h('button', { type: 'button', class: 'ubild', 'aria-label': `${alt}, vergrößern`, onclick: () => bildVollbild(pfad, name, alt) }, h('img', { src: pfad, alt, decoding: 'async' })),
      phase ? h('figcaption', { class: 'klein mitte' }, phase) : null);
  };
  return h('div', { class: mehrere ? 'ubilder wischbar' : 'ubilder' }, bilder.map(teil));
}

/** Vollbild: zwei Finger oder Antippen zoomen, vergrößert verschieben. Eigenes <dialog>, damit es über einem offenen Fenster liegt. */
export function bildVollbild(pfad, name, alt) {
  let zoom = 1, griff = null, gezogen = false;
  const img = h('img', { src: pfad, alt });
  const feld = h('div', { class: 'vollbild-feld' }, img);
  // Der Punkt unter dem Finger bleibt beim Zoomen an seiner Stelle
  const setze = (z, x, y) => {
    const vor = img.getBoundingClientRect();
    zoom = Math.min(MAX_ZOOM, Math.max(1, z));
    img.style.width = `${zoom * 100}%`;
    const nach = img.getBoundingClientRect();
    feld.scrollLeft += nach.left + ((x - vor.left) / vor.width) * nach.width - x;
    feld.scrollTop += nach.top + ((y - vor.top) / vor.height) * nach.height - y;
    knopf.textContent = zoom > 1 ? 'Verkleinern' : 'Vergrößern';
  };
  const wechsle = (x, y) => setze(zoom > 1 ? 1 : TIPP_ZOOM, x, y);
  const mitte = () => { const r = feld.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const knopf = h('button', { type: 'button', class: 'knopf schmal', onclick: () => wechsle(...mitte()) }, 'Vergrößern');
  const abstand = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  feld.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) gezogen = false;
    if (e.touches.length === 2) { griff = { abstand: abstand(e.touches), zoom }; gezogen = true; }
  }, { passive: true });
  feld.addEventListener('touchmove', (e) => {
    if (!griff || e.touches.length !== 2) return;
    e.preventDefault(); // sonst zoomt iOS die ganze Seite
    const [a, b] = e.touches;
    setze(griff.zoom * (abstand(e.touches) / griff.abstand), (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
  }, { passive: false });
  feld.addEventListener('touchend', (e) => { if (e.touches.length < 2) griff = null; });
  feld.addEventListener('click', (e) => { if (!gezogen) wechsle(e.clientX, e.clientY); });

  const d = h('dialog', { class: 'vollbild', 'aria-label': alt },
    h('div', { class: 'foto-gross-kopf' }, h('b', { class: 'wachs' }, name), knopf, h('button', { type: 'button', class: 'knopf schmal', onclick: () => d.close() }, 'Schließen')),
    feld);
  const zu = () => { if (d.open) d.close(); };
  window.addEventListener('hashchange', zu);
  d.addEventListener('close', () => { window.removeEventListener('hashchange', zu); d.remove(); });
  document.body.append(d);
  d.showModal();
  return { zu };
}
