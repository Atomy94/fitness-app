// Bildschirm "Einheit bearbeiten" (#training/bearbeiten/ID): Sätze und Notizen einer gespeicherten Krafteinheit ändern.
// Bestwerte, Steigerung, Kraft-Index und stand.md werden überall aus S.state.trainings berechnet und stimmen nach dem Speichern von selbst.

import { S, speichern, meldung } from '../store.js';
import { h, karte, zahlFeld, textFeld } from './dom.js';
import { bestaetige } from './bausteine.js';
import { symbol, kachel, uebungsArt } from './symbole.js';
import { bandReihe } from '../core/band.js';
import { bearbeitung, passtZu, istGeaendert, satzArt, neuerSatz, bearbeitungFehler, uebernehme } from '../core/bearbeiten.js';
import { deMitTag } from '../core/datum.js';

// Bleibt beim Wechsel des Bildschirms erhalten, bis gespeichert oder verworfen wird
let offen = null;

/** Die drei freiwilligen Felder der Uhr; ziel bekommt die Werte. Auch in der Zusammenfassung und bei Cardio benutzt. */
export const uhrFelder = (ziel) => [
  h('div', { class: 'raster2' },
    zahlFeld({ label: 'Ø-Puls', einheit: '/Min.', wert: ziel.puls_schnitt, ganz: true, min: 30, max: 230, onChange: (v) => { ziel.puls_schnitt = v; } }),
    zahlFeld({ label: 'Max. Puls', einheit: '/Min.', wert: ziel.puls_max, ganz: true, min: 30, max: 240, onChange: (v) => { ziel.puls_max = v; } })),
  zahlFeld({ label: 'Aktive Kalorien', einheit: 'kcal', wert: ziel.kcal_aktiv, ganz: true, min: 0, max: 10000, onChange: (v) => { ziel.kcal_aktiv = v; } }),
];

/** Gibt es zu dieser Einheit ungespeicherte Änderungen? */
export const hatOffeneAenderung = (t) => passtZu(offen, t) && istGeaendert(offen);

function bandAuswahl(x) {
  const reihe = bandReihe(S.state.einstellungen);
  const werte = [...(x.band ? [] : ['']), ...reihe, ...(x.band && !reihe.includes(x.band) ? [x.band] : [])];
  const sel = h('select', { class: 'bandwahl', 'aria-label': 'Band', onchange: () => { if (sel.value) x.band = sel.value; else delete x.band; } }, werte.map((b) => h('option', { value: b }, b || '–')));
  sel.value = x.band || '';
  return sel;
}

function uebungKarte(u, alt) {
  if (!u.saetze) u.saetze = [];
  const art = satzArt(alt.length ? alt : u.saetze);
  const zeilen = h('div');
  const wdhFeld = (x) => zahlFeld({ wert: x.wdh, ganz: true, min: 0, max: 10000, onChange: (v) => { x.wdh = v; } });
  const zeichne = () => zeilen.replaceChildren(...(u.saetze.length ? [
    h('div', { class: `satz${art === 'sek' ? ' zeit' : ''}` }, h('span'), art === 'sek' ? h('span', { class: 'satzkopf' }, 'Sekunden') : [h('span', { class: 'satzkopf' }, art === 'band' ? 'Band' : 'kg'), h('span'), h('span', { class: 'satzkopf' }, 'Wdh.')], h('span')),
    ...u.saetze.map((x, i) => h('div', { class: `satz${art === 'sek' ? ' zeit' : ''}`, role: 'group', 'aria-label': `${u.name}, Satz ${i + 1}` },
      h('span', { class: 'nr' }, i + 1),
      art === 'sek' ? zahlFeld({ wert: x.sek, min: 0, max: 36000, onChange: (v) => { x.sek = v; } })
        : [art === 'band' ? bandAuswahl(x) : zahlFeld({ wert: x.kg, min: 0, max: 1000, onChange: (v) => { x.kg = v ?? 0; } }), h('span', { class: 'nr' }, '×'), wdhFeld(x)],
      h('button', { type: 'button', class: 'weg', 'aria-label': `Satz ${i + 1} löschen`, onclick: () => { u.saetze.splice(i, 1); zeichne(); } }, '✕'))),
  ] : [h('p', { class: 'klein' }, 'Keine Sätze mehr: Die Übung wird beim Speichern aus dieser Einheit entfernt.')]));
  zeichne();
  return h('section', { class: `karte ukarte k-${uebungsArt(u.name).farbe}` },
    h('div', { class: 'ukopf abstand-u' }, kachel(u.name), h('h3', { class: 'wachs' }, u.name)),
    zeilen,
    h('button', { type: 'button', class: 'knopf schmal breit abstand-u', onclick: () => { u.saetze.push(neuerSatz(u.saetze.at(-1) || alt.at(-1))); zeichne(); } }, '+ Satz'),
    textFeld({ label: 'Notiz zur Übung', platzhalter: 'Tempo, Technik …', wert: u.notiz, onChange: (v) => { if (v) u.notiz = v; else delete u.notiz; } }));
}

export function bearbeitenScreen(id) {
  const t = S.state.trainings.find((x) => x.id === id);
  if (!t || t.typ !== 'kraft') return { titel: 'Einheit', zurueck: 'training', knoten: h('p', { class: 'leer' }, 'Diese Einheit gibt es nicht mehr.') };
  if (!passtZu(offen, t)) offen = bearbeitung(t);
  const b = offen;
  const vorher = JSON.parse(b.basis);
  const zurueck = `training/einheit/${t.id}`;
  const fertig = () => { offen = null; location.hash = `#${zurueck}`; };
  const uebungen = h('div', null, b.uebungen.map((u, i) => uebungKarte(u, vorher[i].saetze || [])));
  const felder = h('div', null, uebungen, karte('Werte von der Uhr (freiwillig)', uhrFelder(b.uhr)));
  const speichere = () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // laufende Eingabe übernehmen
    const f = felder.querySelector('.falsch') ? 'Ein Feld enthält keine gültige Zahl. Bitte korrigieren.' : bearbeitungFehler(b);
    if (f) { meldung(f); return; }
    if (istGeaendert(b)) {
      uebernehme(t, b);
      speichern('trainings');
      meldung('Änderungen gespeichert');
    }
    fertig();
  };
  const verwerfe = async () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (istGeaendert(b) && !await bestaetige('Änderungen verwerfen? Die Einheit bleibt, wie sie gespeichert ist.', 'Verwerfen')) return;
    fertig();
  };
  return { titel: 'Bearbeiten', ueber: `${t.einheit} · ${deMitTag(t.datum)}`, zurueck, knoten: h('div', null,
    h('p', { class: 'klein abstand-u' }, 'Gespeichert wird erst mit „Änderungen speichern“. Satzdauer, Pausen und Gesamtdauer aus dem Training bleiben erhalten.'),
    felder,
    h('button', { type: 'button', class: 'knopf haupt breit gross', onclick: speichere }, symbol('haken'), 'Änderungen speichern'),
    h('button', { type: 'button', class: 'knopf breit abstand', onclick: verwerfe }, 'Abbrechen'),
  ) };
}
