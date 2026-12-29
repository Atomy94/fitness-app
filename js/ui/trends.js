// Unterreiter „Trends“ (Fortschritt): Zeitraum-Auswahl und Kombi-Graph mit gemeinsamer Zeitachse.

import { S, heuteIso, neu, speichern } from '../store.js';
import { h, s, karte, phasenBild, phasenLegende } from './dom.js';
import { tempoKarte } from './tempo.js';
import { monatsKarte } from './monate.js';
import { kraftIndexKarte } from './kraftindex.js';
import { ablesbar, vorleseListe } from './ablesen.js';
import { fmt } from '../core/zahl.js';
import { deKurz, deMitTag, diffTage, plusTage, montag, MONATE } from '../core/datum.js';
import { dauerText, dauerKurz } from '../core/schlaf.js';
import { phasen, phasenZeit } from '../core/ereignisse.js';
import { ZEITRAEUME, REIHEN, trendWahl, trendZeitraum, trendReihen, trendTag, abschnitte, zeitMarken } from '../core/trends.js';

let gewaehlt = null; // angetippter Tag, bleibt beim Umschalten erhalten

function merke(aenderung) {
  S.state.einstellungen.trends = { ...trendWahl(S.state.einstellungen), ...aenderung };
  speichern('einstellungen');
  neu();
}

/** Zeitraum für alle Trend-Graphen. */
const zeitraumWahl = (wahl) => h('div', { class: 'filter', role: 'group', 'aria-label': 'Zeitraum' },
  ZEITRAEUME.map(([k, name]) => h('button', { type: 'button', class: k === wahl ? 'an' : '', 'aria-pressed': String(k === wahl), onclick: () => merke({ zeitraum: k }) }, name)));

const mitEinheit = (reihe, wert) => (reihe === 'schlaf' ? dauerText(wert) : `${fmt(wert, REIHEN[reihe].stellen, REIHEN[reihe].stellen > 0)}${REIHEN[reihe].einheit ? ` ${REIHEN[reihe].einheit}` : ''}`);

/** Alle Werte des angetippten Tages. */
function tagWerteTafel(datum, { von, bis }, waehle) {
  if (!datum) return h('p', { class: 'klein abstand' }, 'Wische über den Graphen oder tippe hinein, um alle Werte eines Tages zu sehen.');
  const d = heuteIso();
  const zeilen = trendTag(S.state, datum, d);
  const dabei = phasen(S.state, d).filter((p) => p.von <= datum && p.bis >= datum);
  const wo = plusTage(montag(datum), 6);
  const name = (z) => (z.reihe === 'kraft' ? `Krafteinheiten (Woche bis ${deKurz(wo)})` : REIHEN[z.reihe].name);
  // „zuletzt 29.11.: 98,5 · nächste 06.12.: 96,5“
  const messungen = (z) => [z.vom ? `zuletzt ${deKurz(z.vom)}: ${fmt(z.tag, 1, true)}` : '', z.naechste ? `nächste ${deKurz(z.naechste.datum)}: ${fmt(z.naechste.wert, 1, true)}` : ''].filter(Boolean).join(' · ');
  return h('div', { class: 'abstand' },
    h('div', { class: 'zeile' },
      h('button', { type: 'button', class: 'chip', 'aria-label': 'Tag davor', disabled: datum <= von, onclick: () => waehle(plusTage(datum, -1)) }, '‹'),
      h('div', { class: 'wachs mitte' }, h('strong', null, deMitTag(datum)), dabei.length ? h('div', { class: 'klein' }, dabei.map((p) => `${p.name} (${phasenZeit(p)})`).join(' · ')) : null),
      h('button', { type: 'button', class: 'chip', 'aria-label': 'Tag danach', disabled: datum >= bis, onclick: () => waehle(plusTage(datum, 1)) }, '›')),
    h('table', { class: 'tabelle abstand trtafel' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', { class: 'r' }, 'Tag'), h('th', { class: 'r' }, 'Ø 7 Tage'))),
      h('tbody', null, zeilen.map((z) => h('tr', null, h('td', null, name(z), z.reihe === 'bauch' && messungen(z) ? h('div', { class: 'klein' }, messungen(z)) : null),
        h('td', { class: 'r' }, z.tag === null ? '–' : `${z.mindestens ? 'mind. ' : ''}${mitEinheit(z.reihe, z.tag)}`),
        h('td', { class: 'r' }, z.schnitt === null || z.schnitt === undefined ? '–' : mitEinheit(z.reihe, z.schnitt)))))),
    h('a', { class: 'knopf schmal abstand', href: `#tag/${datum}` }, 'Tag öffnen'));
}

const B = 340, L = 36, R = 36, U = 22;

/** Kombi-Graph: oben Gewicht (links, kg) und Bauchumfang (rechts, cm), darunter je Reihe ein Streifen auf derselben Zeitachse. */
export function kombiGraph(reihen, an, zeitraum) {
  const { von, bis } = zeitraum;
  const tage = diffTage(von, bis);
  const sichtbar = an.filter((k) => reihen[k].length);
  if (!sichtbar.length) return h('p', { class: 'leer' }, an.length ? 'Noch keine Werte in diesem Zeitraum' : 'Schalte oben mindestens eine Reihe ein.');
  const vonLinks = (n) => L + (n / tage) * (B - L - R);
  const px = (d) => vonLinks(diffTage(von, d));
  const rund = (n) => n.toFixed(1);

  const el = h('div', { class: 'diagramm' });
  el.zeichne = () => {
    const bild = phasenBild(von, bis, vonLinks, B - R);
    // Lage der Felder: das obere für Gewicht und Bauch, dann je Reihe ein Streifen (Kalorien höher = unteres Drittel)
    const felder = [];
    let y = bild.kopf + 4;
    const oben = sichtbar.filter((k) => k === 'gewicht' || k === 'bauch');
    if (oben.length) { felder.push({ reihen: oben, y: y + 22, hoehe: 150 }); y += 150 + 22 + 10; }
    for (const k of sichtbar.filter((x) => !oben.includes(x))) { const hoch = k === 'kcal' ? 76 : 52; felder.push({ reihen: [k], y: y + 22, hoehe: hoch }); y += hoch + 22 + 10; }
    const unten = y - 10;
    const hoehe = unten + U;
    const svg = s('svg', { viewBox: `0 0 ${B} ${hoehe}`, role: 'img', class: 'antippbar', 'aria-label': `Verlauf ${sichtbar.map((k) => REIHEN[k].name).join(', ')}` });
    bild.zeichne(svg, unten);

    const bauchPunkte = [], werte = [], kraftWochen = []; // werte: für die Wisch-Anzeige
    const merkeWert = (k, datum, wert, wy) => werte.push({ datum, x: px(datum), y: wy, klasse: `tr-${k}`, name: `${REIHEN[k].name}${k === 'bauch' ? '' : k === 'kraft' ? ' (Woche)' : ' Ø 7 Tage'}`, text: mitEinheit(k, wert) });
    for (const f of felder) {
      const gemeinsam = f.reihen.length > 1;
      for (let i = 0; i <= (f.hoehe > 100 ? 4 : 2); i++) {
        const gy = f.y + (f.hoehe * i) / (f.hoehe > 100 ? 4 : 2);
        svg.append(s('line', { class: 'gitter', x1: L, x2: B - R, y1: rund(gy), y2: rund(gy) }));
      }
      for (const k of f.reihen) {
        const rechts = k === 'bauch';
        const punkte = reihen[k];
        const werte = [...punkte.map((p) => p.wert), ...(k === 'kcal' ? punkte.flatMap((p) => [p.min, p.max]) : []), ...(rechts ? [reihen.bauchZiel] : [])];
        let lo = Math.min(...werte), hi = Math.max(...werte);
        if (k === 'kraft') { lo = 0; hi = Math.max(4, hi); } else {
          const mindest = { gewicht: 1, bauch: 1, kcal: 200, eiweiss: 20, schritte: 1000, schlaf: 1 }[k];
          const mehr = Math.max(0, mindest - (hi - lo)) / 2 + Math.max(hi - lo, mindest) * 0.08;
          lo -= mehr; hi += mehr;
        }
        const py = (v) => f.y + (1 - (v - lo) / (hi - lo)) * f.hoehe;
        const klasse = `tr-${k}`;
        // Name und Skala in der Farbe der Reihe
        const titel = { gewicht: 'Gewicht kg', bauch: 'Bauch cm', kcal: 'Kalorien', eiweiss: 'Eiweiß g', schritte: 'Schritte', schlaf: 'Schlaf Std.', kraft: 'Krafteinheiten pro Woche' }[k];
        const zusatz = k === 'bauch' ? '' : k === 'kraft' ? '' : ' (Ø 7 Tage)';
        svg.append(s('text', { class: `trtext ${klasse}`, x: rechts ? B : 0, y: f.y - 11, 'text-anchor': rechts ? 'end' : 'start' }, titel + zusatz));
        const stufen = f.hoehe > 100 ? 4 : k === 'kraft' ? 2 : 1;
        for (let i = 0; i <= stufen; i++) {
          const v = lo + ((hi - lo) * i) / stufen;
          svg.append(s('text', { class: klasse, x: rechts ? B - R + 5 : L - 5, y: rund(py(v) + 3), 'text-anchor': rechts ? 'start' : 'end' }, k === 'schlaf' ? dauerKurz(v) : fmt(v, f.hoehe > 100 ? 1 : 0)));
        }
        if (k !== 'kraft') for (const p of punkte) merkeWert(k, p.datum, p.wert, py(p.wert));
        if (k === 'kraft') {
          for (const w of punkte) kraftWochen.push({ ...w, y: py(w.wert) });
          for (const w of punkte) {
            const a = Math.max(L, vonLinks(diffTage(von, w.datum) - 0.5) + 1), b = Math.min(B - R, vonLinks(diffTage(von, w.datum) + 6.5) - 1);
            if (w.wert && b > a) svg.append(s('rect', { class: `${klasse} trsaeule${w.laeuft ? ' laeuft' : ''}`, x: rund(a), y: rund(py(w.wert)), width: rund(b - a), height: rund(f.y + f.hoehe - py(w.wert)), rx: 2 }));
          }
          continue;
        }
        if (rechts) svg.append(s('line', { class: 'ziel tr-bauch', x1: L, x2: B - R, y1: rund(py(reihen.bauchZiel)), y2: rund(py(reihen.bauchZiel)) }),
          s('text', { class: 'ziel-t tr-bauch', x: gemeinsam ? L + 4 : B - R, y: rund(py(reihen.bauchZiel) - 4), 'text-anchor': gemeinsam ? 'start' : 'end' }, `Ziel Bauch ${fmt(reihen.bauchZiel)} cm`));
        for (const teil of rechts ? [punkte] : abschnitte(punkte)) {
          const linie = teil.map((p, i) => `${i ? 'L' : 'M'}${rund(px(p.datum))} ${rund(py(p.wert))}`).join(' ');
          if (k === 'kcal' && teil.length > 1) {
            svg.append(s('path', { class: 'trband', d: `${teil.map((p, i) => `${i ? 'L' : 'M'}${rund(px(p.datum))} ${rund(py(p.max))}`).join(' ')} ${[...teil].reverse().map((p) => `L${rund(px(p.datum))} ${rund(py(p.min))}`).join(' ')} Z` }),
              s('path', { class: `${klasse} trflaeche`, d: `${linie} L${rund(px(teil.at(-1).datum))} ${f.y + f.hoehe} L${rund(px(teil[0].datum))} ${f.y + f.hoehe} Z` }));
          }
          if (teil.length > 1) svg.append(s('path', { class: `${klasse} trlinie`, d: linie, 'stroke-width': k === 'gewicht' ? 3 : 2 }));
          else if (!rechts) svg.append(s('circle', { class: `${klasse} trpunkt`, cx: rund(px(teil[0].datum)), cy: rund(py(teil[0].wert)), r: 2.5 }));
        }
        if (rechts) for (const p of punkte) {
          bauchPunkte.push({ datum: p.datum, x: px(p.datum), y: py(p.wert) });
          svg.append(s('circle', { class: `${klasse} trpunkt`, cx: rund(px(p.datum)), cy: rund(py(p.wert)), r: punkte.length > 26 ? 2.5 : 4 }));
        }
      }
    }
    // Krafteinheiten zählen je Woche: an jedem anderen Haltepunkt mit anzeigen; ohne andere Reihen je Woche ein Haltepunkt
    const tageMitWert = [...new Set(werte.map((w) => w.datum))];
    for (const w of kraftWochen) {
      const so = plusTage(w.datum, 6);
      for (const t of tageMitWert.length ? tageMitWert.filter((x) => x >= w.datum && x <= so) : [w.datum < von ? von : w.datum]) merkeWert('kraft', t, w.wert, w.y);
    }

    zeitMarken(von, bis).forEach((m, i, alle) => svg.append(s('text', { x: rund(px(m.x)), y: hoehe - 6, 'text-anchor': m.art === 'monat' ? 'middle' : i === 0 ? 'start' : i === alle.length - 1 ? 'end' : 'middle' },
      m.art === 'monat' ? MONATE[Number(m.x.slice(5, 7)) - 1].slice(0, 3) + (m.x.slice(5, 7) === '01' ? ` ${m.x.slice(2, 4)}` : '') : deKurz(m.x))));

    const strich = s('line', { class: 'trwahl', y1: bild.kopf, y2: unten });
    svg.append(strich);
    const tafel = h('div', { 'aria-live': 'polite' });
    const waehle = (datum) => {
      gewaehlt = datum;
      strich.setAttribute('visibility', datum ? 'visible' : 'hidden');
      if (datum) { strich.setAttribute('x1', rund(px(datum))); strich.setAttribute('x2', rund(px(datum))); }
      tafel.replaceChildren(tagWerteTafel(datum, zeitraum, waehle));
    };
    // Bauchmessungen sind selten: in ihrer Nähe rastet die Anzeige genau auf dem Messtag ein
    ablesbar(svg, { breite: B, oben: bild.kopf, unten, werte, bevorzugt: bauchPunkte, onPunkt: (tag) => { if (tag !== gewaehlt) waehle(tag); } });
    waehle(gewaehlt && gewaehlt >= von && gewaehlt <= bis ? gewaehlt : null);

    const fehlt = an.filter((k) => !reihen[k].length);
    el.replaceChildren(svg, h('div', { class: 'dlegende' },
      sichtbar.includes('kcal') ? h('span', null, h('i', { class: 'trbandprobe' }), 'grüner Kalorienbereich') : null,
      fehlt.length ? h('span', null, `Noch keine Werte: ${fehlt.map((k) => REIHEN[k].name).join(', ')}`) : null),
    ...phasenLegende(bild), tafel, vorleseListe(werte));
  };
  el.zeichne();
  return el;
}

export function trendsScreen() {
  const d = heuteIso();
  const wahl = trendWahl(S.state.einstellungen);
  const zeitraum = trendZeitraum(S.state, wahl.zeitraum, d);
  const schalter = (k) => {
    const an = wahl.reihen.includes(k);
    return h('button', { type: 'button', class: `chip trschalter tr-${k}${an ? ' an' : ''}`, 'aria-pressed': String(an), onclick: () => merke({ reihen: Object.keys(REIHEN).filter((x) => (x === k ? !an : wahl.reihen.includes(x))) }) },
      h('i'), REIHEN[k].name);
  };
  return { titel: 'Fortschritt', knoten: h('div', null,
    zeitraumWahl(wahl.zeitraum),
    karte('Alles auf einer Zeitachse',
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Reihen' }, Object.keys(REIHEN).map(schalter)),
      h('div', { class: 'abstand' }, kombiGraph(trendReihen(S.state, zeitraum, d), wahl.reihen, zeitraum)),
      h('p', { class: 'klein abstand' }, 'Linien sind 7-Tage-Schnitte, der Bauchumfang zeigt einzelne Messungen. Kalorien, Eiweiß und Schritte von heute zählen erst ab morgen mit.')),
    tempoKarte(),
    kraftIndexKarte(zeitraum),
    monatsKarte(),
  ) };
}
