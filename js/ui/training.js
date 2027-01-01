// Bildschirm "Training": Wochenplan, Einheit durchführen (mit Timern), Cardio eintragen,
// Liste aller Einheiten, Verlauf und Bestwert pro Übung.

import { S, heuteIso, neu, speichern, speichereEntwurf, beiVerlassen, meldung } from '../store.js';
import { h, karte, zahlFeld, textFeld, datumFeld, zeitFeld, diagramm, wahl as wahlFeld, STATUS_TEXT } from './dom.js';
import { bestaetige, sheet, halbring } from './bausteine.js';
import { nacht, schlafBedarf, schlafNote, dauerText } from '../core/schlaf.js';
import { FRAGEN, REGIONEN, checkGrenzen, checkStufe, fragtRegionen, checkText, wendeVorschlagAn, checkFelder, checkZeile } from '../core/check.js';
import { bearbeitenScreen, hatOffeneAenderung, uhrFelder } from './bearbeiten.js';
import { setzeUhr } from '../core/bearbeiten.js';
import { symbol, kachel, uebungsArt } from './symbole.js';
import { vorschaubild } from '../core/uebungsbilder.js';
import { ausfuehrungKnopf } from './ausfuehrung.js';
import { tagBewertung } from '../core/bewertung.js';
import { einheitText } from './tag.js';
import { minimalAktiv, planTag, planAuswahl } from '../core/ziele.js';
import { neueId, uebungsSchluessel, uebungsName, setzeVonHand } from '../core/state.js';
import { fmt, runde } from '../core/zahl.js';
import { satzText, uebungsVerlaeufe, vergleich, variante, zuletztSchwer, ergaenzePlanUebung, rekord, markiereRekorde, steigerungHinweis } from '../core/kraft.js';
import { urlaubHeute, urlaubEinheiten, urlaubVorschlag, gesternStudio, studioText } from '../core/urlaub.js';
import { modusTitel } from '../core/modus.js';
import { bandReihe, bandStufe, bandSteigerung, bandVorbelegung, istBandUebung, bandVerlauf } from '../core/band.js';
import { CARDIO_QUELLEN, UHR_FELDER, SCHMERZ, SCHMERZ_FRAGE, kmText, uhrText, pulsFehler, dauerText as cardioDauer, minutenAus, tempoText, laufVerlauf, istLauf, cardioStatistik, pulsVerlauf, istFussball } from '../core/cardio.js';
import { volumenText } from '../core/volumen.js';
import { pausenSignal } from '../core/signal.js';
import { haltenStand, haltenZeiten, haltenErgebnis, jeSeite } from '../core/halten.js';
import { wachhalter } from '../core/wach.js';
import { zeitBeiHaken, zeitZurueck, pauseBeginnt, pauseLaenger, pauseEndet, uebungenZumSpeichern, zeitAuswertung, berlinIso, dauerText as zeitText } from '../core/satzzeit.js';

// Bildschirm bleibt an, solange ein Training läuft (wird beim Verlassen wieder freigegeben).
const wach = wachhalter(navigator, document);
import { WT_LANG, WT_KURZ, wochentag, wochenTage, montag, de, deKurz, deMitTag, istDatum } from '../core/datum.js';

const enc = encodeURIComponent;
const CARDIO_ARTEN = ['Laufen', 'Laufband', 'Hallenfußball', 'Spaziergang', 'Radfahren', 'Sonstiges'];

// ---------- Hilfen ----------

const sortiert = () => [...S.state.trainings].sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));

function letzteUebung(name, bisDatum) {
  const key = uebungsSchluessel(name);
  for (const t of sortiert()) {
    if (t.typ !== 'kraft' || t.datum > bisDatum) continue;
    const u = (t.uebungen || []).find((x) => uebungsSchluessel(x.name) === key && x.saetze && x.saetze.length);
    if (u) return { datum: t.datum, uebung: u };
  }
  return null;
}

function bereich(wdhText) {
  const m = String(wdhText || '').match(/(\d+)(?:\s*-\s*(\d+))?/);
  return m ? { min: Number(m[1]), max: Number(m[2] || m[1]) } : null;
}

/** Vorgeschriebene Pause nach jedem Satz dieser Übung (Sekunden). */
const pauseVon = (u) => (typeof u.pause_sek === 'number' ? u.pause_sek : S.state.einstellungen.pauseSek);

/** "3 × 8-12", "2 × 40 Sek." oder – ohne Vorgabe für Wiederholungen – "4 Sätze". */
const satzZielText = (u) => (u.sek ? `${u.saetze} × ${u.sek} Sek.` : u.wdh ? `${u.saetze} × ${u.wdh}` : `${u.saetze} ${u.saetze === 1 ? 'Satz' : 'Sätze'}`);

function zielText(u) {
  return `${satzZielText(u)}${u.kg ? ` · ${fmt(u.kg, 1)} kg${u.kg_text ? ` (${u.kg_text})` : ''}` : ''}`;
}

/** Hinweis über einer Einheit (z. B. "Aufwärmen: 5 Min. Laufband oder Rad."), aus plan.einheitHinweise. */
function einheitHinweis(einheit) {
  const t = ((S.state.einstellungen.plan || {}).einheitHinweise || {})[einheit];
  return t ? h('div', { class: 'hinweis ruhig' }, t) : null;
}

/** Notiz einer Plan-Übung; bei Urlaubs-Einheiten wird "Ziel …" als "Ziel bis Einheit 3–4: …" hervorgehoben. */
function notizAnzeige(notiz, einheit) {
  if (!notiz) return null;
  if (!urlaubEinheiten(S.state.einstellungen).includes(einheit)) return h('p', { class: 'klein abstand' }, notiz);
  const teile = notiz.split(' · ');
  const ziel = teile.find((x) => /^Ziel\b/.test(x));
  const rest = teile.filter((x) => x !== ziel).join(' · ');
  return h('p', { class: 'klein abstand' }, ziel ? h('b', null, `Ziel bis Einheit 3–4: ${ziel.replace(/^Ziel\s*/, '')}`) : null, ziel && rest ? h('br') : null, rest || null);
}

/** Auswahl der Bandstärke für einen Satz (Reihenfolge aus den Einstellungen, stärkste Hilfe zuerst). */
function bandWahl(x, sichern) {
  const reihe = bandReihe(S.state.einstellungen);
  const optionen = [...reihe, ...(x.band && bandStufe(reihe, x.band) < 0 ? [x.band] : [])];
  const sel = h('select', { class: 'bandwahl', 'aria-label': 'Band', onchange: () => { x.band = sel.value; sichern(); } }, optionen.map((b) => h('option', { value: b }, b)));
  sel.value = x.band || reihe[0];
  if (!x.band) x.band = sel.value;
  return sel;
}

/** Kleines Symbol für geschätzte Strecken. */
const schaetzMarke = () => h('span', { class: 'schaetz', title: 'Strecke geschätzt' }, symbol('ungefaehr'));

// ---------- Bausteine für die Gestaltung ----------

const chip = (sym, text, klasse = '') => h('span', { class: `chip ${klasse}`.trim() }, sym ? symbol(sym) : null, text);

/** Sätze × Wiederholungen, Gewicht und Pause einer Plan-Übung als kleine Marken. */
function zielChips(u) {
  return h('div', { class: 'chips' },
    chip('wdh', satzZielText(u)),
    u.kg ? chip('gewicht', `${fmt(u.kg, 1)} kg${u.kg_text ? ` (${u.kg_text})` : ''}`) : null,
    u.band ? chip(null, `Band ${u.band}`) : null,
    chip('uhr', `Pause ${pauseVon(u)} s`),
  );
}

const einheitKachel = (t, groesse = '') => kachel(t.typ === 'kraft' ? 'Krafttraining' : t.art, groesse);

// ---------- Steigerung je Übung ----------

const trendMarke = (v) => h('span', { class: `marke s-${v.richtung > 0 ? 'gruen' : v.richtung < 0 ? 'gelb' : 'grau'}` }, `${v.richtung > 0 ? '↑' : v.richtung < 0 ? '↓' : '='} ${v.text}`);

/** Vorschaubild einer Übung, ohne Bild die Kachel mit dem Symbol. */
function vorschauKachel(name, groesse = '') {
  const bild = vorschaubild(S.state, name);
  const klasse = `vkachel ${groesse}`.trim();
  return bild ? h('img', { class: klasse, src: bild, alt: '', width: 64, height: 64, decoding: 'async' }) : kachel(name, groesse || klasse);
}

/** Liste aller Übungen: letzter Stand (Gewicht × Wiederholungen) und Veränderung. Auch auf "Fortschritt". */
export function steigerungKarte() {
  const verlaeufe = uebungsVerlaeufe(S.state);
  return karte('Steigerung je Übung',
    verlaeufe.length ? h('div', { class: 'liste' }, verlaeufe.map((v) => {
      const l = v.eintraege.at(-1);
      const vor = v.eintraege.at(-2);
      const erste = v.eintraege[0];
      return h('a', { href: `#training/uebung/${enc(v.key)}` },
        vorschauKachel(v.name, 'klein'),
        h('span', { class: 'wachs' }, h('b', null, v.name),
          h('div', { class: 'klein' }, `${satzText(l.saetze)} · ${deKurz(l.datum)}`),
          v.eintraege.length > 2 ? h('div', { class: 'klein' }, `seit ${deKurz(erste.datum)}: ${vergleich(erste, l).text}`) : null),
        vor ? trendMarke(vergleich(vor, l)) : h('span', { class: 'marke neutral' }, 'neu'),
        h('span', { class: 'pfeil' }, '›'));
    })) : h('p', { class: 'leer' }, 'Noch keine Krafteinheiten. Nach dem ersten Training erscheint hier jede Übung mit Gewicht und Wiederholungen.'),
    verlaeufe.length ? h('p', { class: 'klein abstand' }, 'Die Marke zeigt die Veränderung zur vorherigen Einheit. Tippe auf eine Übung für den ganzen Verlauf.') : null,
  );
}

// ---------- Übersicht ----------

/** Die laufende Woche als Leiste: je Tag Symbol des Plans, Farbe = Status des Bereichs Training. */
function wochenLeiste(d) {
  return h('div', { class: 'woche' }, wochenTage(montag(d)).map((tag, i) => {
    const b = tagBewertung(S.state, tag, d);
    const p = b.plan;
    const sym = !p ? 'ruhe' : p.typ === 'laufband' ? 'laufen' : p.typ === 'fussball' ? 'ball' : 'hantel';
    const kurz = !p ? 'frei' : p.typ === 'laufband' ? `${p.minuten || 30}′` : p.typ === 'fussball' ? 'Spiel' : `${(p.einheit || '').replace(/^Kraft\s+/i, '')}${p.typ === 'bonus' ? '+' : ''}`;
    return h('a', { class: `wtag s-${b.training}${tag === d ? ' heute' : ''}`, href: `#tag/${tag}`, 'aria-label': `${WT_LANG[i]}: ${p ? p.text || p.typ : 'kein Trainingsziel'}, ${STATUS_TEXT[b.training]}` },
      h('span', { class: 'wt' }, WT_KURZ[i]),
      symbol(sym),
      h('span', { class: 'wk' }, kurz),
      b.zusatz ? h('span', { class: 'wstern' }, '★') : null,
    );
  }));
}

const MAX_VORSCHAU = 6;
/** Eine Zeile mit Vorschaubildern; passt nicht alles hinein, zählt die letzte Kachel den Rest („+N“). Ohne Bild: Symbol. */
function vorschauReihe(liste) {
  const zeigen = liste.length > MAX_VORSCHAU ? liste.slice(0, MAX_VORSCHAU - 1) : liste;
  const rest = liste.length - zeigen.length;
  return h('div', { class: 'evorschau' },
    zeigen.map((u) => vorschauKachel(u.name)),
    rest ? h('span', { class: 'vkachel mehr', 'aria-label': `und ${rest} weitere` }, `+${rest}`) : null);
}

/** Große Karte einer Kraft-Einheit: Buchstabe, Eckdaten und Vorschaubilder ihrer Übungen. */
function einheitKarte(name, d) {
  const liste = S.state.einstellungen.plan.einheiten[name];
  const p = planTag(S.state.einstellungen, d);
  const dran = urlaubHeute(S.state, d) ? urlaubVorschlag(S.state, d) === name && !sortiert().some((t) => t.typ === 'kraft' && t.datum === d) : planAuswahl(p).some((w) => w.einheit === name);
  const letzte = sortiert().find((t) => t.typ === 'kraft' && t.einheit === name);
  const laeuft = !!S.entwurf && S.entwurf.einheit === name;
  const m = name.match(/^Kraft\s+(\S)/i);
  return h('a', { class: `ekarte${dran ? ' dran' : ''}`, href: `#training/start/${enc(name)}${laeuft ? `/${S.entwurf.datum}` : ''}` },
    h('div', { class: 'zeile' },
      h('span', { class: 'ebuchstabe' }, (m ? m[1] : name.slice(0, 1)).toUpperCase()),
      h('div', { class: 'wachs' }, h('b', null, name), h('div', { class: 'klein' }, `${liste.length} Übungen · ${letzte ? `zuletzt ${deKurz(letzte.datum)}` : 'noch nie trainiert'}`)),
      laeuft ? h('span', { class: 'marke s-gelb' }, 'läuft') : dran ? h('span', { class: 'marke akzent' }, urlaubHeute(S.state, d) ? 'Vorschlag' : 'heute dran') : null,
      h('span', { class: 'pfeil' }, '›'),
    ),
    vorschauReihe(liste),
  );
}

function uebersicht() {
  const st = S.state;
  const d = heuteIso();
  const e = st.einstellungen;
  const minimal = minimalAktiv(e, d);
  const urlaub = urlaubHeute(st, d);
  const urlaubListe = urlaubEinheiten(e);
  // Im Urlaub stehen die Urlaubs-Einheiten oben
  const einheiten = urlaub ? [...urlaubListe, ...Object.keys(e.plan.einheiten).filter((n) => !urlaubListe.includes(n))] : Object.keys(e.plan.einheiten);
  const letzte = sortiert().slice(0, 6);
  const heutePlan = planTag(e, d);

  const knoten = h('div', null,
    S.entwurf ? h('a', { class: 'hinweis info', href: `#training/start/${enc(S.entwurf.einheit)}/${S.entwurf.datum}` }, `Laufendes Training: ${S.entwurf.einheit}`, h('small', null, 'Tippe hier, um fortzusetzen.')) : null,
    h('section', { class: 'karte' },
      h('h2', null, 'Diese Woche'),
      wochenLeiste(d),
      urlaub
        ? h('p', { class: 'klein abstand' }, h('b', null, `${modusTitel(urlaub.modus)}: `), `kein Wochenplan, ${studioText(urlaub)}. Jede Krafteinheit zählt.`)
        : h('p', { class: 'klein abstand' }, h('b', null, 'Heute: '), heutePlan ? heutePlan.text || heutePlan.einheit || '' : 'kein Trainingsziel'),
      urlaub && gesternStudio(st, d) ? h('p', { class: 'klein abstand' }, 'Gestern Studio – heute lieber Spaziergang.') : null,
      minimal ? h('p', { class: 'klein abstand' }, `Minimalversion aktiv: Kraft an den Pflichttagen je ${e.minimalKraft.minuten} Min. (erste ${e.minimalKraft.uebungen} Übungen), Laufband ohne Wertung.`) : null,
    ),
    !S.entwurf && planAuswahl(heutePlan).length > 1 && !sortiert().some((t) => t.typ === 'kraft' && t.datum === d)
      ? karte('Wie trainierst du heute?', h('div', { class: 'knopfreihe' }, planAuswahl(heutePlan).map((w) => h('a', { class: 'knopf haupt', href: `#training/start/${enc(w.einheit)}` }, w.text))))
      : null,
    h('h2', { class: 'abschnitt' }, 'Krafttraining'),
    einheiten.map((n) => einheitKarte(n, d)),
    h('h2', { class: 'abschnitt' }, 'Cardio eintragen'),
    h('div', { class: 'kacheln2' }, CARDIO_ARTEN.slice(0, 4).map((a) => h('a', { class: 'ckachel', href: `#training/cardio/${enc(a)}/${d}` }, kachel(a), h('span', null, a)))),
    steigerungKarte(),
    karte('Letzte Einheiten',
      letzte.length ? h('div', { class: 'liste' }, letzte.map(einheitZeile)) : h('p', { class: 'leer' }, 'Noch keine Einheiten'),
      st.trainings.length > 6 ? h('a', { class: 'knopf schmal breit abstand', href: '#training/liste' }, `Alle ${st.trainings.length} Einheiten`) : null,
    ),
    karte('Einheiten im Plan',
      einheiten.map((n) => h('details', null, h('summary', null, n),
        h('div', { class: 'liste' }, e.plan.einheiten[n].map((u) => h('li', { class: 'planzeile' },
          kachel(u.name, 'klein'),
          h('span', { class: 'wachs' }, h('b', null, u.name), zielChips(u),
            u.schwer && u.schwer.name ? h('div', { class: 'klein' }, `↑ anspruchsvoller: ${u.schwer.name}`) : null),
        ))),
      )),
      e.plan.progression ? h('p', { class: 'klein abstand' }, `Steigerung: ${e.plan.progression}`) : null,
      h('a', { class: 'knopf schmal breit abstand', href: '#mehr/plan' }, 'Trainingsplan bearbeiten'),
    ),
  );
  return { titel: 'Training', knoten };
}

const einheitZeile = (t) => h('a', { href: `#training/einheit/${t.id}` },
  einheitKachel(t, 'klein'),
  h('span', { class: 'wachs' }, h('b', null, t.typ === 'kraft' ? t.einheit : t.art),
    h('div', { class: 'klein' }, `${WT_LANG[wochentag(t.datum) - 1].slice(0, 2)}, ${deKurz(t.datum)}${cardioDauer(t) ? ` · ${cardioDauer(t)}` : ''}${kmText(t) ? ` · ${kmText(t)}` : ''}${t.ersetzt ? ' · ersetzt' : t.verkuerzt ? ' · verkürzt' : ''}`, t.km_geschaetzt && kmText(t) ? schaetzMarke() : null),
    tempoText(t, true) || uhrText(t) ? h('div', { class: 'klein' }, [tempoText(t, true), uhrText(t)].filter(Boolean).join(' · ')) : null),
  h('span', { class: 'pfeil' }, '›'));

function listeScreen() {
  const alle = sortiert();
  return { titel: 'Alle Einheiten', zurueck: 'training', knoten: karte(null, alle.length ? h('div', { class: 'liste' }, alle.map(einheitZeile)) : h('p', { class: 'leer' }, 'Noch keine Einheiten')) };
}

// ---------- Einheit durchführen ----------

/** Übungen einer Einheit für ein Datum. In der Minimalversion nur die ersten und mit kürzerer Zeit. */
function planListe(einheit, datum) {
  const e = S.state.einstellungen;
  const plan = e.plan.einheiten[einheit] || [];
  const p = planTag(e, datum);
  const gekuerzt = !!(minimalAktiv(e, datum) && p && p.typ === 'kraft');
  return { liste: gekuerzt ? plan.slice(0, e.minimalKraft.uebungen) : plan, gekuerzt, maxMin: gekuerzt ? e.minimalKraft.minuten : e.plan.maxMinuten || 30 };
}

function letzteZeile(name, datum) {
  const l = letzteUebung(name, datum);
  return l ? `Letztes Mal (${deKurz(l.datum)}): ${satzText(l.uebung.saetze)}${l.uebung.notiz ? ` – ${l.uebung.notiz}` : ''}` : 'Noch nie eingetragen – Startwerte aus dem Plan.';
}

/** Eine Übung für das laufende Training: einfache oder anspruchsvollere Version, vorbelegt mit den letzten Werten. */
function entwurfUebung(planUebung, datum, schwer) {
  const u = variante(planUebung, schwer);
  const l = letzteUebung(u.name, datum);
  const b = bereich(u.wdh);
  const zeit = !!u.sek;
  // Bänder: Stärke je Satz aus der letzten Einheit, sonst aus dem Plan; Steigerung = nächstes, schwächeres Band
  const band = istBandUebung(u, l ? l.uebung.saetze : []);
  const reihe = bandReihe(S.state.einstellungen);
  const bs = band && l ? bandSteigerung(u, l.uebung.saetze, reihe) : null;
  const hinweis = bs ? bs.text : l ? steigerungHinweis(u, l.uebung.saetze) : '';
  return {
    band,
    name: u.name, zeit, sekZiel: u.sek || null, planNotiz: u.notiz || '', ziel: zielText(u),
    satzZiel: satzZielText(u), kgZiel: u.kg ? `${fmt(u.kg, 1)} kg` : '',
    basis: planUebung.name, schwer: u.name !== planUebung.name, hatSchwer: !!(planUebung.schwer && planUebung.schwer.name),
    letzte: letzteZeile(u.name, datum),
    hinweis, notiz: '', pauseSek: pauseVon(u),
    saetze: Array.from({ length: u.saetze || 3 }, (_, i) => {
      const ls = l ? l.uebung.saetze[Math.min(i, l.uebung.saetze.length - 1)] : null;
      return zeit
        ? { sek: (ls && ls.sek) || u.sek, fertig: false }
        // neues, schwächeres Band: wieder unten im Wiederholungsbereich anfangen
        : { kg: ls ? ls.kg ?? 0 : u.kg ?? 0, wdh: bs && bs.band && ls && ls.wdh !== undefined && b ? b.min : ls && ls.wdh !== undefined ? ls.wdh : b ? b.min : null, fertig: false, ...(band ? { band: bs && bs.band ? bs.band : bandVorbelegung(u, l ? l.uebung.saetze : [], i) } : {}) };
    }),
  };
}

/** wahl[i] = true: von Übung i die anspruchsvollere Version nehmen. */
function neuerEntwurf(einheit, datum, live, wahl = [], saetze = [], check = null) {
  const { liste, gekuerzt, maxMin } = planListe(einheit, datum);
  const en = {
    einheit, datum, live, startMs: Date.now(), bereitLauf: 0, pauseBis: null, pauseGemeldet: true, zeitGemeldet: false,
    maxMin, gekuerzt, verkuerzt: false, notiz: '', dauer_min: null,
    uebungen: liste.map((u, i) => {
      const e = entwurfUebung(u, datum, !!wahl[i]);
      // Satzzahl aus dem Check vor dem Training (weniger Sätze)
      if (saetze[i]) e.saetze = e.saetze.slice(0, saetze[i]);
      return e;
    }),
  };
  if (check) en.check = check;
  return en;
}

// Auswahl auf der Übersicht vor dem Start (einfach/anspruchsvoll je Übung)
let vorb = { einheit: null, datum: null, wahl: [] };

/** Check vor dem Training: drei Fragen (5 = gut), danach Vorschlag annehmen oder normal trainieren. */
function checkKarte(einheit, datum, liste, erg) {
  const c = vorb.check;
  const zuruecksetzen = () => {
    if (vorb.wahlVorher) vorb.wahl = vorb.wahlVorher;
    vorb.wahlVorher = null; vorb.saetze = []; vorb.entscheidung = null;
  };
  const teile = [h('p', { class: 'klein' }, 'Drei kurze Fragen – 5 heißt immer „gut“. Danach schlägt die App vor, wie du heute trainierst.')];
  for (const f of FRAGEN) {
    teile.push(wahlFeld({ label: `${f.titel} (1 = ${f.eins}, 5 = ${f.fuenf})`, werte: [1, 2, 3, 4, 5], wert: c[f.feld] ?? null,
      onChange: (v) => { zuruecksetzen(); if (v === null) delete c[f.feld]; else c[f.feld] = v; neu(); } }));
    if (f.feld === 'schlaf' && vorb.schlafGemessen) teile.push(h('p', { class: 'klein abstand-u' }, `Vorbelegt aus der Messung: ${dauerText(vorb.schlafGemessen)} geschlafen. Ändere den Wert, wenn er sich anders anfühlt.`));
  }
  if (fragtRegionen(c)) {
    const knoepfe = REGIONEN.map((r) => h('button', { type: 'button', class: c.regionen.includes(r) ? 'an' : '', onclick: () => {
      zuruecksetzen();
      c.regionen = c.regionen.includes(r) ? c.regionen.filter((x) => x !== r) : [...c.regionen, r];
      neu();
    } }, r));
    teile.push(h('div', { class: 'feld' }, h('span', null, 'Wo hast du Muskelkater? (mehrere möglich)'), h('div', { class: 'wahl spalten3' }, knoepfe)));
  }
  if (erg) {
    const t = checkText(erg, c);
    teile.push(h('div', { class: `hinweis ${erg.stufe === 'normal' ? 'ruhig' : 'info'}` }, t.titel, h('small', null, t.grund), t.hinweis ? h('small', null, h('b', null, t.hinweis)) : null));
    const annehmen = () => {
      const r = wendeVorschlagAn(liste, vorb.wahl, erg, c);
      vorb.wahlVorher = [...vorb.wahl];
      vorb.wahl = r.wahl; vorb.saetze = r.saetze; vorb.entscheidung = 'angenommen';
      neu();
    };
    const normal = () => { vorb.entscheidung = 'normal'; neu(); };
    if (erg.stufe === 'normal') {
      // nichts anzunehmen: Plan bleibt, die anspruchsvollere Version ist je Übung wählbar
    } else if (vorb.entscheidung) {
      teile.push(h('div', { class: 'zeile' },
        h('span', { class: 'wachs fett' }, vorb.entscheidung === 'angenommen' ? '✓ Vorschlag übernommen' : 'Du trainierst heute normal'),
        h('button', { type: 'button', class: 'knopf schmal', onclick: () => { zuruecksetzen(); neu(); } }, 'Ändern')));
    } else if (erg.stufe === 'ersatz') {
      const ersetze = (art) => ersetzeDurch(art, einheit, datum, checkFelder(c, erg, true));
      teile.push(h('div', { class: 'knopfreihe' },
        h('button', { type: 'button', class: 'knopf haupt', onclick: () => ersetze('Spaziergang') }, symbol('gehen'), 'Spaziergang statt Kraft'),
        h('button', { type: 'button', class: 'knopf haupt', onclick: () => ersetze('Laufband') }, symbol('laufen'), 'Laufband statt Kraft')),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: normal }, 'Trotzdem normal trainieren'));
    } else {
      teile.push(h('div', { class: 'knopfreihe' },
        h('button', { type: 'button', class: 'knopf haupt', onclick: annehmen }, symbol('haken'), 'Vorschlag übernehmen'),
        h('button', { type: 'button', class: 'knopf', onclick: normal }, 'Trotzdem normal')));
    }
  }
  return karte('Check vor dem Training', teile);
}

/** Summe 3: Krafteinheit durch Spaziergang oder Laufband ersetzt. Zählt wie verkürzt (gelb, 50 %). */
async function ersetzeDurch(art, einheit, datum, check) {
  const t = { id: neueId(), typ: 'kraft', datum, einheit, dauer_min: null, verkuerzt: true, ersetzt: true, uebungen: [], notiz: `Durch ${art} ersetzt (Check vor dem Training)`, ...check };
  const i = S.state.trainings.findIndex((x) => x.typ === 'kraft' && x.datum === datum && x.einheit === einheit);
  if (i >= 0) {
    if (!await bestaetige(`Für ${de(datum)} gibt es schon eine Einheit „${einheit}“. Ersetzen?`, 'Ersetzen')) return;
    t.id = S.state.trainings[i].id;
    S.state.trainings[i] = t;
  } else S.state.trainings.push(t);
  speichern('trainings');
  vorb = { einheit: null, datum: null, wahl: [] };
  meldung(`${einheit} ersetzt – trag ${art} ein, wenn du fertig bist`);
  location.hash = `#training/cardio/${enc(art)}/${datum}`;
}

/** Übersicht einer Einheit VOR dem Start: Übungen ansehen, Version wählen, dann selbst starten. */
function vorbereitung(einheit, datum) {
  const live = datum === heuteIso();
  const { liste, gekuerzt, maxMin } = planListe(einheit, datum);
  if (vorb.einheit !== einheit || vorb.datum !== datum || vorb.wahl.length !== liste.length) {
    // Schlaf letzte Nacht aus der Messung vorbelegen (nur bestätigen oder ändern)
    const n = live ? nacht(S.state, datum) : null;
    const note = n ? schlafNote(n.stunden, schlafBedarf(S.state, datum)) : null;
    vorb = { einheit, datum, wahl: liste.map((u) => zuletztSchwer(S.state, u, datum)), saetze: [], check: { regionen: [], ...(note ? { schlaf: note } : {}) }, schlafGemessen: note ? n.stunden : null, entscheidung: null, wahlVorher: null };
  }
  const erg = live ? checkStufe(vorb.check, checkGrenzen(S.state.ziele, datum)) : null;
  const starte = () => {
    if (live) tonBereit();
    // Angenommen: bei "normal" gibt es nichts anzunehmen; sonst nur nach "Vorschlag übernehmen".
    const check = erg ? checkFelder(vorb.check, erg, erg.stufe === 'normal' || vorb.entscheidung === 'angenommen') : null;
    S.entwurf = neuerEntwurf(einheit, datum, live, vorb.wahl, vorb.entscheidung === 'angenommen' ? vorb.saetze : [], check);
    speichereEntwurf();
    vorb = { einheit: null, datum: null, wahl: [] };
    neu();
    window.scrollTo(0, 0);
  };
  const startKnopf = () => h('button', { type: 'button', class: 'knopf haupt breit gross', onclick: starte }, symbol('start'), live ? 'Training starten' : 'Sätze eintragen');
  const satzZahl = (i) => (vorb.entscheidung === 'angenommen' && vorb.saetze[i]) || variante(liste[i], vorb.wahl[i]).saetze || 3;
  const saetze = liste.reduce((n, _, i) => n + satzZahl(i), 0);
  const knoten = h('div', null,
    live && urlaubHeute(S.state, datum) && gesternStudio(S.state, datum) ? h('div', { class: 'hinweis warn' }, 'Gestern Studio – heute lieber Spaziergang.', h('small', null, 'Nur ein Hinweis: Du kannst trotzdem trainieren.')) : null,
    einheitHinweis(einheit),
    live ? checkKarte(einheit, datum, liste, erg) : null,
    h('section', { class: 'karte auftakt' },
      h('div', { class: 'esymbole' }, liste.map((u, i) => kachel(variante(u, vorb.wahl[i]).name, 'klein'))),
      h('p', { class: 'auftakt-titel' }, live ? 'Noch läuft keine Zeit' : `Nachtrag für ${deMitTag(datum)}`),
      h('p', { class: 'klein' }, live ? 'Sieh dir die Übungen an und wähle die Version. Die Zeit beginnt erst mit „Training starten“.' : 'Wähle die Versionen, die du gemacht hast.'),
      h('div', { class: 'chips mittig' }, chip('hantel', `${liste.length} Übungen`), chip('wdh', `${saetze} Sätze`), live ? chip('uhr', `max. ${maxMin} Min.`) : null),
      gekuerzt ? h('p', { class: 'klein' }, `Minimalversion: nur die ersten ${liste.length} Übungen.`) : null,
      h('div', { class: 'abstand' }, startKnopf()),
    ),
    liste.map((planUebung, i) => {
      const u = { ...variante(planUebung, vorb.wahl[i]), saetze: satzZahl(i) };
      const hat = !!(planUebung.schwer && planUebung.schwer.name);
      return h('section', { class: `karte ukarte k-${uebungsArt(u.name).farbe}` },
        h('div', { class: 'ukopf' },
          kachel(u.name, 'gross'),
          h('div', { class: 'wachs' },
            h('div', { class: 'unr' }, `Übung ${i + 1} von ${liste.length}${hat ? (vorb.wahl[i] ? ' · anspruchsvoll' : ' · einfach') : ''}`),
            h('h3', null, u.name)),
          ausfuehrungKnopf(u.name),
        ),
        zielChips(u),
        notizAnzeige(u.notiz, einheit),
        h('p', { class: 'klein abstand' }, letzteZeile(u.name, datum)),
        hat ? h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: () => { vorb.wahl[i] = !vorb.wahl[i]; neu(); } },
          symbol(vorb.wahl[i] ? 'pfeilRunter' : 'pfeilHoch'), vorb.wahl[i] ? `Einfacher: ${planUebung.name}` : `Anspruchsvoller: ${planUebung.schwer.name}`) : null,
      );
    }),
    startKnopf(),
  );
  return { titel: einheit, zurueck: live ? 'training' : `tag/${datum}`, knoten };
}

// ---------- Töne (Web Audio) ----------
// iOS erlaubt Töne erst nach einer Berührung. Deshalb wird der Audio-Kontext beim ersten Tippen im
// Training erzeugt bzw. fortgesetzt (tonBereit). Die Ausgabe läuft über das aktive Gerät, also auch Kopfhörer.
let audio = null;
function tonBereit() {
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      // Kurze Signale, die sich mit laufender Musik mischen, statt sie zu unterbrechen (neuere iOS-Versionen).
      try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch { /* nicht unterstützt */ }
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { /* kein Ton verfügbar */ }
}

/** Ein Ton auf der Audio-Uhr: startet in "inSek" Sekunden und dauert "dauer" Sekunden. */
function piep(inSek, dauer, frequenz) {
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = 'sine';
  o.frequency.value = frequenz;
  o.connect(g); g.connect(audio.destination);
  const t = audio.currentTime + inSek;
  const ende = t + Math.max(0.05, dauer);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.015);
  g.gain.setValueAtTime(0.5, Math.max(t + 0.02, ende - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, ende);
  o.start(t); o.stop(ende + 0.02);
  return o;
}

// Pausen-Signal: bei 3 und 2 Sekunden Rest ein kurzer Ton, in der letzten Sekunde ein langer bis zum Ende.
// Die Töne werden beim Start der Pause fest auf der Audio-Uhr eingeplant; das ist genauer als ein Zeitgeber.
let geplanteToene = [];
function signalAbbrechen() {
  for (const o of geplanteToene) { try { o.stop(); } catch { /* schon beendet */ } }
  geplanteToene = [];
}
/** Töne vor jedem der angegebenen Zeitpunkte (Pausenende bzw. Beginn und Ziel beim Halten). */
function signalPlanen(...enden) {
  signalAbbrechen();
  if (!audio || !enden[0]) return;
  const plane = () => {
    signalAbbrechen();
    try {
      geplanteToene = enden.flatMap((ende) => pausenSignal((ende - Date.now()) / 1000)).map((x) => piep(x.in, x.dauer, x.lang ? 1047 : 880));
    } catch { /* ignorieren */ }
  };
  if (audio.state === 'running') plane();
  else audio.resume().then(plane).catch(() => {});
}
function ton(anzahl = 2) {
  if (!audio) return;
  try {
    for (let i = 0; i < anzahl; i++) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(audio.destination);
      const t = audio.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.start(t); o.stop(t + 0.3);
    }
  } catch { /* ignorieren */ }
}

/**
 * Halte-Timer im Fenster: 5 Sekunden Vorlauf, dann herunterzählen; nach dem Ziel läuft er weiter hoch.
 * Übungen je Seite (Seitstütz): zwei Durchgänge, eingetragen wird die kürzere Seite. fertig(sek, beginnMs)
 */
function haltenFenster({ u, nr, ziel, fertig }) {
  const beide = jeSeite(u);
  const seiten = [];
  let tipp = 0, beginn = 0, takt = null, gespeichert = false;
  const feld = h('div', { class: 'halten' });
  const gross = (text, onclick, klasse = 'haupt') => h('button', { type: 'button', class: `knopf ${klasse} gross breit`, onclick }, text);
  const speichere = () => { const sek = haltenErgebnis(seiten); gespeichert = true; fenster.zu(); fertig(sek, beginn); };
  const stopp = () => {
    if (gespeichert) return;
    const { sek } = haltenStand(tipp, ziel, Date.now());
    if (sek < 1) return;
    clearInterval(takt); signalAbbrechen();
    seiten.push(sek);
    if (!beide || seiten.length === 2) { speichere(); return; }
    feld.replaceChildren(halbring({ wert: 1, ziel: 1, zahl: `${sek}`, unter: 'Sekunden, erste Seite' }), h('p', { class: 'frage mitte' }, 'Jetzt die andere Seite.'),
      gross('Andere Seite starten', los), gross('Nur eine Seite speichern', speichere, 'abstand'));
  };
  const anzeige = h('div');
  const fertigKnopf = gross('Fertig', stopp);
  function zeige() {
    const x = haltenStand(tipp, ziel, Date.now());
    fertigKnopf.disabled = x.sek < 1;
    anzeige.replaceChildren(halbring({ wert: x.anteil, ziel: 1, status: x.phase === 'halten' ? 'blau' : 'gruen', zahl: x.zahl,
      unter: x.phase === 'bereit' ? 'In Position gehen' : x.phase === 'halten' ? `Sekunden · ${x.sek} von ${ziel} gehalten` : `Ziel erreicht · ${x.sek} Sekunden` }));
  }
  function los() {
    tonBereit();
    tipp = Date.now();
    const z = haltenZeiten(tipp, ziel);
    if (!beginn) beginn = z.beginn;
    signalPlanen(z.beginn, z.ziel);
    clearInterval(takt); takt = setInterval(zeige, 100);
    zeige();
    feld.replaceChildren(beide ? h('p', { class: 'klein mitte' }, `Seite ${seiten.length + 1} von 2`) : '', anzeige, fertigKnopf);
  }
  const fenster = sheet({ titel: `${u.name} · Satz ${nr}`, fest: true, inhalt: feld, beimSchliessen: () => { clearInterval(takt); if (!gespeichert) signalAbbrechen(); } }); // gespeichert: Die Töne gehören schon zur neuen Satzpause
  los();
}

/** Reine Trainingszeit: angehaltene Zeit zählt nicht mit. */
const laufzeit = (en) => (en.angehaltenSeit || Date.now()) - en.startMs - (en.angehaltenMs || 0);
// Läuft die Zeit mit (statt Nachtrag)? Auch über Mitternacht; ab 12 Stunden gilt es als vergessen und die Dauer wird von Hand eingetragen.
const istLive = (en) => en.datum === heuteIso() ? en.live !== false && en.dauer_min === null : !!en.live && laufzeit(en) < 12 * 3600000;

const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Gerade beendete Einheit: Die Detailansicht ist dann die Zusammenfassung und fragt nach den Werten der Uhr
let geradeBeendet = null;

async function beende(nurBestaetigte) {
  const en = S.entwurf;
  const live = istLive(en);
  // Live-Training: je Satz Beginn, Dauer und gemessene Pause, je Übung die geplante Pause
  const uebungen = uebungenZumSpeichern(en, nurBestaetigte, live);
  const t = {
    id: neueId(), typ: 'kraft', datum: en.datum, einheit: en.einheit,
    ...(live ? { start: berlinIso(en.startMs), ende: berlinIso(Date.now()) } : {}),
    dauer_min: live ? Math.max(1, Math.round(laufzeit(en) / 60000)) : en.dauer_min,
    verkuerzt: !!en.verkuerzt, uebungen, notiz: en.notiz || '',
    ...(en.check || {}),
  };
  // Angepasster Vorschlag aus dem Check: vollständig = erledigt, vorher beendet = verkürzt.
  const offen = en.uebungen.some((u) => u.saetze.some((x) => !x.fertig));
  if (en.check && en.check.check_angenommen && en.check.check_vorschlag !== 'normal' && nurBestaetigte && offen) t.verkuerzt = true;
  const i = S.state.trainings.findIndex((x) => x.typ === 'kraft' && x.datum === t.datum && x.einheit === t.einheit);
  if (i >= 0) {
    if (!await bestaetige(`Für ${de(t.datum)} gibt es schon eine Einheit „${t.einheit}“. Ersetzen?`, 'Ersetzen')) return;
    t.id = S.state.trainings[i].id;
    S.state.trainings[i] = t;
  } else {
    S.state.trainings.push(t);
  }
  speichern('trainings');
  S.entwurf = null;
  speichereEntwurf();
  geradeBeendet = t.id;
  meldung('Training gespeichert');
  location.hash = `#training/einheit/${t.id}`;
}

function startScreen(einheit, datumArg) {
  const datum = istDatum(datumArg) ? datumArg : heuteIso();
  const zurueck = 'training';
  if (!S.state.einstellungen.plan.einheiten[einheit]) return { titel: 'Training', zurueck, knoten: h('p', { class: 'leer' }, `Die Einheit „${einheit}“ gibt es im Plan nicht.`) };

  if (S.entwurf && (S.entwurf.einheit !== einheit || S.entwurf.datum !== datum)) {
    return { titel: einheit, zurueck, knoten: karte('Es läuft noch ein Training',
      h('p', null, `${S.entwurf.einheit} vom ${de(S.entwurf.datum)} ist noch nicht abgeschlossen.`),
      h('div', { class: 'knopfreihe abstand' },
        h('a', { class: 'knopf haupt', href: `#training/start/${enc(S.entwurf.einheit)}/${S.entwurf.datum}` }, 'Fortsetzen'),
        h('button', { type: 'button', class: 'knopf gefahr', onclick: async () => { if (await bestaetige('Laufendes Training verwerfen?', 'Verwerfen')) { S.entwurf = null; speichereEntwurf(); neu(); } } }, 'Verwerfen'),
      )) };
  }
  if (!S.entwurf) return vorbereitung(einheit, datum);
  const en = S.entwurf;
  const live = istLive(en);
  const sichern = () => speichereEntwurf();

  const abschliessen = async () => {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const bestaetigt = en.uebungen.some((u) => u.saetze.some((x) => x.fertig));
    if (bestaetigt) {
      const offen = en.uebungen.reduce((n, u) => n + u.saetze.filter((x) => !x.fertig).length, 0);
      if (offen && !await bestaetige(`Training jetzt beenden? ${offen} ${offen === 1 ? 'Satz ist' : 'Sätze sind'} noch nicht bestätigt und ${offen === 1 ? 'wird' : 'werden'} nicht gespeichert.`, 'Beenden')) return;
      beende(true);
    } else if (await bestaetige('Du hast keinen Satz mit ✓ bestätigt. Alle Sätze so speichern, wie sie eingetragen sind?', 'Speichern')) {
      beende(false);
    }
  };

  // Timer: oben die ganze Einheit (anhalten/fortsetzen/beenden), darunter die Satzpause.
  const zeitEl = h('span', { class: 'gross zeit' }, '0:00');
  const pauseEl = h('span', { class: 'gross pause' }, '');
  const pauseTitel = h('div', { class: 'klein' }, 'Satzpause');
  const standardPause = () => S.state.einstellungen.pauseSek;
  const startePause = (sek) => { pauseBeginnt(en, laufzeit(en), sek); en.pauseSoll = sek; en.pauseBis = Date.now() + sek * 1000; en.pauseGemeldet = false; signalPlanen(en.pauseBis); };
  const haltKnopf = h('button', { type: 'button', class: 'knopf schmal', onclick: () => {
    if (en.angehaltenSeit) {
      en.angehaltenMs = (en.angehaltenMs || 0) + (Date.now() - en.angehaltenSeit);
      en.angehaltenSeit = null;
    } else {
      pauseEndet(en, laufzeit(en)); // Anhalten beendet die Satzpause
      en.angehaltenSeit = Date.now();
      en.pauseBis = null; en.pauseGemeldet = true; signalAbbrechen(); // Satzpause endet mit dem Anhalten
    }
    sichern(); tick();
  } }, 'Anhalten');
  const zeitBalken = h('i');
  const satzStand = h('span', { class: 'klein' });
  const zaehleSaetze = () => {
    const alle = en.uebungen.flatMap((u) => u.saetze);
    satzStand.textContent = `${alle.filter((x) => x.fertig).length}/${alle.length} Sätze`;
  };
  zaehleSaetze();
  const timer = h('div', { class: 'timer', 'data-laeuft': '1' },
    h('div', { class: 'zeile' },
      h('div', { class: 'wachs' }, h('div', { class: 'klein' }, `Einheit · max. ${en.maxMin} Min.`), h('div', { class: 'zeitzeile' }, zeitEl, satzStand)),
      h('div', { class: 'rechtsb' }, pauseTitel, pauseEl),
    ),
    h('div', { class: 'tbalken' }, zeitBalken),
    h('div', { class: 'knopfreihe' },
      haltKnopf,
      h('button', { type: 'button', class: 'knopf schmal', onclick: abschliessen }, 'Beenden'),
    ),
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { if (en.angehaltenSeit) return; tonBereit(); startePause(en.pauseSoll || standardPause()); sichern(); tick(); } }, 'Pause neu'),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { if (en.pauseBis) { tonBereit(); en.pauseBis += 15000; pauseLaenger(en, 15000); en.pauseGemeldet = false; signalPlanen(en.pauseBis); sichern(); tick(); } } }, '+15 s'),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { if (en.pauseBis) pauseEndet(en, laufzeit(en)); en.pauseBis = null; en.pauseGemeldet = true; signalAbbrechen(); sichern(); tick(); } }, 'Pause aus'),
    ),
  );
  function tick() {
    const jetzt = Date.now();
    const lauf = laufzeit(en);
    const haelt = !!en.angehaltenSeit;
    zeitEl.textContent = `${mmss(lauf)}${haelt ? ' ⏸' : ''}`;
    haltKnopf.textContent = haelt ? 'Fortsetzen' : 'Anhalten';
    haltKnopf.classList.toggle('haupt', haelt);
    timer.classList.toggle('angehalten', haelt);
    timer.classList.toggle('ueber', lauf >= en.maxMin * 60000);
    zeitBalken.style.width = `${Math.min(100, (lauf / (en.maxMin * 60000)) * 100)}%`;
    if (lauf >= en.maxMin * 60000 && !en.zeitGemeldet) { en.zeitGemeldet = true; sichern(); ton(3); }
    if (en.pauseBis) {
      const rest = en.pauseBis - jetzt;
      pauseEl.textContent = rest > 0 ? mmss(rest) : 'Weiter!';
      pauseTitel.textContent = `Satzpause · Soll ${en.pauseSoll || standardPause()} Sek.`;
      pauseEl.classList.toggle('fertig', rest <= 0);
      if (rest <= 0 && !en.pauseGemeldet) { en.pauseGemeldet = true; sichern(); }
    } else {
      pauseEl.textContent = '–';
      pauseTitel.textContent = 'Satzpause';
      pauseEl.classList.remove('fertig');
    }
  }
  if (live) {
    tick();
    const takt = setInterval(tick, 500);
    wach.an();
    beiVerlassen(() => { clearInterval(takt); signalAbbrechen(); wach.aus(); });
  }

  const wechsleVersion = (u) => {
    const planUebung = planListe(einheit, datum).liste.find((x) => x.name === u.basis);
    if (!planUebung) return;
    en.uebungen[en.uebungen.indexOf(u)] = entwurfUebung(planUebung, datum, !u.schwer);
    sichern(); neu();
  };

  const uebungKarte = (u) => {
    // Halte-Timer: beendet die Satzpause, trägt danach die gehaltenen Sekunden ein und bestätigt den Satz
    const halte = (x, i, zeile) => {
      if (x.fertig) return;
      if (en.angehaltenSeit) { meldung('Das Training ist angehalten. Tippe zuerst auf „Fortsetzen“.'); return; }
      if (en.pauseBis) { pauseEndet(en, laufzeit(en)); en.pauseBis = null; en.pauseGemeldet = true; sichern(); tick(); }
      haltenFenster({ u, nr: i + 1, ziel: x.sek || u.sekZiel || 30, fertig: (sek, beginnMs) => {
        x.sek = sek;
        zeile.querySelector('input').value = sek;
        en.bereitLauf = Math.max(0, laufzeit(en) - (Date.now() - beginnMs)); // Satz beginnt mit dem Halten
        zeile.querySelector('.ok').click();
      } });
    };
    const zeilen = h('div');
    const pips = h('div', { class: 'pips' });
    const zeichnePips = () => { pips.replaceChildren(...u.saetze.map((x) => h('i', { class: x.fertig ? 'an' : '' }))); zaehleSaetze(); };
    const zeichne = () => zeilen.replaceChildren(
      h('div', { class: `satz ${u.zeit ? 'zeit' : ''} ${u.zeit && live ? 'mit-halt' : ''}` }, h('span'), u.zeit ? h('span', { class: 'satzkopf' }, 'Sekunden') : [h('span', { class: 'satzkopf' }, u.band ? 'Band' : 'kg'), h('span'), h('span', { class: 'satzkopf' }, 'Wdh.')], h('span')),
      ...u.saetze.map((x, i) => {
        const zeile = h('div', { class: `satz ${u.zeit ? 'zeit' : ''} ${u.zeit && live ? 'mit-halt' : ''} ${x.fertig ? 'fertig' : ''} ${x.rekord && x.fertig ? 'rekord' : ''}` },
          h('span', { class: 'nr' }, i + 1),
          u.zeit
            ? [zahlFeld({ wert: x.sek, min: 0, max: 36000, onChange: (v) => { x.sek = v; sichern(); } }),
              live ? h('button', { type: 'button', class: 'halt', 'aria-label': `Halte-Timer für Satz ${i + 1} starten`, onclick: () => halte(x, i, zeile) }, symbol('start')) : null]
            : [u.band ? bandWahl(x, sichern) : zahlFeld({ wert: x.kg, min: 0, max: 1000, onChange: (v) => { x.kg = v ?? 0; sichern(); } }), h('span', { class: 'nr' }, '×'), zahlFeld({ wert: x.wdh, ganz: true, min: 0, max: 10000, onChange: (v) => { x.wdh = v; sichern(); } })],
          h('button', { type: 'button', class: 'ok', 'aria-label': `Satz ${i + 1} bestätigen`, onclick: () => {
            if (!x.fertig && !u.zeit && (x.wdh === null || x.wdh === undefined)) {
              meldung('Bitte zuerst die Wiederholungen eintragen.');
              const feld = [...zeile.querySelectorAll('input')].at(-1);
              if (feld) feld.focus();
              return;
            }
            if (x.fertig) zeitZurueck(en, x); // ✓ zurückgenommen
            x.fertig = !x.fertig;
            if (x.fertig && live) zeitBeiHaken(en, x, laufzeit(en), Date.now());
            zeile.classList.toggle('fertig', x.fertig);
            zeichnePips();
            // Neuer Bestwert? Verglichen wird mit allen früheren Einheiten und den schon bestätigten Sätzen von heute.
            x.rekord = false;
            if (x.fertig) {
              const key = uebungsSchluessel(u.name);
              const frueher = S.state.trainings.filter((t) => t.typ === 'kraft' && !(t.datum === en.datum && t.einheit === en.einheit))
                .flatMap((t) => (t.uebungen || []).filter((v) => uebungsSchluessel(v.name) === key).flatMap((v) => v.saetze || []))
                .filter((y) => !u.band || y.band === x.band); // mit Band: nur gleiches Band vergleichen
              if (frueher.length) {
                const r = rekord(u.zeit ? { sek: x.sek } : { kg: x.kg || 0, wdh: x.wdh }, [...frueher, ...u.saetze.filter((y) => y !== x && y.fertig && (!u.band || y.band === x.band)).map((y) => (u.zeit ? { sek: y.sek } : { kg: y.kg || 0, wdh: y.wdh }))]);
                if (r) { x.rekord = true; meldung(`Neuer Rekord: ${uebungsName(u.name)} ${r.text}`); }
              }
            }
            zeile.classList.toggle('rekord', !!x.rekord);
            if (x.fertig && live && !en.angehaltenSeit) { tonBereit(); startePause(u.pauseSek ?? standardPause()); tick(); }
            sichern();
          } }, symbol('haken')),
        );
        return zeile;
      }),
    );
    zeichne();
    zeichnePips();
    return h('section', { class: `karte ukarte k-${uebungsArt(u.name).farbe}` },
      h('div', { class: 'ukopf' },
        kachel(u.name, 'gross'),
        h('div', { class: 'wachs' },
          h('div', { class: 'unr' }, `Übung ${en.uebungen.indexOf(u) + 1} von ${en.uebungen.length}${u.hatSchwer ? (u.schwer ? ' · anspruchsvoll' : ' · einfach') : ''}`),
          h('h3', null, u.name),
          pips),
        ausfuehrungKnopf(u.name),
      ),
      h('div', { class: 'chips' }, chip('wdh', u.satzZiel || u.ziel), u.kgZiel ? chip('gewicht', u.kgZiel) : null, chip('uhr', `Pause ${u.pauseSek ?? standardPause()} s`)),
      notizAnzeige(u.planNotiz, en.einheit),
      h('p', { class: 'klein abstand' }, u.letzte),
      u.hinweis ? h('p', { class: 'klein erfolg' }, u.hinweis) : null,
      h('div', { class: 'abstand' }, zeilen),
      h('div', { class: 'knopfreihe abstand-u' },
        h('button', { type: 'button', class: 'knopf schmal', onclick: () => { const l = u.saetze.at(-1) || {}; u.saetze.push({ ...l, fertig: false }); sichern(); zeichne(); zeichnePips(); } }, '+ Satz'),
        h('button', { type: 'button', class: 'knopf schmal', onclick: () => { if (u.saetze.length > 1) { u.saetze.pop(); sichern(); zeichne(); zeichnePips(); } } }, '− Satz'),
      ),
      textFeld({ platzhalter: /band/i.test(u.name) ? 'Notiz (z. B. Bandstärke)' : 'Notiz (Tempo, Technik …)', wert: u.notiz, onChange: (v) => { u.notiz = v; sichern(); } }),
      u.hatSchwer ? h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: async () => {
        if (u.saetze.some((x) => x.fertig) && !await bestaetige('Für diese Übung sind schon Sätze bestätigt. Beim Wechsel der Version gehen sie verloren. Trotzdem wechseln?', 'Wechseln')) return;
        wechsleVersion(u);
      } }, symbol(u.schwer ? 'pfeilRunter' : 'pfeilHoch'), u.schwer ? `Zur einfachen Version: ${u.basis}` : 'Zur anspruchsvolleren Version') : null,
    );
  };

  // Eigene Übung hinzufügen: sofort im Training, auf Wunsch dauerhaft im Plan dieser Einheit
  const eigeneKarte = () => {
    const neuU = { name: '', saetze: 3 };
    const bekannte = uebungsVerlaeufe(S.state).map((v) => v.name);
    const nameFeld = h('input', { type: 'text', list: 'bekannte-uebungen', placeholder: 'Name der Übung', autocomplete: 'off', onchange: () => { neuU.name = nameFeld.value.trim(); } });
    const merken = h('input', { type: 'checkbox' });
    merken.checked = true;
    return h('section', { class: 'karte' }, h('h2', null, 'Eigene Übung hinzufügen'),
      nameFeld, h('datalist', { id: 'bekannte-uebungen' }, bekannte.map((n) => h('option', { value: n }))),
      h('div', { class: 'abstand' }, zahlFeld({ label: 'Sätze', wert: 3, ganz: true, min: 1, max: 20, onChange: (v) => { neuU.saetze = v || 3; } })),
      h('label', { class: 'hakenzeile' }, merken, h('span', { class: 'wachs' }, `Künftig immer in „${einheit}“`)),
      h('button', { type: 'button', class: 'knopf breit', onclick: () => {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        neuU.name = nameFeld.value.trim();
        if (!neuU.name) { meldung('Bitte einen Namen eintragen.'); return; }
        if (en.uebungen.some((u) => uebungsSchluessel(u.name) === uebungsSchluessel(neuU.name))) { meldung('Diese Übung ist schon in der Einheit.'); return; }
        const planUebung = { name: neuU.name, saetze: neuU.saetze, wdh: '', kg: null };
        en.uebungen.push(entwurfUebung(planUebung, datum, false));
        if (merken.checked && ergaenzePlanUebung(S.state.einstellungen.plan.einheiten, einheit, planUebung)) speichern('einstellungen');
        sichern();
        meldung(`${neuU.name} hinzugefügt`);
        neu();
      } }, '+ Übung hinzufügen'),
    );
  };

  const pauseWahl = h('select', { onchange: () => { S.state.einstellungen.pauseSek = Number(pauseWahl.value); speichern('einstellungen'); neu(); } },
    [30, 45, 60, 75, 90, 120, 180].map((sek) => h('option', { value: sek }, `${sek} Sekunden`)));
  pauseWahl.value = String(S.state.einstellungen.pauseSek);
  const verkuerztBox = h('input', { type: 'checkbox', onchange: () => { en.verkuerzt = verkuerztBox.checked; sichern(); } });
  verkuerztBox.checked = !!en.verkuerzt;

  const knoten = h('div', { class: 'live' },
    live ? timer : h('div', { class: 'hinweis ruhig' }, `Nachtrag für ${deMitTag(datum)}`),
    en.gekuerzt ? h('div', { class: 'hinweis ruhig' }, `Minimalversion: ${en.maxMin} Min., die ersten ${en.uebungen.length} Übungen.`) : null,
    einheitHinweis(en.einheit),
    en.uebungen.map(uebungKarte),
    eigeneKarte(),
    karte('Abschluss',
      live ? h('label', { class: 'feld' }, h('span', null, 'Standard-Pause (für Übungen ohne eigene Vorgabe)'), pauseWahl) : zahlFeld({ label: 'Dauer', einheit: 'Min.', wert: en.dauer_min, min: 0, max: 600, onChange: (v) => { en.dauer_min = v; sichern(); } }),
      h('label', { class: 'hakenzeile' }, verkuerztBox, h('span', { class: 'wachs' }, 'Verkürzt trainiert (zählt gelb)')),
      textFeld({ label: 'Notiz zur Einheit', wert: en.notiz, mehrzeilig: true, onChange: (v) => { en.notiz = v; sichern(); } }),
      h('button', { type: 'button', class: 'knopf haupt breit', onclick: abschliessen }, 'Training beenden und speichern'),
      h('button', { type: 'button', class: 'knopf gefahr breit abstand', onclick: async () => { if (await bestaetige('Training verwerfen? Die Eingaben gehen verloren.', 'Verwerfen')) { S.entwurf = null; speichereEntwurf(); location.hash = '#training'; } } }, 'Verwerfen'),
    ),
  );
  if (live) {
    knoten.addEventListener('pointerdown', () => {
      const neuBereit = !audio || audio.state !== 'running';
      tonBereit();
      if (neuBereit && en.pauseBis && en.pauseBis > Date.now()) signalPlanen(en.pauseBis);
    }, { passive: true });
  }
  return { titel: einheit, zurueck, knoten };
}

function nachtragScreen(datumArg) {
  const datum = istDatum(datumArg) ? datumArg : heuteIso();
  const einheiten = Object.keys(S.state.einstellungen.plan.einheiten);
  return { titel: 'Kraft nachtragen', zurueck: `tag/${datum}`, knoten: karte(deMitTag(datum),
    h('p', { class: 'klein abstand-u' }, 'Welche Einheit möchtest du eintragen?'),
    h('div', { class: 'knopfreihe' }, einheiten.map((n) => h('a', { class: 'knopf haupt', href: `#training/start/${enc(n)}/${datum}` }, n)))) };
}

// ---------- Cardio ----------

function cardioScreen(artArg, datumArg) {
  const f = { art: CARDIO_ARTEN.includes(artArg) ? artArg : 'Laufband', datum: istDatum(datumArg) ? datumArg : heuteIso(), dauer_min: null, zeit_sek: null, tempo_sek: null, km: null, km_geschaetzt: false, quelle: '', puls_schnitt: null, puls_max: null, kcal_aktiv: null, schmerz: null, notiz: '' };
  // Notiz an einem Lauftag aus dem Wochenplan; folgt Art und Datum, bis der Nutzer sie selbst ändert
  let ausPlan = '';
  const planNotiz = () => {
    const p = planTag(S.state.einstellungen, f.datum);
    if (f.notiz !== ausPlan) return;
    ausPlan = f.notiz = istLauf(f.art) && p && p.typ === 'laufband' ? p.text || '' : '';
  };
  const artWahl = h('select', { onchange: () => { f.art = artWahl.value; planNotiz(); zeichne(); } }, CARDIO_ARTEN.map((a) => h('option', { value: a }, a)));
  artWahl.value = f.art;
  const bild = h('div', { class: 'mitte abstand-u' });
  const felder = h('div');
  const tempo = h('div');
  const zeigeTempo = () => tempo.replaceChildren(f.km
    ? h('div', { class: 'feld' }, h('span', null, 'Tempo'), h('p', { class: 'fett', 'aria-live': 'polite' }, tempoText({ ...f }) || 'wird aus Strecke und Zeit berechnet'))
    : zeitFeld({ label: 'Tempo (ohne Strecke von Hand)', einheit: 'min/km', wert: f.tempo_sek, min: 120, max: 3600, onChange: (v) => { f.tempo_sek = v; } }));
  const geschaetzt = () => {
    const haken = h('input', { type: 'checkbox', onchange: () => { f.km_geschaetzt = haken.checked; if (istLauf(f.art)) zeigeTempo(); } });
    haken.checked = f.km_geschaetzt;
    return h('label', { class: 'hakenzeile' }, haken, h('span', { class: 'wachs' }, 'Strecke nur geschätzt (zählt nicht zu Bestwerten und km-Summen)'));
  };
  const quelle = () => {
    const q = h('select', { onchange: () => { f.quelle = q.value; } }, [h('option', { value: '' }, '– keine Angabe –'), ...CARDIO_QUELLEN.map((x) => h('option', { value: x }, x))]);
    q.value = f.quelle;
    return h('label', { class: 'feld' }, h('span', null, 'Quelle der Werte'), q);
  };
  const notiz = () => textFeld({ label: 'Notiz', wert: f.notiz, mehrzeilig: istLauf(f.art), onChange: (v) => { f.notiz = v; } });
  const strecke = (label, danach) => zahlFeld({ label, einheit: 'km', wert: f.km, min: 0, max: 500, onChange: (v) => { f.km = v; if (danach) danach(); } });
  function zeichne() {
    bild.replaceChildren(kachel(f.art, 'gross'));
    if (istLauf(f.art)) {
      zeigeTempo();
      felder.replaceChildren(
        h('div', { class: 'raster2' },
          strecke('Strecke', zeigeTempo),
          zeitFeld({ label: 'Zeit', wert: f.zeit_sek, min: 60, onChange: (v) => { f.zeit_sek = v; if (f.km) zeigeTempo(); } })),
        h('p', { class: 'klein abstand-u' }, 'Zeit: nur Ziffern tippen, 2830 wird 28:30.'),
        tempo,
        ...uhrFelder(f),
        wahlFeld({ label: SCHMERZ_FRAGE, werte: Object.keys(SCHMERZ), texte: Object.values(SCHMERZ), wert: f.schmerz, onChange: (v) => { f.schmerz = v; } }),
        notiz(),
        h('details', { class: 'abstand-u' }, h('summary', null, 'Mehr Angaben: Strecke geschätzt, Quelle'), geschaetzt(), quelle()));
    } else {
      felder.replaceChildren(
        h('div', { class: 'raster2' },
          zahlFeld({ label: 'Dauer', einheit: 'Min.', wert: f.dauer_min, min: 0, max: 1440, onChange: (v) => { f.dauer_min = v; } }),
          strecke('Strecke (optional)')),
        geschaetzt(),
        h('details', { class: 'abstand' }, h('summary', null, 'Mehr Angaben: Quelle, Puls, aktive Kalorien'), quelle(), ...uhrFelder(f)),
        notiz());
    }
  }
  planNotiz();
  zeichne();
  const knoten = karte('Cardio eintragen',
    bild,
    h('label', { class: 'feld' }, h('span', null, 'Art'), artWahl),
    datumFeld({ label: 'Datum', wert: f.datum, onChange: (v) => { f.datum = v; planNotiz(); zeichne(); } }),
    felder,
    h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      const lauf = istLauf(f.art);
      if (felder.querySelector('.falsch')) { meldung('Ein Feld enthält keinen gültigen Wert. Bitte korrigieren.'); return; }
      if (lauf && !f.zeit_sek) { meldung('Bitte die Zeit eintragen, zum Beispiel 28:30.'); return; }
      if (!lauf && !f.dauer_min) { meldung('Bitte die Dauer in Minuten eintragen.'); return; }
      if (pulsFehler(f)) { meldung(pulsFehler(f)); return; }
      const t = { id: neueId(), typ: 'cardio', datum: f.datum, art: f.art, dauer_min: lauf ? minutenAus(f.zeit_sek) : f.dauer_min, km: f.km };
      if (lauf) {
        t.zeit_sek = f.zeit_sek;
        if (!f.km && f.tempo_sek) t.tempo_min_km = runde(f.tempo_sek / 60, 3);
        if (f.schmerz) t.schmerz = f.schmerz;
      }
      if (f.km && f.km_geschaetzt) t.km_geschaetzt = true;
      if (f.quelle) t.quelle = f.quelle;
      for (const k of UHR_FELDER) if (typeof f[k] === 'number') t[k] = f[k];
      if (f.notiz) t.notiz = f.notiz;
      S.state.trainings.push(t);
      const p = planTag(S.state.einstellungen, f.datum);
      if (/fu(ß|ss)ball/i.test(f.art) && p && p.typ === 'fussball') { setzeVonHand(S.state, f.datum, 'fussball', true); speichern('tage'); }
      speichern('trainings');
      meldung(`${f.art} gespeichert`);
      location.hash = f.datum === heuteIso() ? '#heute' : `#tag/${f.datum}`;
    } }, 'Speichern'),
  );
  knoten.setAttribute('data-formular', '');
  return { titel: 'Cardio', zurueck: 'training', knoten };
}

// ---------- Detail einer Einheit ----------

/** Cardio: Werte der Einheit, Überblick über die Art (geschätzte Strecken getrennt), Puls-Verlauf bei Fußball. */
function cardioKarten(t) {
  const zeile = (name, wert, zusatz) => h('li', null, h('span', { class: 'wachs' }, name, zusatz ? h('div', { class: 'klein' }, zusatz) : null), h('span', { class: 'fett' }, wert));
  const s = cardioStatistik(S.state, t.art);
  const lauf = istLauf(t.art);
  const laeufe = lauf ? laufVerlauf(S.state).filter((x) => x.tempo !== null || x.puls !== null).reverse() : [];
  const verlauf = istFussball(t.art) ? pulsVerlauf(S.state) : [];
  return [
    karte('Werte',
      h('ul', { class: 'liste' },
        zeile(lauf ? 'Zeit' : 'Dauer', cardioDauer(t) || '–'),
        lauf ? zeile('Tempo', tempoText(t, true) || '–', tempoText(t) ? tempoText(t).split(' · ')[1] : null) : null,
        zeile('Strecke', kmText(t) ? h('span', null, kmText(t), t.km_geschaetzt ? schaetzMarke() : null) : '–', t.km_geschaetzt ? 'geschätzt – zählt nicht zu Bestwerten und km-Summen' : istFussball(t.art) ? 'beim Fußball freiwillig' : null),
        zeile('Puls Ø / max', `${t.puls_schnitt ?? '–'} / ${t.puls_max ?? '–'}`, t.puls_schnitt || t.puls_max ? 'Schläge pro Minute' : null),
        zeile('Aktive Kalorien', typeof t.kcal_aktiv === 'number' ? `${fmt(t.kcal_aktiv)} kcal` : '–'),
        t.schmerz ? zeile('Schmerzen', SCHMERZ[t.schmerz], 'Knie, Schienbein oder Achillessehne') : null,
        t.quelle ? zeile('Quelle', t.quelle) : null,
      )),
    s.anzahl > 1 ? karte(`Bisher: ${t.art}`,
      h('ul', { class: 'liste' },
        zeile('Einheiten', `${s.anzahl} · ${fmt(s.minuten)} Min.`),
        zeile('Strecke gemessen', `${fmt(s.km, 1)} km`, s.kmGeschaetzt ? `davon getrennt: geschätzt ca. ${fmt(s.kmGeschaetzt, 1)} km (${s.anzahlGeschaetzt}×)` : null),
        s.laengste ? zeile('Längste gemessene Strecke', `${fmt(s.laengste.km, 2)} km`, deKurz(s.laengste.datum)) : null,
        s.tempoSchnitt !== null ? zeile('Tempo Ø', tempoText(s.tempoSchnitt, true), 'nur gemessene Strecken') : null,
        s.bestesTempo ? zeile('Schnellstes Tempo', tempoText(s.bestesTempo.tempo, true), `${deKurz(s.bestesTempo.datum)} · nur gemessene Strecken`) : null,
        s.pulsSchnitt !== null ? zeile('Puls Ø über alle Einheiten', fmt(s.pulsSchnitt)) : null,
      )) : null,
    laeufe.length ? karte('Verlauf Laufen',
      h('div', { class: 'liste' }, laeufe.map((x) => h('a', { href: `#training/einheit/${x.t.id}` },
        h('span', { class: 'datumspalte' }, deKurz(x.t.datum)),
        h('span', { class: 'wachs' }, h('b', null, tempoText(x.t, true) || 'Tempo –'), h('div', { class: 'klein' }, [x.t.art, kmText(x.t), x.puls !== null ? `Puls Ø ${fmt(x.puls)}` : ''].filter(Boolean).join(' · '))),
        h('span', { class: 'pfeil' }, '›'))))) : null,
    verlauf.length ? karte('Puls beim Fußball',
      diagramm({ einheit: 'Schläge pro Minute', ablesen: { einheit: 'Schläge/Min.' }, serien: [
        { name: 'Ø', klasse: 'c1', radius: 4, dick: 3, punkte: verlauf.filter((v) => v.schnitt !== null).map((v) => ({ x: v.datum, y: v.schnitt })) },
        { name: 'max', klasse: 'c3', radius: 3, punkte: verlauf.filter((v) => v.max !== null).map((v) => ({ x: v.datum, y: v.max })) },
      ] }),
      h('p', { class: 'klein abstand' }, 'Ein sinkender Ø-Puls bei gleicher Spielzeit spricht für bessere Ausdauer.')) : null,
  ];
}

/** Satz- und Pausenzeiten einer Einheit (nur wenn live aufgezeichnet). */
function zeitKarte(t) {
  const a = zeitAuswertung(t);
  if (!a) return null;
  const zeile = (name, wert, zusatz) => h('li', null, h('span', { class: 'wachs' }, name, zusatz ? h('div', { class: 'klein' }, zusatz) : null), h('span', { class: 'fett' }, wert));
  return karte('Satz- und Pausenzeiten',
    h('ul', { class: 'liste' },
      zeile('Reine Satzzeit', zeitText(a.satzSek)),
      zeile('Pausenzeit gesamt', zeitText(a.pauseSek), a.gesamtSek ? `Training insgesamt ${zeitText(a.gesamtSek)}` : null),
      ...a.uebungen.filter((u) => u.pauseSchnitt !== null).map((u) => {
        const diff = u.pauseGeplant !== null ? u.pauseSchnitt - u.pauseGeplant : null;
        return zeile(u.name, `Ø ${u.pauseSchnitt} s`, u.pauseGeplant !== null ? `geplant ${u.pauseGeplant} s · ${diff === 0 ? 'genau wie geplant' : diff > 0 ? `${diff} s länger` : `${-diff} s kürzer`}` : 'Pause danach');
      })),
    h('p', { class: 'klein abstand' }, 'Satzbeginn = Ende der Satzpause (Timer abgelaufen oder „Pause aus“), Satzende = ✓. Bei Supersätzen zählt die Pause bis zum nächsten Satz, egal welcher Übung.'));
}

/** Zusammenfassung nach dem Training: Werte der Uhr eintragen (freiwillig). */
function uhrKarte(t) {
  const w = Object.fromEntries(UHR_FELDER.map((f) => [f, t[f] ?? null]));
  const felder = h('div', { 'data-formular': '' }, uhrFelder(w));
  return karte('Werte von der Uhr',
    h('p', { class: 'klein abstand-u' }, 'Freiwillig. Über „Bearbeiten“ kannst du sie auch später eintragen.'),
    felder,
    h('div', { class: 'knopfreihe' },
      h('button', { type: 'button', class: 'knopf', onclick: () => { geradeBeendet = null; neu(); } }, 'Überspringen'),
      h('button', { type: 'button', class: 'knopf haupt', onclick: () => {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        const f = felder.querySelector('.falsch') ? 'Ein Feld enthält keine gültige Zahl. Bitte korrigieren.' : pulsFehler(w);
        if (f) { meldung(f); return; }
        setzeUhr(S.state.trainings.find((x) => x.id === t.id) || t, w); // ein Abgleich kann den Stand inzwischen ersetzt haben
        geradeBeendet = null;
        speichern('trainings');
        neu();
      } }, 'Speichern')));
}

function einheitScreen(id) {
  const t = S.state.trainings.find((x) => x.id === id);
  if (!t) return { titel: 'Einheit', zurueck: 'training', knoten: h('p', { class: 'leer' }, 'Diese Einheit gibt es nicht mehr.') };
  const verlaeufe = t.typ === 'kraft' ? uebungsVerlaeufe(S.state) : [];
  const loesche = async () => {
    if (!await bestaetige('Diese Einheit endgültig löschen?', 'Löschen')) return;
    S.state.trainings = S.state.trainings.filter((x) => x !== t);
    speichern('trainings');
    location.hash = '#training';
  };
  const knoten = h('div', null,
    karte(deMitTag(t.datum),
      h('div', { class: 'ukopf' }, einheitKachel(t, 'gross'), h('h3', { class: 'wachs' }, einheitText(t))),
      t.notiz ? h('p', { class: 'klein abstand' }, t.notiz) : null,
      t.typ === 'kraft' && uhrText(t) ? h('p', { class: 'fett abstand' }, uhrText(t)) : null,
      volumenText(S.state, t) ? h('p', { class: 'klein abstand' }, volumenText(S.state, t)) : null,
      checkZeile(t) ? h('p', { class: 'klein abstand' }, checkZeile(t)) : null,
      t.typ === 'kraft' && (t.uebungen || []).length ? h('a', { class: 'knopf breit abstand', href: `#training/bearbeiten/${enc(t.id)}` }, hatOffeneAenderung(t) ? 'Weiter bearbeiten' : 'Bearbeiten') : null,
      hatOffeneAenderung(t) ? h('p', { class: 'klein abstand-s' }, 'Deine Änderungen sind noch nicht gespeichert.') : null,
      h('a', { class: 'knopf schmal breit abstand', href: `#tag/${t.datum}` }, 'Zum Tag'),
    ),
    t.typ === 'kraft' && geradeBeendet === t.id ? uhrKarte(t) : null,
    t.typ === 'cardio' ? cardioKarten(t) : null,
    t.typ === 'kraft' ? zeitKarte(t) : null,
    t.typ === 'kraft'
      ? (t.uebungen || []).map((u) => h('section', { class: `karte ukarte k-${uebungsArt(u.name).farbe}` },
        h('div', { class: 'ukopf abstand-u' },
          h('a', { class: 'ukopf wachs', href: `#training/uebung/${enc(uebungsSchluessel(u.name))}` }, kachel(u.name), h('h3', { class: 'wachs' }, u.name), h('span', { class: 'pfeil' }, '›')),
          ausfuehrungKnopf(u.name)),
        u.saetze && u.saetze.length ? h('p', { class: 'fett' }, satzText(u.saetze)) : null,
        (() => {
          // Vergleich mit der vorherigen Einheit, in der diese Übung vorkam
          const v = verlaeufe.find((x) => x.key === uebungsSchluessel(u.name));
          const i = v ? v.eintraege.findIndex((e) => e.id === t.id) : -1;
          if (i < 1) return null;
          const vor = v.eintraege[i - 1];
          return h('p', { class: 'zeile abstand' }, h('span', { class: 'wachs klein' }, `Davor (${deKurz(vor.datum)}): ${satzText(vor.saetze)}`), trendMarke(vergleich(vor, v.eintraege[i])));
        })(),
        u.notiz ? h('p', { class: 'klein' }, u.notiz) : null))
      : null,
    t.typ === 'kraft' ? h('button', { type: 'button', class: 'knopf breit abstand-u', onclick: () => { t.verkuerzt = !t.verkuerzt; speichern('trainings'); neu(); } }, t.verkuerzt ? 'Als vollständig markieren' : 'Als verkürzt markieren') : null,
    h('button', { type: 'button', class: 'knopf gefahr breit', onclick: loesche }, 'Einheit löschen'),
  );
  return { titel: t.typ === 'kraft' ? t.einheit : t.art, zurueck: 'training', knoten };
}

// ---------- Verlauf einer Übung ----------

function uebungScreen(key) {
  const verlauf = uebungsVerlaeufe(S.state).find((v) => v.key === key);
  if (!verlauf) return { titel: 'Übung', zurueck: 'training', knoten: h('p', { class: 'leer' }, 'Für diese Übung gibt es noch keine Einträge.') };
  const { name } = verlauf;
  const eintraege = markiereRekorde(verlauf.eintraege);
  const alle = eintraege.flatMap((e) => e.saetze);
  const art = alle.some((x) => x.kg > 0) ? 'kg' : alle.some((x) => x.wdh !== undefined) ? 'wdh' : 'sek';
  const mitBand = alle.some((x) => x.band);
  const wert = (x) => (art === 'kg' ? (x.kg || 0) * (x.wdh || 0) : art === 'wdh' ? x.wdh || 0 : x.sek || 0);
  const besterSatz = (saetze) => saetze.reduce((a, b) => (wert(b) > wert(a) ? b : a), saetze[0]);
  const text = (x) => (mitBand && x.band ? `Band ${x.band} × ${x.wdh ?? 0}` : art === 'kg' ? `${fmt(x.kg || 0, 1)} kg × ${x.wdh ?? 0}` : art === 'wdh' ? `${x.wdh} Wdh.` : `${x.sek} Sek.`);
  const best = eintraege.map((e) => ({ e, satz: besterSatz(e.saetze) })).reduce((a, b) => (wert(b.satz) > wert(a.satz) ? b : a));
  const einheit = art === 'kg' ? 'kg × Wdh. (bester Satz je Einheit)' : art === 'wdh' ? 'Wiederholungen (bester Satz)' : 'Sekunden (bester Satz)';

  const knoten = h('div', null,
    h('section', { class: `karte ukarte k-${uebungsArt(name).farbe}` }, h('div', { class: 'ukopf' }, kachel(name, 'gross'), h('div', { class: 'wachs' }, h('div', { class: 'unr' }, 'Bestwert'), h('div', { class: 'titelzahl' }, text(best.satz)), h('div', { class: 'klein' }, `am ${de(best.e.datum)}`)), ausfuehrungKnopf(name))),
    eintraege.length > 1 ? karte('Seit dem ersten Eintrag', h('p', { class: 'zeile' }, h('span', { class: 'wachs' }, `${satzText(eintraege[0].saetze)} → ${satzText(eintraege.at(-1).saetze)}`), trendMarke(vergleich(eintraege[0], eintraege.at(-1))))) : null,
    (() => {
      const reihe = bandReihe(S.state.einstellungen);
      const bv = bandVerlauf(eintraege, reihe);
      if (!bv.length) return null;
      return karte('Band', diagramm({ yMin: -0.3, yMax: reihe.length - 0.7, yTexte: reihe.map((b, i) => ({ y: i, text: b })),
        serien: [{ klasse: 'c2', radius: 4, stufen: true, punkte: bv.map((v) => ({ x: v.datum, y: v.stufe, text: v.wdh.join('/'), wertText: `${reihe[v.stufe]} · ${v.wdh.join('/')} Wdh.` })) }] }),
        h('p', { class: 'klein abstand' }, `Höher = weniger Hilfe. Zahlen = Wiederholungen der Sätze mit diesem Band. Ziel: ${reihe.at(-1)}.`));
    })(),
    art === 'kg' ? karte('Gewicht', diagramm({ einheit: 'kg (schwerster Satz je Einheit)', ablesen: { einheit: 'kg' }, stellen: 1, serien: [{ klasse: 'c2', radius: 4, punkte: eintraege.map((e) => ({ x: e.datum, y: e.maxKg })) }] })) : null,
    art !== 'sek' ? karte('Wiederholungen', diagramm({ einheit: 'Wiederholungen (alle Sätze zusammen)', ablesen: { einheit: 'Wdh.' }, yMin: 0, serien: [{ klasse: 'c3', radius: 4, punkte: eintraege.map((e) => ({ x: e.datum, y: e.wdhSumme })) }] })) : null,
    karte(art === 'kg' ? 'Gewicht × Wiederholungen' : 'Verlauf', diagramm({ einheit, yMin: 0, serien: [{ klasse: 'c1', radius: 4, punkte: eintraege.map((e) => ({ x: e.datum, y: wert(besterSatz(e.saetze)), wertText: text(besterSatz(e.saetze)) })) }] })),
    karte('Alle Einträge', h('div', { class: 'liste' }, [...eintraege].reverse().map((e, i, liste) => {
      const vor = liste[i + 1];
      return h('a', { href: `#training/einheit/${e.id}` },
        h('span', { class: 'datumspalte' }, deKurz(e.datum)),
        h('span', { class: 'wachs' }, h('b', null, satzText(e.saetze)), e.notiz ? h('div', { class: 'klein' }, e.notiz) : null,
          e.rekorde.length ? h('div', { class: 'rekordzeile' }, symbol('pokal'), `Rekord: ${[...new Set(e.rekorde.map((r) => r.text))].join(', ')}`) : null),
        vor ? trendMarke(vergleich(vor, e)) : null,
        h('span', { class: 'pfeil' }, '›'));
    }))),
  );
  return { titel: name, zurueck: 'training', knoten };
}

export function trainingScreen([sub, a, b]) {
  if (sub === 'start') return startScreen(a, b);
  if (sub === 'cardio') return cardioScreen(a, b);
  if (sub === 'nachtrag') return nachtragScreen(a);
  if (sub === 'einheit') return einheitScreen(a);
  if (sub === 'bearbeiten') return bearbeitenScreen(a);
  if (sub === 'uebung') return uebungScreen(a);
  if (sub === 'liste') return listeScreen();
  return uebersicht();
}
