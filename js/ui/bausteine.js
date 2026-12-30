// Bausteine des Design-Systems (Aussehen in css/app.css, Abschnitt "Bausteine").
// Glaskarte = karte() und Eingabefelder stehen in dom.js. Pillen-Knopf = Klasse "knopf" (haupt, weiss, gefahr, schmal, gross).

import { tastaturMasse } from '../core/tastatur.js';
import { h, s, phasenRechtecke } from './dom.js';
import { ablesbar } from './ablesen.js';
import { fmt } from '../core/zahl.js';
import { diffTage } from '../core/datum.js';

const anteil = (wert, ziel) => (!wert || !ziel ? 0 : Math.max(0, Math.min(1, wert / ziel)));

/** Halbkreis-Ring. zahl/unter = Text in der Mitte, zahlStatus färbt die Zahl (gelb/rot), status den Bogen. */
export function halbring({ wert, ziel, status = 'gruen', zahl, zahlStatus = null, unter, label }) {
  const bogen = 'M20 140A130 130 0 0 1 280 140';
  const a = anteil(wert, ziel);
  return h('div', { class: `halbring s-${status}` },
    s('svg', { viewBox: '0 0 300 152', role: 'img', 'aria-label': label || `${zahl} ${unter}` },
      s('path', { class: 'bahn', d: bogen, fill: 'none', 'stroke-width': 20, 'stroke-linecap': 'round' }),
      // bei 0 keinen Bogen zeichnen: Die runde Linienkappe ergäbe sonst einen Punkt
      a ? s('path', { class: 'bogen', d: bogen, fill: 'none', 'stroke-width': 20, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': '100 200', 'stroke-dashoffset': 100 * (1 - a) }) : null,
    ),
    h('div', { class: 'mitte' },
      h('div', { class: `hzahl${zahlStatus ? ` s-${zahlStatus}` : ''}` }, zahl),
      h('div', { class: 'hunter' }, unter)),
  );
}

/**
 * Kennzahl: Zahl + Ziel + Balken + Beschriftung. farbe: Status ('gruen' …) oder 'blau'.
 * kompakt: für vier Spalten; das Ziel steht als zielText unter der Beschriftung. anteilWert: Balken nach einem anderen Wert füllen.
 */
export function kennzahl({ name, wert, ziel = null, zielText = '', einheit = '', stellen = 0, farbe = 'gruen', kompakt = false, anteilWert = wert, mindestens = false }) {
  const zahl = wert === null || wert === undefined ? '–' : fmt(wert, stellen);
  return h('div', { class: `kennzahl${kompakt ? ' kompakt' : ''} ${farbe === 'blau' ? 'blau' : `s-${farbe}`}` },
    h('div', { class: 'kz' }, mindestens ? h('small', { class: 'mind' }, 'mind. ') : null, zahl, h('small', null, kompakt ? (einheit && zahl !== '–' ? ` ${einheit}` : '') : ` / ${fmt(ziel, stellen)}${einheit ? ` ${einheit}` : ''}`)),
    h('div', { class: `balken${ziel ? '' : ' ohneziel'}` }, h('i', { style: `width:${Math.round(anteil(anteilWert, ziel) * 100)}%` })),
    h('div', { class: 'kn' }, name),
    kompakt ? h('div', { class: 'kn' }, zielText) : null);
}

/** Status-Pille, z. B. statusPille('gruen', 'Auf Kurs') */
export const statusPille = (status, text) => h('span', { class: `pille s-${status}` }, text);

/** Listenzeile in einer .liste: Link (href) oder Knopf (onclick), rechts ein Wert oder Pfeil. */
export function listenZeile({ titel, unter = null, rechts = null, href = null, onclick = null }) {
  const inhalt = [h('span', { class: 'wachs' }, h('b', null, titel), unter ? h('div', { class: 'klein' }, unter) : null),
    rechts, href || onclick ? h('span', { class: 'pfeil', 'aria-hidden': 'true' }, '›') : null];
  if (href) return h('a', { href }, inhalt);
  return onclick ? h('button', { type: 'button', onclick }, inhalt) : h('li', null, inhalt);
}

/** Gestrichelter Knopf „+ hinzufügen“. */
export const plusKnopf = (text, onclick) => h('button', { type: 'button', class: 'plusknopf', onclick }, `+ ${text}`);

/**
 * Passt ein Fenster an die Tastatur an: Es nutzt nur den sichtbaren Bereich darüber und kehrt danach zur normalen Höhe zurück.
 * Rückgabe: Funktion zum Abmelden.
 */
function folgeTastatur(d) {
  const sicht = window.visualViewport;
  if (!sicht) return () => {};
  const passeAn = () => {
    const m = tastaturMasse(sicht, document.documentElement.clientHeight);
    d.classList.toggle('tastatur', !!m);
    if (!m) return;
    d.style.setProperty('--tastatur-hoehe', `${m.tastatur}px`);
    d.style.setProperty('--sichtbar-hoehe', `${m.sichtbar}px`);
  };
  const neueHoehe = () => {
    passeAn();
    const feld = document.activeElement; // das Feld, in das gerade getippt wird, bleibt zu sehen
    if (d.classList.contains('tastatur') && d.contains(feld) && feld.matches('input, textarea, select')) feld.scrollIntoView({ block: 'nearest' });
  };
  sicht.addEventListener('resize', neueHoehe);
  sicht.addEventListener('scroll', passeAn);
  passeAn();
  return () => { sicht.removeEventListener('resize', neueHoehe); sicht.removeEventListener('scroll', passeAn); };
}

/** Fenster von unten. Der Inhalt scrollt unter dem Kopf; mit einem Teil der Klasse sheet-rollt scrollt nur dieser. Schließt über ✕, Tippen daneben (nicht mit fest: true), Esc oder Bildschirmwechsel. Rückgabe: { zu } */
export function sheet({ titel, inhalt, beimSchliessen = null, beimZugehen = null, fest = false }) {
  const d = h('dialog', { class: 'sheet', 'aria-label': titel });
  // Schließen mit kurzer Bewegung nach unten; bei „Bewegung reduzieren“ sofort. inert: kein zweites Tippen während der Bewegung.
  let schliesst = false;
  const sofortZu = () => { if (d.open) d.close(); };
  const zu = () => {
    if (schliesst) return;
    schliesst = true;
    if (beimZugehen) beimZugehen(); // sofort, noch vor der Bewegung
    if (d.contains(document.activeElement)) document.activeElement.blur(); // laufende Eingabe noch übernehmen
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { sofortZu(); return; }
    d.inert = true;
    d.classList.add('geht');
    setTimeout(sofortZu, 160);
  };
  d.append(h('div', { class: 'sheet-kopf' }, h('h2', null, titel), h('button', { type: 'button', class: 'sheet-zu', 'aria-label': 'Schließen', onclick: zu }, '✕')), h('div', { class: 'sheet-inhalt' }, inhalt));
  d.addEventListener('click', (e) => { if (!fest && e.target === d && e.clientY < d.getBoundingClientRect().top) zu(); });
  window.addEventListener('hashchange', sofortZu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  let abmelden = () => {};
  d.addEventListener('close', () => { abmelden(); window.removeEventListener('hashchange', sofortZu); d.remove(); if (beimSchliessen) beimSchliessen(); });
  document.body.append(d);
  d.showModal();
  abmelden = folgeTastatur(d);
  return { zu };
}

/** Rückfrage im eigenen Fenster statt confirm(). „Frage? Rest“ → Frage wird der Titel. Rückgabe: Promise<boolean> */
export function bestaetige(text, ja, gefahr = /löschen|verwerfen|entfernen|ersetzen|trennen|wiederherstellen/i.test(ja)) {
  return new Promise((fertig) => {
    let antwort = false;
    const [, titel, rest] = text.match(/^([^?]{1,70}\?)\s*([\s\S]*)$/) || [null, 'Bitte bestätigen', text];
    const f = sheet({ titel, beimSchliessen: () => fertig(antwort), inhalt: [
      rest ? h('p', { class: 'frage' }, rest) : null,
      h('div', { class: 'knopfreihe' },
        h('button', { type: 'button', class: 'knopf gross', onclick: () => f.zu() }, 'Abbrechen'),
        h('button', { type: 'button', class: `knopf gross ${gefahr ? 'gefahr' : 'haupt'}`, onclick: () => { antwort = true; f.zu(); } }, ja))] });
  });
}

/** Meldung im eigenen Fenster statt alert(). */
export function melde(text) {
  return new Promise((fertig) => {
    const f = sheet({ titel: 'Hinweis', beimSchliessen: () => fertig(), inhalt: [h('p', { class: 'frage' }, text), h('button', { type: 'button', class: 'knopf haupt gross breit', onclick: () => f.zu() }, 'OK')] });
  });
}

/** Farbe des Lichtscheins hinter dem Kopf: 'gruen' | 'gelb' | 'rot', sonst dezent. */
export function setzeSchein(status) {
  if (['gruen', 'gelb', 'rot'].includes(status)) document.body.dataset.schein = status;
  else delete document.body.dataset.schein;
}

/** Umschalter innerhalb eines Reiters: teile = [[adresse, name]], aktiv = adresse */
export const umschalter = (teile, aktiv) => h('nav', { class: 'umschalter', 'aria-label': 'Bereich' },
  teile.map(([adresse, name]) => h('a', { href: `#${adresse}`, class: adresse === aktiv ? 'an' : '', 'aria-current': adresse === aktiv ? 'page' : null }, name)));

/** Passt die Leiste nicht auf den Bildschirm, rückt der gewählte Unterreiter in die Mitte (nach dem Einhängen aufrufen). */
export function zeigeAktiven(leiste) {
  const a = leiste.querySelector('.an');
  if (a) leiste.scrollLeft = a.offsetLeft - (leiste.clientWidth - a.offsetWidth) / 2;
}

/**
 * Kleine Verlaufslinie ohne Achsen. punkte: [{ x: 'JJJJ-MM-TT', y }]
 * Wischen zeigt die Werte (wertText(y)); Antippen bleibt frei, weil die Karte darum meist ein Link ist.
 */
export function funke(punkte, label, wertText = (y) => fmt(y, 1)) {
  if (punkte.length < 2) return null;
  const ys = punkte.map((p) => p.y), lo = Math.min(...ys), hi = Math.max(...ys);
  const tage = diffTage(punkte[0].x, punkte.at(-1).x) || 1;
  const px = (p) => 3 + (diffTage(punkte[0].x, p.x) / tage) * 114, py = (p) => (hi === lo ? 24 : 5 + ((hi - p.y) / (hi - lo)) * 38);
  const weg = punkte.map((p, i) => `${i ? 'L' : 'M'}${px(p).toFixed(1)} ${py(p).toFixed(1)}`).join(' ');
  const svg = s('svg', { class: 'funke', viewBox: '0 0 120 48', role: 'img', 'aria-label': label }, phasenRechtecke(punkte[0].x, punkte.at(-1).x, (n) => 3 + (n / tage) * 114, 0, 48), s('path', { d: weg }));
  ablesbar(svg, { breite: 120, oben: 0, unten: 48, einzeln: true, nurWischen: true, werte: punkte.map((p) => ({ datum: p.x, x: px(p), y: py(p), klasse: 'c1', name: '', text: wertText(p.y) })) });
  return svg;
}
