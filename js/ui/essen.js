// Bildschirm "Essen". Bis zum eigenen Tracking (Stufe 5) zeigt er die Tageswerte aus Yazio/Import.
//
// ANDOCKPUNKT für das Tracking: essenEintragen() ist der einzige Weg, Essen einzutragen. Der Knopf „+ Essen“
// auf "Heute" und die Knöpfe hier rufen nur diese Funktion auf. Stufe 5 ersetzt ihren Inhalt (Suche, Vorlagen,
// Mahlzeit) und fügt die Mahlzeiten-Karten an der Stelle des Platzhalters ein; der Rest bleibt.

import { S, heuteIso, neu, meldung } from '../store.js';
import { h, karte } from './dom.js';
import { sheet, kennzahl, listenZeile, plusKnopf } from './bausteine.js';
import { naehrFelder } from './tag.js';
import { tagBewertung, naehrwerte } from '../core/bewertung.js';
import { laufendeFarbe, naehrZiel } from '../core/lage.js';
import { fmt } from '../core/zahl.js';
import { plusTage, tagLang } from '../core/datum.js';

/** Essen eintragen. mahlzeit ist für Stufe 5 vorgesehen; bis dahin werden die Tageswerte erfasst. */
export function essenEintragen({ datum = heuteIso() } = {}) {
  let geaendert = false;
  const fenster = sheet({
    titel: 'Essen eintragen',
    inhalt: [
      h('p', { class: 'klein abstand-u' }, 'Trage die Summen des ganzen Tages ein. Einzelne Mahlzeiten kommen mit dem eigenen Tracking.'),
      naehrFelder(datum, () => { geaendert = true; }),
      h('button', { type: 'button', class: 'knopf haupt gross breit abstand', onclick: () => fenster.zu() }, 'Fertig'),
    ],
    beimSchliessen: () => { if (geaendert) { meldung('Tageswerte gespeichert'); neu(); } },
  });
}

const KURZ = { ges_fett_g: 'Gesättigt', kh_g: 'KH' };
const REIHEN = ['eiweiss_g', 'fett_g', 'ges_fett_g', 'kh_g', 'zucker_g', 'ballaststoffe_g', 'salz_g'];

function gesamtKarte(d) {
  const b = tagBewertung(S.state, d, d);
  const werte = Object.fromEntries(naehrwerte(b).map((n) => [n.feld, n]));
  const kcal = werte.kcal;
  const ziel = b.ziele.kcal.ziel;
  const rest = kcal.wert === null ? null : ziel - kcal.wert;
  return h('section', { class: 'karte haupt' },
    h('div', { class: 'zeile' },
      h('b', { class: 'wachs' }, 'Heute gesamt'),
      h('span', { class: 'rechtsb' }, h('b', { class: 'kartenzahl' }, kcal.wert === null ? '–' : fmt(kcal.wert)), h('span', { class: 'klein' }, ` / ${fmt(ziel)} kcal`))),
    h('div', { class: 'kennzahlen vier' },
      REIHEN.map((feld) => {
        const n = werte[feld];
        const z = naehrZiel(feld, b.ziele);
        return kennzahl({ name: KURZ[feld] || n.name, wert: n.wert, ziel: z && z.wert, zielText: z ? z.text : 'kein Ziel', einheit: n.einheit, stellen: n.stellen, farbe: laufendeFarbe(n), kompakt: true });
      }),
      kennzahl({ name: rest !== null && rest < 0 ? 'kcal drüber' : 'kcal übrig', wert: rest === null ? null : Math.abs(rest), ziel, anteilWert: kcal.wert, zielText: `Ziel ${fmt(ziel)}`, farbe: kcal.wert === null ? 'grau' : kcal.wert > b.ziele.kcal.gelbMax ? 'rot' : kcal.wert > b.ziele.kcal.max ? 'gelb' : 'gruen', kompakt: true }),
    ),
    b.tag.ungenau ? h('p', { class: 'klein abstand' }, 'Eiweiß ungenau.') : null,
  );
}

export function essenScreen() {
  const d = heuteIso();
  return { titel: 'Essen', ueber: tagLang(d), knoten: h('div', null,
    gesamtKarte(d),
    plusKnopf('Tageswerte eintragen', () => essenEintragen({ datum: d })),
    karte('Mahlzeiten', h('p', { class: 'fett' }, 'Eigenes Tracking folgt'),
      h('p', { class: 'klein abstand-s' }, 'Hier erscheinen später Frühstück, Mittagessen, Abendessen und Snacks. Bis dahin kommen die Werte aus Yazio über den Import.')),
    karte(null, h('div', { class: 'liste' },
      listenZeile({ titel: 'Lebensmittel', unter: 'Suchen, anlegen, Mengen berechnen', href: '#lebensmittel' }),
      listenZeile({ titel: 'Rezepte', unter: 'Mengen und Nährwerte nachschlagen', href: '#rezepte' }),
      listenZeile({ titel: 'Gestern', unter: 'Werte ansehen oder nachtragen', href: `#tag/${plusTage(d, -1)}` }),
    )),
  ) };
}
