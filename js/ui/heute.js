// Bildschirm "Heute". Reihenfolge (mit dem Nutzer abgestimmt): Modus → Hauptkarte → Training | Schritte → fällige Hinweise
// → „Für heute noch“ → Gewicht → Schnelleingabe → Tageswertung → Schlaf. Status-Pille rechts im Kopf.

import { setzeSchein, halbring, kennzahl, statusPille, sheet, funke, melde } from './bausteine.js';
import { essenEintragen } from './essen.js';
import { tagesLage, laufendeFarbe, laufendeBereiche, naehrZiel, kcalRest } from '../core/lage.js';
import { gewichtKurz } from '../core/gewicht.js';
import { S, heuteIso, neu, setzeState, wechsleModus, speichern, meldung } from '../store.js';
import { h, karte, punkt, STATUS_TEXT } from './dom.js';
import { istLauf, steigerungMoeglich, STEIGERUNG_LAUF } from '../core/cardio.js';
import { tagFormular, einheitText } from './tag.js';
import { symbol } from './symbole.js';
import { tagBewertung, naehrwerte } from '../core/bewertung.js';
import { ausHealthData } from '../core/erstimport.js';
import { fmt } from '../core/zahl.js';
import { planAuswahl, planKurzname } from '../core/ziele.js';
import { abendVorschlag } from '../core/vorschlag.js';
import { tagWertung, streak } from '../core/wertung.js';
import { wertungBlock } from './wertung.js';
import { schlafKarte } from './schlaf.js';
import { schickenKnopf } from './schicken.js';
import { tagesText } from '../core/tagestext.js';
import { kcalStatus, eiweissStatus, sonntagsMessungOffen } from '../core/bewertung.js';
import { de, tagLang, stundeBerlin, diffTage, minutenBerlin } from '../core/datum.js';
import { schlafHinweis, dauerText } from '../core/schlaf.js';
import { urlaubHeute, rueckkehr, urlaubEinheiten, urlaubVorschlag, gesternStudio, studioText } from '../core/urlaub.js';
import { modusTitel, modusAm, zeitraumText } from '../core/modus.js';
import { fotosFaellig, fotoIntervall, morgenUrlaub } from '../core/fotos.js';
import { fotos } from '../fotos.js';

const vz = (n, st = 1) => (n === null || n === undefined ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n), st, true)}`);

const uhrzeitBerlin = () => { const m = minutenBerlin(); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const starten = (einheit) => `#training/start/${encodeURIComponent(einheit)}`;
const knopf = (text, href, klasse = 'weiss') => h('a', { class: `knopf ${klasse} schmal breit`, href }, text);
const erledigtListe = (b) => (b.einheiten.length ? h('div', { class: 'liste' }, b.einheiten.map((e) => h('a', { href: `#training/einheit/${e.id}` }, h('span', { class: 'wachs klein' }, einheitText(e)), h('span', { class: 'pfeil' }, '›')))) : null);
/** Halbe Karte „Training“: oben Text, unten die Knöpfe */
const trainingHalb = (titel, unter, liste, knoepfe) => h('section', { class: 'karte halb' }, h('h2', null, 'Training'),
  h('div', { class: 'kartenzahl' }, titel), unter ? h('div', { class: 'klein abstand-s' }, unter) : null, liste, h('div', { class: 'halb-unten' }, knoepfe));
/** Wie trainingHalb, aber für Plantage: Kurzname und eine Zeile Kurzinfo; Antippen öffnet den vollständigen Text. */
function planHalb(titel, unter, voll, liste, knoepfe) {
  const zeigen = () => sheet({ titel, inhalt: voll.filter(Boolean).map((t) => h('p', { class: 'frage' }, t)) });
  // Links auf der Karte (Starten, Eintragen, erledigte Einheiten) behalten ihre eigene Funktion
  return h('section', { class: 'karte halb antippbar', onclick: (e) => { if (!e.target.closest('a')) zeigen(); } }, h('h2', null, 'Training'),
    h('button', { type: 'button', class: 'plankopf', 'aria-label': `${titel}. Vollständigen Plan anzeigen` },
      h('span', { class: 'zeile' }, h('span', { class: 'wachs kartenzahl' }, titel), symbol('info')),
      unter ? h('div', { class: 'klein abstand-s einzeilig' }, unter) : null),
    liste, h('div', { class: 'halb-unten' }, knoepfe));
}
const fortsetzen = () => knopf('Fortsetzen', `${starten(S.entwurf.einheit)}/${S.entwurf.datum}`, 'haupt');

/** Urlaub: Training ohne Wochenplan – Studio-Zähler, Vorschlag A/B, weitere Einheiten im Fenster. */
function urlaubTrainingKarte(b, d, u) {
  const vorschlag = urlaubVorschlag(S.state, d);
  const andere = urlaubEinheiten(S.state.einstellungen).filter((n) => n !== vorschlag);
  const heuteKraft = b.einheiten.some((e) => e.typ === 'kraft' && !e.ersetzt);
  const waehlen = () => sheet({ titel: 'Training im Urlaub', inhalt: [
    h('p', { class: 'klein abstand-u' }, 'Kein Wochenplan: Jeder Tag mit Krafteinheit ist grün, alle anderen grau.'),
    [vorschlag, ...andere].filter(Boolean).map((n) => h('a', { class: `knopf breit abstand-u${n === vorschlag ? ' haupt' : ''}`, href: starten(n) }, n === vorschlag ? `${n} (Vorschlag)` : n)),
    h('a', { class: 'knopf breit', href: `#training/cardio/Spaziergang/${d}` }, 'Spaziergang eintragen')] });
  return trainingHalb(heuteKraft ? 'Erledigt ✓' : vorschlag || 'Frei', [studioText(u), !heuteKraft && gesternStudio(S.state, d) ? h('div', { class: 'warntext' }, 'Gestern Studio – heute lieber Spaziergang.') : null], erledigtListe(b),
    S.entwurf ? fortsetzen() : heuteKraft ? null : [vorschlag ? knopf('Starten', starten(vorschlag)) : null, h('button', { type: 'button', class: 'knopf schmal breit', onclick: waehlen }, 'Andere …')]);
}

/** Urlaub: Gewicht und Bauchumfang gegen die Referenz vor dem Urlaub (grün innerhalb der erlaubten Abweichung). */
function haltenKarte(u) {
  const zeile = (name, diff, status, einheit, text) => h('li', null, h('span', { class: 'wachs' }, name, h('div', { class: 'klein' }, text)),
    diff === null ? h('span', { class: 'klein' }, 'noch kein Vergleich') : h('span', { class: `marke s-${status}` }, `${vz(diff)} ${einheit}`));
  return karte('Ziel: halten',
    h('ul', { class: 'liste' },
      zeile('Gewicht', u.gewichtDiff, u.gewichtStatus, 'kg', u.referenz === null ? 'Keine Referenz: in den 7 Tagen vor dem Urlaub kein Gewicht eingetragen.' : `Ø im Urlaub ${u.gewichtSchnitt === null ? '–' : fmt(u.gewichtSchnitt, 1, true) + ' kg'} · Referenz ${fmt(u.referenz, 1, true)} kg (Ø der 7 Tage davor)`),
      zeile('Bauchumfang', u.bauchDiff, u.bauchStatus, 'cm', u.bauchVorher ? `vor dem Urlaub ${fmt(u.bauchVorher.bauch_cm, 1)} cm (${de(u.bauchVorher.datum)})` : 'keine Messung vor dem Urlaub'),
    ),
    h('p', { class: 'klein abstand' }, 'Grün heißt: innerhalb der erlaubten Abweichung (Mehr → Ziele → Urlaubsmodus).'),
  );
}

/** Erster Tag nach dem Urlaub. */
function rueckkehrKarte(r) {
  const zeile = (name, wert) => h('li', null, h('span', { class: 'wachs' }, name), h('b', null, wert));
  return karte(`Willkommen zurück${r.modus.name ? ` aus ${r.modus.name}` : ''}`,
    h('ul', { class: 'liste' },
      zeile('Gewicht', `${r.referenz === null ? '–' : fmt(r.referenz, 1, true) + ' kg'} → ${r.gewichtJetzt === null ? '–' : fmt(r.gewichtJetzt, 1, true) + ' kg'}`),
      zeile('Studio-Einheiten', `${r.studio} von ${r.ziel}`),
      zeile('Ø Schritte', r.schritte === null ? '–' : fmt(r.schritte)),
      zeile('Ø Kalorien', r.kcal === null ? '–' : `${fmt(r.kcal)} kcal`),
    ),
    h('div', { class: 'hinweis info abstand' }, 'Morgen früh Bauch messen und Fortschrittsfotos machen',
      h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'), h('a', { class: 'knopf schmal', href: '#fortschritt' }, 'Bauchumfang'))),
    h('p', { class: 'klein abstand' }, 'Mehr Gewicht nach der Reise ist meist Wasser. Bewertet wird der Schnitt nach 7 Tagen.'),
  );
}

/** Liest eine gewählte health-data.json ein und ersetzt den Stand. */
export async function importiereHealthData(datei) {
  let daten;
  try {
    daten = JSON.parse(await datei.text());
  } catch {
    meldung('Die Datei ist kein gültiges JSON.');
    return false;
  }
  try {
    const { state, bericht } = ausHealthData(daten, heuteIso());
    await setzeState(state);
    await melde(`Import abgeschlossen:\n\n• ${bericht.join('\n• ')}`);
    return true;
  } catch (e) {
    await melde(`Import nicht möglich: ${e.message}`);
    return false;
  }
}

export function dateiKnopf(text, onDatei, klasse = 'knopf haupt breit') {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { if (input.files[0]) await onDatei(input.files[0]); input.value = ''; } });
  return h('label', { class: klasse }, text, input);
}

function willkommen() {
  return karte('Willkommen',
    h('p', null, 'Die App ist noch leer. Übernimm deine bisherigen Daten aus der Datei health-data.json (sie bleibt nur auf diesem Gerät).'),
    h('div', { class: 'abstand' }, dateiKnopf('health-data.json auswählen', async (d) => { if (await importiereHealthData(d)) neu(); })),
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf schmal', onclick: async () => { await wechsleModus('demo'); neu(); } }, 'Testdaten ansehen'),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { S.state.einstellungen.eingerichtet = true; speichern('einstellungen'); neu(); } }, 'Ohne Import starten'),
    ),
  );
}

/** Streak: gute Tage in Folge (mit Flamme), längster Streak und Stand des Wochen-Jokers. */
function streakZeile(d) {
  const r = streak(S.state, d);
  const tage = (n) => `${n} ${n === 1 ? 'guter Tag' : 'gute Tage'}`;
  return h('a', { class: `streak${r.aktuell > 0 ? ' an' : ''}`, href: '#kalender' },
    symbol('flamme'),
    h('div', { class: 'wachs' },
      h('b', null, r.aktuell > 0 ? `${tage(r.aktuell)} in Folge` : 'Noch kein Streak'),
      h('div', { class: 'klein' }, `Längster: ${tage(r.laengster)} · Joker diese Woche: ${r.jokerFrei ? 'noch frei' : 'verbraucht'}`),
      r.heuteOffen ? h('div', { class: 'klein' }, `Heute zählt mit, sobald ${fmt(tagWertung(S.state, d, d).schwelle)} % erreicht sind.`) : null,
    ),
    h('span', { class: 'streakzahl' }, r.aktuell),
  );
}

/** Ab dem Abend: was heute noch fehlt und 1–2 passende Snacks aus der Liste in den Einstellungen. */
function vorschlagKarte(b) {
  const e = S.state.einstellungen;
  if (stundeBerlin() < (e.vorschlagAbStunde ?? 20)) return null;
  const v = abendVorschlag(b.tag, b.ziele, e.snacks);
  if (v.status === 'keine_daten') return karte('Für heute noch', h('p', { class: 'klein' }, 'Heute ist noch nichts eingetragen. Sobald Kalorien und Eiweiß eingetragen sind, rechnet die App hier aus, was fehlt.'));
  if (v.status === 'erreicht') return karte('Für heute noch', h('p', { class: 'erfolg' }, 'Ziele erreicht – heute nichts mehr nötig.'));
  const zeile = (name, wert) => h('li', null, h('span', { class: 'wachs' }, name), h('b', null, wert));
  return karte('Für heute noch',
    h('ul', { class: 'liste' },
      v.fehlt.kcal > 0 ? zeile('Fehlt bis zum grünen Bereich', `${fmt(v.fehlt.kcal)} kcal`) : null,
      v.fehlt.eiweiss > 0 ? zeile(`Fehlt bis ${fmt(b.ziele.eiweiss.min)} g Eiweiß`, `${fmt(v.fehlt.eiweiss)} g`) : null,
      zeile('Noch frei bis zur Obergrenze', `${fmt(v.frei.kcal)} kcal${v.frei.fett === null ? '' : ` · ${fmt(v.frei.fett, 1)} g Fett`}`),
    ),
    v.status === 'nichts_passt'
      ? h('p', { class: 'klein abstand' }, 'Kein Snack aus deiner Liste passt mehr unter die Obergrenze.')
      : v.liste.map((x, i) => h('div', { class: 'vorschlag' },
        h('div', { class: 'unr' }, `Vorschlag ${i + 1}`),
        h('b', null, x.snacks.map((s) => s.name).join(' + ')),
        h('div', { class: 'klein' }, `+${fmt(x.kcal)} kcal · +${fmt(x.eiweiss)} g Eiweiß · +${fmt(x.fett, 1)} g Fett`),
        h('div', { class: 'chips' },
          h('span', { class: `chip marke s-${kcalStatus(x.danach.kcal, b.ziele.kcal)}` }, `danach ${fmt(x.danach.kcal)} kcal`),
          h('span', { class: `chip marke s-${eiweissStatus(x.danach.eiweiss, b.ziele.eiweiss)}` }, `${fmt(x.danach.eiweiss)} g Eiweiß`)),
        x.snacks.filter((s) => s.hinweis).map((s) => h('div', { class: 'klein abstand-s' }, s.hinweis)),
      )),
    h('p', { class: 'klein abstand' }, 'Rein gerechnet aus deiner Snack-Liste (Mehr → Ziele). Gegessenes trägst du über „+ Essen“ ein.'),
  );
}

/** Geplantes Training des Tages (nur Kurzname, voller Text im Fenster). Bei zwei Einheiten zur Auswahl (z. B. Samstag) je ein Knopf. */
function planKarte(b, d) {
  const p = b.plan;
  const e = S.state.einstellungen;
  const mk = e.minimalKraft || { minuten: 20, uebungen: 3 };
  const erledigt = b.training === 'gruen' || b.training === 'gelb';
  // erledigt: grün = geschafft, gelb = verkürzt bzw. ersetzt
  const fertig = erledigt ? h('div', { class: 'mitte' }, statusPille(b.training, b.training === 'gruen' ? 'Erledigt ✓' : 'Verkürzt ✓')) : null;
  const unten = (knoepfe) => (S.entwurf ? fortsetzen() : fertig || knoepfe);
  if (!p) return trainingHalb('Ruhetag', b.einheiten.length ? null : 'kein Trainingsziel', erledigtListe(b), unten(null));

  let titel = planKurzname(p);
  let unter = null; // höchstens eine Zeile
  let zusatz = null; // steht nur im Fenster
  let knoepfe = null;
  let hinweis = null; // Lauftag: Steigerung möglich
  if (p.typ === 'kraft' || p.typ === 'bonus') {
    const auswahl = planAuswahl(p);
    const anzahl = (e.plan.einheiten[p.einheit] || []).length;
    if (auswahl.length > 1) {
      unter = erledigt ? null : 'Bitte wählen';
      zusatz = `Wie trainierst du heute? ${auswahl.map((w) => (w.text === w.einheit ? w.text : `${w.text} (${w.einheit})`)).join(' oder ')}`;
      knoepfe = auswahl.map((w) => knopf(w.text, starten(w.einheit)));
    } else {
      unter = anzahl ? `${anzahl} ${anzahl === 1 ? 'Übung' : 'Übungen'}` : null;
      knoepfe = knopf('Starten', starten(p.einheit));
    }
    if (b.minimal && p.typ === 'kraft') {
      if (auswahl.length < 2) unter = `Minimal: ${mk.minuten} Min.`;
      zusatz = [zusatz, `Minimalversion: ${mk.minuten} Min., erste ${mk.uebungen} Übungen`].filter(Boolean).join('\n');
    }
  } else if (p.typ === 'laufband') {
    unter = b.minimal ? 'ohne Wertung' : p.minuten && !titel.includes(`${p.minuten} Min`) ? `${p.minuten} Min.` : null;
    if (b.minimal) zusatz = 'Minimalversion: ohne Wertung';
    if (!erledigt && steigerungMoeglich(S.state, d)) hinweis = h('div', { class: 'klein abstand-s erfolg' }, STEIGERUNG_LAUF);
    knoepfe = knopf('Eintragen', `#training/cardio/Laufband/${d}`);
  } else if (p.typ === 'fussball') {
    const aus = b.tag.fussball === false;
    if (aus) {
      titel = 'Spaziergang';
      unter = `ab ${b.ziele.spaziergangMin} Min.`;
      zusatz = `Fußball ausgefallen: ab ${b.ziele.spaziergangMin} Min. zählt der Spaziergang`;
    }
    knoepfe = knopf('Eintragen', `#training/cardio/${aus ? 'Spaziergang' : encodeURIComponent('Hallenfußball')}/${d}`);
  }
  return planHalb(titel, unter, [p.text || p.einheit || titel, zusatz], [hinweis, erledigtListe(b)], unten(knoepfe));
}

function schritteKarte(b) {
  const ziel = b.ziele.schritte.ziel;
  const n = b.tag.schritte ?? null;
  const fertig = b.schritte === 'gruen';
  const status = n === null && !fertig ? 'leer' : fertig ? 'gruen' : 'gelb'; // der Tag läuft noch: nie rot
  return h('section', { class: 'karte halb' }, h('h2', null, 'Schritte'),
    h('div', { class: 'grosszahl' }, n === null ? '–' : fmt(n)),
    h('div', { class: `balken s-${status}` }, h('i', { style: `width:${b.schritteErsetzt ? 100 : Math.min(100, Math.round(((n || 0) / ziel) * 100))}%` })),
    h('div', { class: 'klein' }, b.schritteErsetzt ? 'Fußball ersetzt Schritte' : fertig ? `Ziel ${fmt(ziel)} · geschafft ✓` : `Ziel ${fmt(ziel)} · noch ${fmt(ziel - (n || 0))}`));
}

/** Fenster mit allen 8 Nährwerten (feste Reihenfolge, fehlende als „–“). */
function naehrFenster(b, d) {
  const fenster = sheet({ titel: 'Nährwerte heute', inhalt: [
    h('ul', { class: 'liste' }, naehrwerte(b).map((n) => {
      const farbe = laufendeFarbe(n.feld === 'kcal' ? { ...n, zuWenig: n.wert < b.ziele.kcal.min } : n);
      return h('li', null, h('span', { class: farbe === 'grau' ? 'punkt ohne' : `punkt s-${farbe}` }),
        h('span', { class: 'wachs' }, n.name, h('div', { class: 'klein' }, [n.ziel || 'kein Ziel', n.hinweis].filter(Boolean).join(' · '))),
        h('b', null, n.wert === null ? '–' : `${n.mindestens ? 'mind. ' : ''}${fmt(n.wert, n.stellen)} ${n.einheit}`));
    })),
    b.tag.ungenau ? h('p', { class: 'klein abstand' }, 'Eiweiß ungenau (eher 5–15 g mehr).') : null,
    h('p', { class: 'klein abstand' }, 'Den Bereich Ernährung bestimmen nur Kalorien und Eiweiß; die anderen Farben sind zur Information.'),
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf', onclick: () => { fenster.zu(); essenEintragen({ datum: d }); } }, 'Eintragen'),
      h('a', { class: 'knopf', href: `#tag/${d}` }, 'Ganzer Tag')),
  ] });
}

function hauptKarte(b, d) {
  const k = b.ziele.kcal;
  const rest = kcalRest(b.tag.kcal, k);
  const werte = Object.fromEntries(naehrwerte(b).map((n) => [n.feld, n]));
  const art = { fussball: ' (Fußballtag)', minimal: ' (Minimalversion)', urlaub: ' (Urlaub)' }[k.art] || '';
  return h('button', { type: 'button', class: 'karte haupt antippbar', 'aria-label': `${rest.zahl} ${rest.text}. Alle Nährwerte anzeigen`, onclick: () => naehrFenster(b, d) },
    halbring({ wert: b.tag.kcal ?? null, ziel: k.ziel, status: rest.status || 'gruen', zahl: rest.zahl, zahlStatus: rest.status, unter: werte.kcal.mindestens ? rest.text.replace('· ', '· mind. ') : rest.text }),
    h('div', { class: 'klein mitte abstand-s' }, `Grüner Bereich ${fmt(k.min)}–${fmt(k.max)} kcal${art}`),
    h('div', { class: 'kennzahlen' }, ['eiweiss_g', 'fett_g', 'ballaststoffe_g'].map((f) => kennzahl({ name: werte[f].name, wert: werte[f].wert, ziel: naehrZiel(f, b.ziele).wert, einheit: 'g', farbe: laufendeFarbe(werte[f]), mindestens: werte[f].mindestens }))));
}

function gewichtKarte(d) {
  const g = gewichtKurz(S.state, d);
  if (!g) return karte('Gewicht', h('p', { class: 'klein' }, 'Noch keine Gewichtswerte. Unten in der Schnelleingabe eintragen.'));
  return h('a', { class: 'karte gewicht', href: '#fortschritt' },
    h('div', { class: 'wachs' }, h('div', { class: 'klein fett' }, 'Gewicht Ø 7 Tage'),
      h('div', null, h('span', { class: 'grosszahl' }, `${fmt(g.wert, 1, true)} kg`), ' ',
        g.diff === null ? null : h('b', { class: `wert-s s-${g.diff < 0 ? 'gruen' : g.diff > 0 ? 'gelb' : 'leer'}` }, vz(g.diff))),
      h('div', { class: 'klein' }, g.diff === null ? 'noch kein Vergleich' : 'zur Vorwoche')),
    funke(g.punkte.map((p) => ({ x: p.datum, y: p.wert })), 'Verlauf der letzten 4 Wochen', (y) => `Ø ${fmt(y, 1, true)} kg`));
}

/** Inhalt über und unter der Schnelleingabe; pille = Status-Pille für den Kopf */
function teileHeute(d) {
  const st = S.state;
  const b = tagBewertung(st, d, heuteIso());
  const t = b.tag;
  const oben = [];
  const teile = []; // fällige Hinweise, stehen unter Training und Schritte

  if (S.modus === 'demo') {
    oben.push(h('a', { class: 'hinweis info', href: '#mehr/sicherung' }, 'Testdaten-Modus', h('small', null, 'Erfundene Werte, deine echten Daten sind unberührt. Tippen zum Beenden.')));
  } else if (!st.einstellungen.eingerichtet) {
    oben.push(willkommen());
  }

  // Regel: nach 15 Uhr und unter 2.000 Schritten → Laufband am Abend ist Pflicht.
  const hatLaufband = b.einheiten.some((e) => e.typ === 'cardio' && istLauf(e.art));
  const bereit = S.modus === 'demo' || st.einstellungen.eingerichtet;
  const u = urlaubHeute(st, d);
  if (u) {
    oben.push(h('a', { class: 'hinweis ruhig modusbanner', href: '#mehr/modus/heute' }, h('span', { class: 'zeile' }, symbol('koffer'), h('b', { class: 'wachs' }, `${modusTitel(u.modus)} · Tag ${u.tag} von ${u.tage} · Ziel: halten`), h('span', { class: 'pfeil' }, '›')), h('small', null, `${studioText(u)} · Ziele im Urlaub: ${fmt(b.ziele.kcal.min)}–${fmt(b.ziele.kcal.max)} kcal, Eiweiß ab ${fmt(b.ziele.eiweiss.min)} g, ${fmt(b.ziele.schritte.ziel)} Schritte`)));
  }
  if (b.minimal) {
    const m = modusAm(st.einstellungen, d);
    oben.push(h('a', { class: 'hinweis ruhig modusbanner', href: '#mehr/modus/heute' }, h('span', { class: 'zeile' }, h('b', { class: 'wachs' }, `Minimalversion aktiv (${m ? zeitraumText(m) : ''})`), h('span', { class: 'pfeil' }, '›')), h('small', null, 'Erfolg heißt jetzt: Gewicht und Bauchumfang halten.')));
  }
  const zurueck = rueckkehr(st, d);
  if (zurueck) oben.push(rueckkehrKarte(zurueck));
  if (bereit && !u && stundeBerlin() >= 15 && (t.schritte ?? 0) < b.ziele.schritte.pflichtGrenze && !hatLaufband) {
    teile.push(h('div', { class: 'hinweis warn' }, 'Laufband heute Abend: Pflicht',
      h('small', null, t.schritte === undefined ? `Noch keine Schritte eingetragen (Grenze: ${fmt(b.ziele.schritte.pflichtGrenze)} bis 15 Uhr).` : `Erst ${fmt(t.schritte)} Schritte (Grenze: ${fmt(b.ziele.schritte.pflichtGrenze)} bis 15 Uhr).`)));
  }
  // Schlaf: ab 21:30, wenn der 7-Tage-Schnitt mehr als 0,5 Std. unter dem Bedarf liegt (kein Push, nur Anzeige)
  const sh = bereit ? schlafHinweis(st, d, minutenBerlin()) : null;
  if (sh) teile.push(h('a', { class: 'hinweis info', href: '#schlaf' }, `Handy um 22:00 weg – Schlaf-Ø ${dauerText(sh.schnitt)}`, h('small', null, `Dein Bedarf: ${dauerText(sh.bedarf)} (Ø der letzten ${sh.naechte} Nächte).`)));
  // Fotos: am letzten Tag vor dem Urlaub Fotos und Bauchumfang, sonst alle x Tage (nachgeladen, weil die Fotoliste extra liegt)
  if (bereit) {
    const platz = h('div');
    teile.push(platz);
    const sonntag = sonntagsMessungOffen(st, d);
    const vorUrlaub = morgenUrlaub(st.einstellungen, d);
    fotos().then((liste) => {
      const heuteFotos = liste.some((f) => f.datum === d);
      const bauchHeute = (st.messungen || []).some((m) => m.datum === d && typeof m.bauch_cm === 'number' && !m.ungueltig);
      if (vorUrlaub && (!heuteFotos || !bauchHeute)) {
        platz.replaceChildren(h('div', { class: 'hinweis info' }, `Morgen beginnt ${modusTitel(vorUrlaub)}: heute Fotos und Bauchumfang`,
          h('small', null, [!heuteFotos ? 'Fortschrittsfotos (morgens, nüchtern, gleiche Stelle)' : null, !bauchHeute ? 'Bauchumfang messen' : null].filter(Boolean).join(' · ') + ' – als Vergleich für die Rückkehr.'),
          h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'), h('a', { class: 'knopf schmal', href: `#tag/${d}` }, 'Bauchumfang'))));
        return;
      }
      const f = fotosFaellig(liste, d, fotoIntervall(st.einstellungen));
      if (vorUrlaub || sonntag || u || !f.faellig) return; // im Urlaub keine Erinnerung (Rückkehr-Karte erinnert)
      platz.replaceChildren(h('a', { class: 'hinweis info', href: '#fotos' }, 'Fortschrittsfotos fällig (morgens, nüchtern, gleiche Stelle)',
        h('small', null, f.letztes ? `Letzte Fotos vor ${f.tage} Tagen (${de(f.letztes)}). Tippen zum Aufnehmen.` : 'Noch keine Fotos. Tippen zum Aufnehmen.')));
    }).catch(() => {});
  }
  if (bereit && sonntagsMessungOffen(st, d) && !morgenUrlaub(st.einstellungen, d)) { // vor dem Urlaub übernimmt die Urlaubs-Erinnerung
    teile.push(h('div', { class: 'hinweis info' }, 'Bauchumfang messen und Fotos machen', h('small', null, 'Sonntag ist Messtag. Sobald der Bauchumfang eingetragen ist, verschwindet der Hinweis.'),
      h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: `#tag/${d}` }, 'Bauchumfang'), h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'))));
  }
  const wartet = S.modus === 'echt' && S.cloud && S.cloud.refreshToken && S.cloud.sperre;
  if (wartet) {
    teile.push(h('a', { class: 'hinweis warn', href: '#cloud' }, 'Dropbox-Abgleich angehalten',
      h('small', null, `${{ neu: 'In der Dropbox liegt schon eine Sicherung.', anderes: 'Ein anderes Gerät hat zuletzt hochgeladen.', kleiner: 'Auf diesem Gerät fehlen Daten.' }[wartet.art]} Tippe hier, um zu entscheiden.`)));
  }
  if (S.modus === 'echt' && !wartet && S.eingang.length) {
    teile.push(h('a', { class: 'hinweis info', href: '#cloud' }, `Claude hat ${S.eingang.length} ${S.eingang.length === 1 ? 'Datei' : 'Dateien'} abgelegt`, h('small', null, 'Tippe hier, um die Vorschau zu sehen und zu übernehmen.')));
  }
  const ls = st.einstellungen.letzteSicherung;
  const hatDaten = Object.keys(st.tage).length > 0;
  if (S.modus === 'echt' && hatDaten && (!ls || diffTage(ls, d) > 7)) {
    teile.push(h('a', { class: 'hinweis info', href: '#mehr/sicherung' }, ls ? `Letzte Sicherung vor ${diffTage(ls, d)} Tagen` : 'Noch keine Sicherung erstellt', h('small', null, 'Tippe hier, um jetzt eine Sicherung zu erstellen.')));
  }

  const lage = tagesLage(t.kcal, b.ziele.kcal);
  setzeSchein(lage.status);
  oben.push(hauptKarte(b, d), h('div', { class: 'karten2' }, u ? urlaubTrainingKarte(b, d, u) : planKarte(b, d), schritteKarte(b)), ...teile);
  const vorschlag = bereit ? vorschlagKarte(b) : null;
  if (vorschlag) oben.push(vorschlag);
  oben.push(gewichtKarte(d));
  if (u) oben.push(haltenKarte(u));

  // Tageswertung: groß die Prozentzahl, darunter immer die drei Bereiche einzeln (Punkt = Farbstatus des Bereichs)
  const w = tagWertung(st, d, heuteIso());
  const lb = laufendeBereiche(b); // der Tag läuft noch: Unfertiges ist offen, nicht verfehlt
  const unten = [karte('Tageswertung',
    wertungBlock({ prozent: w.prozent, bereiche: w.bereiche, schwelle: w.schwelle, vorlaeufig: w.vorlaeufig && w.gewertet, laufend: true, status: lb, leerText: 'noch keine Ernährungsdaten', href: `#tag/${d}` }),
    streakZeile(d),
    h('p', { class: 'klein abstand' }, `${STATUS_TEXT[lb.ernaehrung] === 'keine Daten' ? 'Ernährung: noch keine Daten' : `Ernährung ${STATUS_TEXT[lb.ernaehrung]}`} · Training ${STATUS_TEXT[lb.training]}${b.zusatz ? ' ★' : ''} · Schritte ${STATUS_TEXT[lb.schritte]}`),
  ), schlafKarte(d), karte('Tagesstand für Claude',
    h('p', { class: 'klein abstand-u' }, 'Kurzer Text mit Gewicht, Schlaf, Schritten, Nährwerten, Mahlzeiten und Training von heute. Wird kopiert und zum Teilen angeboten.'),
    schickenKnopf(() => tagesText(S.state, heuteIso(), { uhrzeit: uhrzeitBerlin(), testdaten: S.modus === 'demo' })))];
  return { oben, unten, pille: statusPille(lage.status, lage.text) };
}

export function heuteScreen() {
  const d = heuteIso();
  const oben = h('div'), unten = h('div'), rechts = h('div');
  // Das Formular bleibt beim Tippen stehen; nur der Inhalt darüber und darunter wird neu gezeichnet.
  const zeichne = () => { const x = teileHeute(d); oben.replaceChildren(...x.oben); unten.replaceChildren(...x.unten); rechts.replaceChildren(x.pille); };
  zeichne();
  return { titel: 'Heute', ueber: tagLang(d), rechts, knoten: h('div', null, oben, tagFormular(d, { onChange: zeichne }), unten) };
}
