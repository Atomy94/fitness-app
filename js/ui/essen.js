// Bildschirm "Essen": vier Mahlzeiten eines Tages, Tagesübersicht, Eintragen, Vorlagen. Adressen: #essen · #essen/DATUM
// Oberste Regel: schnell. Vorlage = „+ Essen“ und ein Tipp; zuletzt Verwendetes = „+ Essen“ und „+“ (mit der letzten Menge).
// essenEintragen() ist der einzige Weg, Essen einzutragen (auch vom Knopf „+ Essen“ auf "Heute").

import { S, heuteIso, neu, meldung, speichern } from '../store.js';
import { h, karte, textFeld, datumFeld } from './dom.js';
import { sheet, kennzahl, listenZeile, bestaetige, melde } from './bausteine.js';
import { naehrFelder } from './tag.js';
import { mengenRechner, lebensmittelFormular, suchFeld, kurz } from './lebensmittel.js';
import { tagBewertung, naehrwerte } from '../core/bewertung.js';
import { laufendeFarbe, naehrZiel } from '../core/lage.js';
import { alsAuswahl, neuesLebensmittel, barcodeLesen, suche } from '../core/lebensmittel.js';
import { quelleAm, quelleWahl, setzeTagQuelle, MAHLZEITEN, mahlzeitJetzt, eintraegeAm, auswahlVon, neuerEintrag, wiederhole, trageEin, ersetzeEintrag, loescheEintrag, mengeText, summe, zuletztVerwendet, letzteMenge, favoriten, speichereVorlage, vorlagenFuer, nutzeVorlage, vomVortag } from '../core/essen.js';
import { barcodeNorm } from '../core/barcode.js';
import { scannen, scanKnopf } from './scannen.js';
import { onlineSuchen } from './online.js';
import { berlinIso } from '../core/satzzeit.js';
import { fmt } from '../core/zahl.js';
import { plusTage, tagLang, istDatum, minutenBerlin, deMitTag } from '../core/datum.js';

const KURZ = { ges_fett_g: 'Gesättigt', kh_g: 'KH' };
const MAHLZEIT_KURZ = { Mittagessen: 'Mittag', Abendessen: 'Abend' };
const jetzt = () => berlinIso(Date.now());
const anzahl = (n) => `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`;
const kcalText = (s) => (s.werte.kcal === undefined ? '– kcal' : `${s.mindestens.includes('kcal') ? 'mind. ' : ''}${fmt(s.werte.kcal)} kcal`);

/** Umschalter für die vier Mahlzeiten */
function mahlzeitWahl(aktiv, onWahl) {
  const knoepfe = MAHLZEITEN.map((m) => h('button', { type: 'button', class: m === aktiv ? 'an' : '', onclick: () => {
    knoepfe.forEach((k, i) => k.classList.toggle('an', MAHLZEITEN[i] === m));
    onWahl(m);
  } }, MAHLZEIT_KURZ[m] || m));
  return h('div', { class: 'filter' }, knoepfe);
}

// ---------- Eintragen ----------

/** Fenster zum Eintragen. Ohne Angabe: heute, Mahlzeit nach Uhrzeit. */
export function essenEintragen({ datum = heuteIso(), mahlzeit = mahlzeitJetzt(minutenBerlin()) } = {}) {
  let ziel = mahlzeit;
  let text = '';
  let neuDabei = 0;
  const inhalt = h('div');

  const trage = (eintraege, name) => {
    trageEin(S.state, datum, eintraege);
    speichern('essen');
    neuDabei += eintraege.length;
    meldung(`${name} · ${kcalText(summe(eintraege))} → ${ziel}`);
  };

  /** Zeile: Antippen öffnet die Menge, „+“ trägt sofort mit der letzten Menge ein. */
  const zeile = (art, x, letzte) => {
    const a = alsAuswahl(x, art);
    const sofort = letzte && neuerEintrag(a, letzte.menge, letzte.einheit, ziel, jetzt());
    return h('li', { class: 'schnellzeile' },
      h('button', { type: 'button', class: 'wachs', onclick: () => zeigeMenge(art, x) },
        h('b', null, x.name), x.marke ? h('span', { class: 'klein' }, ` ${x.marke}`) : null,
        h('div', { class: 'klein' }, sofort ? `${mengeText(sofort, fmt)} · ${kcalText(summe([sofort]))}` : kurz(x, a.bezug === '100g' ? 'pro 100 g' : 'pro Portion'))),
      sofort ? h('button', { type: 'button', class: 'rundplus', 'aria-label': `${x.name} sofort eintragen`, onclick: () => { trage([{ ...neuerEintrag(a, letzte.menge, letzte.einheit, ziel, jetzt()) }], x.name); zeigeAuswahl(); } }, '+') : null);
  };
  const block = (titel, zeilen) => (zeilen.length ? [h('h2', { class: 'abschnitt' }, titel), h('ul', { class: 'liste' }, zeilen)] : null);

  function treffer() {
    const st = S.state;
    if (text.trim()) {
      const alle = [...st.lebensmittel.map((x) => ({ art: 'lebensmittel', x, name: x.name, marke: x.marke, barcode: x.barcode })), ...st.rezepte.map((x) => ({ art: 'rezept', x, name: x.name, marke: '' }))];
      const l = suche(alle, text).slice(0, 30);
      const code = l.length ? null : barcodeNorm(text);
      return [
        code ? h('button', { type: 'button', class: 'knopf haupt breit abstand-u', onclick: () => scan(code) }, 'Barcode nachschlagen') : null,
        l.length ? h('ul', { class: 'liste' }, l.map(({ art, x }) => zeile(art, x, letzteMenge(st, art, x.id)))) : h('p', { class: 'leer' }, `Nichts gefunden zu „${text.trim()}“`),
        code || text.trim().length < 2 ? null : h('button', { type: 'button', class: 'knopf breit abstand abstand-u', onclick: online }, 'Online suchen'),
        h('button', { type: 'button', class: 'plusknopf', onclick: zeigeNeu }, `+ Neues Lebensmittel „${text.trim()}“`)];
    }
    const vortag = eintraegeAm(st, datum, ziel).length ? [] : vomVortag(st, datum, ziel);
    const vorlagen = vorlagenFuer(st, ziel);
    const zuletzt = zuletztVerwendet(st, ziel, datum, 8);
    const fav = favoriten(st);
    if (!vortag.length && !vorlagen.length && !zuletzt.length && !fav.length) return [h('p', { class: 'leer' }, 'Suche oben nach einem Lebensmittel oder Rezept. Was du einträgst, steht beim nächsten Mal direkt hier.')];
    return [
      vortag.length ? h('button', { type: 'button', class: 'knopf breit', onclick: () => { trage(vortag.map((e) => wiederhole(st, e, ziel, jetzt())), 'Wie gestern'); fenster.zu(); } }, `Gestern wiederholen · ${kcalText(summe(vortag))}`) : null,
      block('Vorlagen', vorlagen.map((v) => h('li', { class: 'schnellzeile' }, h('button', { type: 'button', class: 'wachs', onclick: () => {
        const vorher = eintraegeAm(S.state, datum).length;
        nutzeVorlage(S.state, v, datum, ziel, jetzt());
        const dazu = eintraegeAm(S.state, datum).slice(vorher);
        speichern('essen', 'vorlagen');
        neuDabei += dazu.length;
        meldung(`${v.name} · ${kcalText(summe(dazu))} → ${ziel}`);
        fenster.zu();
      } }, h('b', null, v.name), h('div', { class: 'klein' }, `${kcalText(summe(v.eintraege))} · ${v.eintraege.map((e) => e.name).join(', ')}`)), h('span', { class: 'rundplus', 'aria-hidden': 'true' }, '+')))),
      block('Zuletzt verwendet', zuletzt.map((e) => zeile(e.art, (e.art === 'rezept' ? st.rezepte : st.lebensmittel).find((x) => x.id === e.ref), e))),
      block('Favoriten', fav.map(({ art, x }) => zeile(art, x, letzteMenge(st, art, x.id)))),
    ];
  }

  function zeigeAuswahl() {
    const liste = h('div');
    const zeige = () => liste.replaceChildren(...treffer().flat().filter(Boolean));
    zeige();
    inhalt.replaceChildren(h('div', { class: 'sheet-spalte' }, // Auswahl und Suche bleiben stehen, nur die Liste scrollt
      mahlzeitWahl(ziel, (m) => { ziel = m; zeige(); }),
      h('div', { class: 'zeile' }, h('div', { class: 'wachs' }, suchFeld(text, (t) => { text = t; zeige(); })), scanKnopf(() => scan())),
      h('div', { class: 'sheet-rollt' }, liste,
        neuDabei ? h('button', { type: 'button', class: 'knopf haupt gross breit abstand', onclick: () => fenster.zu() }, `Fertig · ${anzahl(neuDabei)}`) : null)));
  }

  /** Scannen oder nachschlagen; danach direkt die Menge. */
  const scan = (code = null) => scannen({ code, onLebensmittel: (l) => zeigeMenge('lebensmittel', l) });

  /** Textsuche bei Open Food Facts, nur auf Knopfdruck; danach direkt die Menge. */
  const online = () => onlineSuchen({ text: text.trim(), onLebensmittel: (l) => zeigeMenge('lebensmittel', l) });

  const zurueck = () => h('button', { type: 'button', class: 'knopf schmal abstand-u', onclick: zeigeAuswahl }, '‹ Zurück');

  function zeigeMenge(art, x) {
    const a = alsAuswahl(x, art);
    let wahl = null;
    const los = h('button', { type: 'button', class: 'knopf haupt gross breit', onclick: () => {
      const e = wahl && neuerEintrag(a, wahl.menge, wahl.einheit, ziel, jetzt());
      if (!e) return;
      trage([e], x.name);
      text = '';
      zeigeAuswahl();
    } }, `Eintragen → ${ziel}`);
    const rechner = mengenRechner(a, { ...(letzteMenge(S.state, art, x.id) || (a.einheiten[0].name === 'Packung' ? { menge: 100, einheit: 'g' } : {})), knapp: true, onChange: (w) => { wahl = w; los.disabled = !w; } });
    const stern = h('button', { type: 'button', class: 'knopf schmal', onclick: () => { x.favorit = !x.favorit; speichern(art === 'rezept' ? 'rezepte' : 'lebensmittel'); stern.textContent = favText(x); } }, favText(x));
    inhalt.replaceChildren(h('div', { class: 'zeile' }, zurueck(), h('span', { class: 'wachs' }), h('div', { class: 'abstand-u' }, stern)),
      h('p', { class: 'kartenzahl abstand-u' }, x.name, x.marke ? h('span', { class: 'klein' }, ` ${x.marke}`) : null), rechner, los);
  }

  function zeigeNeu() {
    const t = text.trim();
    const code = barcodeLesen(t);
    inhalt.replaceChildren(zurueck(), lebensmittelFormular(neuesLebensmittel(code ? { barcode: code } : { name: t }), (l) => zeigeMenge('lebensmittel', l)));
  }

  zeigeAuswahl();
  const fenster = sheet({ titel: datum === heuteIso() ? 'Essen eintragen' : `Essen am ${deMitTag(datum)}`, inhalt, beimSchliessen: () => { if (neuDabei) neu(); } });
}

const favText = (x) => (x.favorit ? '★ Favorit' : '☆ Favorit');

// ---------- Eintrag ändern ----------

function eintragFenster(datum, e) {
  let mahlzeit = e.mahlzeit;
  let wahl = null;
  let kopieDatum = heuteIso() === datum ? plusTage(datum, 1) : heuteIso();
  const a = auswahlVon(S.state, e);
  const einheitDa = a.einheiten.some((x) => x.name === e.einheit);
  const sichern = h('button', { type: 'button', class: 'knopf haupt gross breit', onclick: () => {
    const n = wahl && neuerEintrag(a, wahl.menge, wahl.einheit, mahlzeit, e.erstellt);
    if (!n) return;
    // Nur die Mahlzeit geändert: Die damals festgehaltenen Nährwerte bleiben
    ersetzeEintrag(S.state, datum, e.id, n.menge === e.menge && n.einheit === e.einheit ? { ...e, mahlzeit } : n);
    speichern('essen'); meldung('Eintrag geändert'); fenster.zu();
  } }, 'Speichern');
  const rechner = mengenRechner(a, { menge: einheitDa ? e.menge : e.gramm, einheit: einheitDa ? e.einheit : 'g', knapp: true, onChange: (w) => { wahl = w; sichern.disabled = !w; } });
  const fenster = sheet({ titel: e.name, beimSchliessen: neu, inhalt: [
    mahlzeitWahl(mahlzeit, (m) => { mahlzeit = m; }), rechner, sichern,
    h('div', { class: 'gruppe' }, datumFeld({ label: 'Auf anderen Tag kopieren', wert: kopieDatum, onChange: (v) => { kopieDatum = v; } }),
      h('button', { type: 'button', class: 'knopf schmal breit', onclick: () => {
        trageEin(S.state, kopieDatum, [wiederhole(S.state, e, mahlzeit, jetzt())]);
        speichern('essen'); meldung(`Kopiert auf ${deMitTag(kopieDatum)}`); fenster.zu();
      } }, 'Kopieren')),
    h('button', { type: 'button', class: 'knopf gefahr breit abstand', onclick: () => { loescheEintrag(S.state, datum, e.id); speichern('essen'); meldung('Eintrag gelöscht'); fenster.zu(); } }, 'Eintrag löschen'),
  ] });
}

// ---------- Vorlagen ----------

function alsVorlage(datum, mahlzeit) {
  let name = '';
  const speichere = async () => {
    if (document.activeElement) document.activeElement.blur(); // letzte Eingabe übernehmen
    if (!name) { await melde('Bitte gib der Vorlage einen Namen.'); return; }
    if (S.state.vorlagen.some((v) => v.name.toLowerCase() === name.toLowerCase()) && !await bestaetige(`Vorlage „${name}“ ersetzen? Es gibt sie schon.`, 'Ersetzen')) return;
    speichereVorlage(S.state, name, mahlzeit, eintraegeAm(S.state, datum, mahlzeit));
    speichern('vorlagen'); meldung('Vorlage gespeichert'); fenster.zu();
  };
  const fenster = sheet({ titel: `${mahlzeit} als Vorlage`, inhalt: [
    h('p', { class: 'klein abstand-u' }, eintraegeAm(S.state, datum, mahlzeit).map((e) => `${e.name} ${mengeText(e, fmt)}`).join(' · ')),
    textFeld({ label: 'Name', platzhalter: 'z. B. Overnight Oats', wert: '', onChange: (v) => { name = v; } }),
    h('button', { type: 'button', class: 'knopf haupt gross breit', onclick: speichere }, 'Vorlage speichern')] });
}

function vorlagenVerwalten() {
  const inhalt = h('div');
  const zeige = () => inhalt.replaceChildren(
    ...(S.state.vorlagen.length ? S.state.vorlagen.map((v) => h('div', { class: 'gruppe' },
      h('div', { class: 'zeile' },
        h('div', { class: 'wachs' }, textFeld({ platzhalter: 'Name', wert: v.name, onChange: (n) => { if (n) { v.name = n; speichern('vorlagen'); } else zeige(); } })),
        h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': `Vorlage ${v.name} löschen`, onclick: async () => {
          if (!await bestaetige(`Vorlage „${v.name}“ löschen?`, 'Löschen')) return;
          S.state.vorlagen = S.state.vorlagen.filter((x) => x.id !== v.id); speichern('vorlagen'); zeige();
        } }, '✕')),
      h('p', { class: 'klein abstand-s' }, `${kcalText(summe(v.eintraege))} · ${v.eintraege.map((e) => `${e.name} ${mengeText(e, fmt)}`).join(', ')}`)))
      : [h('p', { class: 'leer' }, 'Noch keine Vorlagen')]),
    h('p', { class: 'klein abstand' }, 'Neue Vorlage: Mahlzeit eintragen und dort „Als Vorlage“ antippen. Mit demselben Namen gespeichert, ersetzt sie die alte.'));
  zeige();
  sheet({ titel: 'Vorlagen', inhalt });
}

/** Tagessummen von Hand (Yazio), getrennt von den eigenen Einträgen. */
function tageswerteEintragen(datum) {
  let geaendert = false;
  const fenster = sheet({ titel: 'Tageswerte eintragen', beimSchliessen: () => { if (geaendert) { meldung('Tageswerte gespeichert'); neu(); } }, inhalt: [
    h('p', { class: 'klein abstand-u' }, quelleAm(S.state, datum) === 'app' ? 'Für diesen Tag zählen deine Einträge in der App. Die Summen hier werden getrennt gespeichert.' : 'Summen des ganzen Tages, z. B. aus Yazio.'),
    naehrFelder(datum, () => { geaendert = true; }),
    h('button', { type: 'button', class: 'knopf haupt gross breit abstand', onclick: () => fenster.zu() }, 'Fertig')] });
}

// ---------- Bildschirm ----------

function gesamtKarte(d) {
  const heute = d === heuteIso();
  const b = tagBewertung(S.state, d, heuteIso());
  const liste = naehrwerte(b);
  const rest = (feld, ziel, name, einheit) => {
    const n = liste.find((x) => x.feld === feld);
    const r = ziel - (n.wert || 0);
    return h('div', { class: 'wachs' }, h('div', { class: 'grosszahl' }, r < 0 ? `+${fmt(-r)}` : fmt(r), h('small', null, ` ${einheit}`)), h('div', { class: 'klein' }, r < 0 ? `${name} über Ziel` : `${name} übrig bis Ziel`));
  };
  return h('section', { class: 'karte haupt' },
    h('b', null, heute ? 'Heute gesamt' : 'Tag gesamt'),
    h('div', { class: 'zeile abstand' }, rest('kcal', b.ziele.kcal.ziel, 'Kalorien', 'kcal'), rest('eiweiss_g', b.ziele.eiweiss.ziel, 'Eiweiß', 'g')),
    h('div', { class: 'kennzahlen vier' }, liste.map((n) => {
      const z = naehrZiel(n.feld, b.ziele);
      const farbe = heute ? laufendeFarbe(n.feld === 'kcal' ? { ...n, zuWenig: n.wert < b.ziele.kcal.min } : n) : !n.status || n.status === 'leer' ? 'grau' : n.status;
      return kennzahl({ name: KURZ[n.feld] || n.name, wert: n.wert, ziel: z && z.wert, zielText: z ? z.text : 'kein Ziel', einheit: n.feld === 'kcal' ? '' : n.einheit, stellen: n.stellen, farbe, kompakt: true, mindestens: n.mindestens });
    })),
    b.tag.mindestens ? h('p', { class: 'klein abstand' }, '„mind.“: Bei einem Eintrag fehlt dieser Nährwert.') : null,
    quelleZeile(d, b.tag));
}

/** Woher die Werte kommen; hat der Tag beides, lässt sich die Quelle für diesen Tag umschalten. */
function quelleZeile(d, tag) {
  const quelle = quelleAm(S.state, d);
  const eintraege = eintraegeAm(S.state, d).length;
  const yazio = (S.state.tage[d] || {}).kcal;
  if (eintraege && (quelle === 'import' || yazio !== undefined)) {
    const andere = quelle === 'app' ? 'import' : 'app';
    return h('div', { class: 'zeile abstand' },
      h('span', { class: 'klein wachs' }, quelle === 'app' ? `Es zählt die App. Yazio: ${fmt(yazio)} kcal` : `Es zählt Yazio${yazio === undefined ? ' (noch keine Werte)' : ''}. App: ${kcalText(summe(eintraegeAm(S.state, d)))}`),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { setzeTagQuelle(S.state, d, andere); speichern('tage'); meldung(`Für diesen Tag zählt ${andere === 'app' ? 'die App' : 'Yazio'}`); neu(); } }, andere === 'app' ? 'App nehmen' : 'Yazio nehmen'));
  }
  if (tag.kcal === undefined || quelle !== 'import') return null;
  return h('p', { class: 'klein abstand' }, `Werte aus Yazio${tag.ungenau ? ', Eiweiß ungenau' : ''}.${quelleWahl(S.state.einstellungen, d) === 'auto' ? ' Mit deinem ersten Eintrag zählt für diesen Tag nur noch die App.' : ''}`);
}

function mahlzeitKarte(d, m) {
  const eintraege = eintraegeAm(S.state, d, m);
  const vortag = eintraege.length ? [] : vomVortag(S.state, d, m);
  const s = summe(eintraege);
  return h('section', { class: 'karte' },
    h('div', { class: 'zeile' }, h('b', { class: 'wachs' }, m), eintraege.length ? h('b', null, kcalText(s)) : null),
    eintraege.length ? h('div', { class: 'liste' }, eintraege.map((e) => listenZeile({ titel: e.name, unter: mengeText(e, fmt), rechts: h('span', { class: 'klein' }, kcalText(summe([e]))), onclick: () => eintragFenster(d, e) }))) : null,
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': `${m} eintragen`, onclick: () => essenEintragen({ datum: d, mahlzeit: m }) }, '+ Eintragen'),
      vortag.length ? h('button', { type: 'button', class: 'knopf schmal', onclick: () => {
        trageEin(S.state, d, vortag.map((e) => wiederhole(S.state, e, m, jetzt())));
        speichern('essen'); meldung(`${m} wie am Vortag eingetragen`); neu();
      } }, d === heuteIso() ? 'Gestern wiederholen' : 'Vortag wiederholen') : null,
      eintraege.length ? h('button', { type: 'button', class: 'knopf schmal', onclick: () => alsVorlage(d, m) }, 'Als Vorlage') : null));
}

export function essenScreen([datum] = []) {
  const heute = heuteIso();
  const d = istDatum(datum) ? datum : heute;
  const adresse = (x) => (x === heute ? '#essen' : `#essen/${x}`);
  return { titel: 'Essen', ueber: tagLang(d), knoten: h('div', null,
    h('div', { class: 'zeile abstand-u' },
      h('a', { class: 'knopf schmal', href: adresse(plusTage(d, -1)), 'aria-label': 'Vortag' }, '‹'),
      h('b', { class: 'wachs mitte' }, d === heute ? 'Heute' : d === plusTage(heute, -1) ? 'Gestern' : deMitTag(d)),
      h('a', { class: 'knopf schmal', href: adresse(plusTage(d, 1)), 'aria-label': 'Folgetag' }, '›')),
    gesamtKarte(d),
    MAHLZEITEN.map((m) => mahlzeitKarte(d, m)),
    karte(null, h('div', { class: 'liste' },
      listenZeile({ titel: 'Vorlagen', unter: 'Umbenennen und löschen', onclick: vorlagenVerwalten }),
      listenZeile({ titel: 'Tageswerte eintragen', unter: 'Summen des Tages aus Yazio', onclick: () => tageswerteEintragen(d) }))),
  ) };
}
