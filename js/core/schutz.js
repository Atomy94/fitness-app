// Datensicherheit beim Dropbox-Abgleich: Wann darf ein Gerät die Sicherung in der Dropbox ersetzen?
// Reine Logik ohne Netz und Bildschirm; benutzt von js/cloud.js.
//
// Jedes Gerät merkt sich an der Verbindung (nicht im Datenstand):
//   geraet   eigene Kennung; steht auch in jeder Sicherung, die dieses Gerät hochlädt
//   versuch  Zeitpunkt ("erstellt") der Sicherung, die dieses Gerät zuletzt hochladen wollte
//   rev      Fassung der Dropbox-Sicherung, auf der dieses Gerät aufbaut (selbst hochgeladen oder übernommen)
//   umfang   wie viele Einträge diese Fassung hat
// Hat die Sicherung in der Dropbox eine andere Fassung, war ein anderes Gerät da: fragen statt überschreiben.

import { SAMMLUNGEN } from './state.js';
import { FELDER, verarbeite } from './import.js';
import { berlinIso } from './satzzeit.js';

export const ORDNER_SICHERUNG = '/sicherung';
export const HAUPT = 'fitness-sicherung.json';
export const BEHALTEN = 14;

const TAGES = /^fitness-sicherung-(\d{4}-\d{2}-\d{2})\.json$/;
const ERSETZT = /^fitness-sicherung-(\d{4}-\d{2}-\d{2})_(\d{2})(\d{2})(\d{2})-ersetzt\.json$/;

// ---------- Umfang ----------

const belegt = (o) => Object.entries(o || {}).some(([k, v]) => k !== 'datum' && v !== null && v !== undefined && v !== '');
const laenge = (x) => (Array.isArray(x) ? x.length : 0);

/** Anzahl der Einträge je Bereich. Vorgaben, die auch eine leere App hat (Ziele, Plan, Übungsbilder), zählen nicht. */
export function umfang(daten) {
  const d = daten || {};
  const u = {
    tage: Object.values(d.tage || {}).filter(belegt).length,
    trainings: laenge(d.trainings),
    messungen: laenge(d.messungen),
    blutwerte: laenge(d.blutwerte),
    checkins: Object.values(d.checkins || {}).filter(belegt).length,
    rezepte: laenge(d.rezepte),
    lebensmittel: laenge(d.lebensmittel),
    essen: Object.values(d.essen || {}).reduce((s, l) => s + laenge(l), 0),
    vorlagen: laenge(d.vorlagen),
    ereignisse: laenge(d.ereignisse),
    uebungsinfos: (Array.isArray(d.uebungsinfos) ? d.uebungsinfos : []).filter((x) => laenge(x.tipps) || laenge(x.muskeln_haupt) || x.fehler).length,
  };
  u.gesamt = Object.values(u).reduce((a, b) => a + b, 0);
  return u;
}

/**
 * Ist der neue Stand leer oder deutlich kleiner als der alte?
 * Ja, wenn nichts mehr da ist, wenn mehr als 10 % der Einträge fehlen (mindestens 5)
 * oder wenn ein Bereich mit mindestens 3 Einträgen ganz leer geworden ist.
 */
export function deutlichKleiner(alt, neu) {
  if (!alt || !alt.gesamt) return false;
  if (!neu.gesamt) return true;
  const fehlen = alt.gesamt - neu.gesamt;
  if (fehlen >= 5 && fehlen > alt.gesamt * 0.1) return true;
  return Object.keys(alt).some((k) => k !== 'gesamt' && alt[k] >= 3 && !neu[k]);
}

// ---------- Sicherungen lesen und benennen ----------

/** Liest eine Sicherungsdatei; null, wenn sie nicht lesbar ist. */
export function leseSicherung(text) {
  try {
    const s = JSON.parse(text);
    return s && s.format === 'fitness-sicherung' && s.daten && s.daten.tage && typeof s.daten.tage === 'object' ? s : null;
  } catch { return null; }
}

/** Vergleichstext eines Datenstands: gleiche Daten ergeben den gleichen Text, unabhängig von der Reihenfolge der Felder. */
function abdruck(daten) {
  const ordne = (x) => {
    if (Array.isArray(x)) return x.map(ordne);
    if (!x || typeof x !== 'object') return x === undefined ? null : x;
    return Object.fromEntries(Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => [k, ordne(x[k])]));
  };
  return JSON.stringify(SAMMLUNGEN.map((s) => {
    if (s !== 'einstellungen') return ordne(daten[s]);
    const { letzteSicherung, ...rest } = daten[s] || {};
    return ordne(rest);
  }));
}
export const gleicheDaten = (a, b) => abdruck(a) === abdruck(b);

export const tagesName = (datum) => `fitness-sicherung-${datum}.json`;
export function ersetztName(ms) {
  const z = berlinIso(ms);
  return `fitness-sicherung-${z.slice(0, 10)}_${z.slice(11).replace(/:/g, '')}-ersetzt.json`;
}

/** Datierte Sicherungen, neueste zuerst: [{ name, art: 'tag' | 'ersetzt', datum, uhrzeit }]. Fremde Dateien zählen nicht. */
export function fruehere(dateien) {
  const aus = [];
  for (const d of dateien) {
    const t = TAGES.exec(d.name);
    const e = ERSETZT.exec(d.name);
    if (t) aus.push({ ...d, art: 'tag', datum: t[1], uhrzeit: null });
    else if (e) aus.push({ ...d, art: 'ersetzt', datum: e[1], uhrzeit: `${e[2]}:${e[3]}` });
  }
  const s = (x) => `${x.datum} ${x.uhrzeit || '99'} ${x.name}`;
  return aus.sort((a, b) => (s(a) < s(b) ? 1 : -1));
}

/** Namen, die gelöscht werden dürfen: je Art alles nach den neuesten 14. */
export function ueberzaehlig(dateien) {
  const alle = fruehere(dateien);
  return ['tag', 'ersetzt'].flatMap((art) => alle.filter((d) => d.art === art).slice(BEHALTEN)).map((d) => d.name);
}

/**
 * Die Hauptdatei wird beim ersten Hochladen eines Tages vorher unter ihrem Datum abgelegt.
 * Liefert den Namen der Kopie oder null (die Hauptdatei ist von heute oder schon abgelegt).
 */
export function tagesKopie(dateien, heuteIso) {
  const haupt = dateien.find((d) => d.name === HAUPT);
  const ms = haupt ? Date.parse(haupt.geaendert) : NaN;
  if (!Number.isFinite(ms)) return null;
  const datum = berlinIso(ms).slice(0, 10);
  if (datum >= heuteIso) return null;
  return dateien.some((d) => d.name === tagesName(datum)) ? null : tagesName(datum);
}

// ---------- Entscheidung ----------

/** Baut dieses Gerät auf genau dieser Fassung auf? Ohne Inhalt nur am Kennzeichen der Fassung erkennbar. */
export function istEigene(c, haupt, sicherung, state) {
  if (c.rev && c.rev === haupt.rev) return true;
  if (!sicherung) return false;
  // Hochgeladen, aber die Antwort kam nicht mehr an (App geschlossen, Funkloch). Der Zeitpunkt muss auch passen:
  // Ein aus der iCloud-Sicherung eingerichtetes zweites iPhone hat dieselbe Kennung.
  if (sicherung.geraet) { if (sicherung.geraet === c.geraet && sicherung.erstellt === c.versuch) return true; }
  // Bis 1.60 stand kein Gerät in der Sicherung: Der letzte Abgleich dieses Geräts trägt denselben Zeitpunkt.
  else if (!c.rev && c.letzterAbgleich && sicherung.erstellt === c.letzterAbgleich) return true;
  return gleicheDaten(sicherung.daten, state);
}

/**
 * Was gegen das Hochladen spricht: 'neu' (Gerät zum ersten Mal hier), 'anderes' (anderes Gerät war da),
 * 'kleiner' (Stand leer oder deutlich kleiner) oder null.
 *   haupt: Hauptdatei vorhanden · eigen: siehe istEigene · basis: Umfang der Sicherung oder null (unlesbar)
 */
export function hindernis({ c, haupt, eigen, fruehereDa, basis, lokal }) {
  if (haupt && !eigen) {
    if (basis && !basis.gesamt) return null; // dort liegt nur ein leerer Stand
    return (!c.rev && !c.letzterAbgleich) || !lokal.gesamt ? 'neu' : 'anderes';
  }
  if (!haupt && fruehereDa && c.rev === undefined && !c.letzterAbgleich) return 'neu';
  return deutlichKleiner(basis, lokal) ? 'kleiner' : null;
}

// ---------- Auto-Importe des anderen Geräts ----------

/**
 * Trägt nach, was ein anderes Gerät aus Auto-Importen übernommen hat (dessen Dateien liegen schon in "erledigt/").
 * Von Hand eingetragene Werte dieses Geräts bleiben stehen. Liefert { state, tage: Anzahl geänderter Tage }.
 */
export function autoNachtragen(state, fremd) {
  const eintraege = [];
  for (const [datum, tag] of Object.entries((fremd && fremd.tage) || {})) {
    const e = { typ: 'tag', datum };
    for (const [feld, art] of Object.entries(tag.herkunft || {})) {
      if (art !== 'auto' || !(feld in FELDER.tag)) continue;
      const quelle = feld === 'bauch_cm' ? (fremd.messungen || []).find((m) => m.datum === datum && m.quelle === 'Maßband') || {} : tag;
      if (quelle[feld] !== undefined && quelle[feld] !== null) e[feld] = quelle[feld];
    }
    if (Object.keys(e).length > 2) eintraege.push({ index: eintraege.length, ...e });
  }
  if (!eintraege.length) return { state, tage: 0 };
  const r = verarbeite(state, eintraege, { auto: true });
  return { state: r.state, tage: r.posten.filter((p) => p.felder.length).length };
}
