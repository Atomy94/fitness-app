// Claude-Import "FITNESS-IMPORT v1". Format: siehe IMPORT-FORMAT.md (dort vollständig dokumentiert).
// Ablauf: leseImport(text) prüft → verarbeite(state, eintraege) liefert Vorschau UND neuen Stand.
// Gespeichert wird erst, wenn die App den neuen Stand nach "Übernehmen" übernimmt.

import { quelleAm, findeNachName, einheitVon, neuerEintrag, trageEin, eintraegeAm, mengeText, MAHLZEITEN } from './essen.js';
import { berlinIso } from './satzzeit.js';
import { istDatum, de, plusTage, WT_KURZ, WT_LANG } from './datum.js';
import { parseZahl, fmt, runde, leseZeit } from './zahl.js';
import { ZIEL_INFO, setzeZiel } from './ziele.js';
import { neueId, merkeHerkunft } from './state.js';
import { KATEGORIEN, neuesRezept } from './rezepte.js';
import { alsAuswahl, parseMenge, neuesLebensmittel, pruefeVollstaendig, findeLebensmittel, mischePortionen, barcodeLesen, WERTE_100G } from './lebensmittel.js';
import { REGIONEN } from './check.js';
import { CARDIO_QUELLEN, SCHMERZ, UHR_FELDER, tempoVon, zeitAngleichen } from './cardio.js';
import { EREIGNIS_ARTEN, EREIGNIS_FARBEN, ereignisFehler, findeEreignis, modusDazu } from './ereignisse.js';
import { MUSKELN, MAX_TIPPS, muskelName, istBildPfad, infoEintragen } from './uebungsinfo.js';
import { MODUS_ARTEN, modusEintragen, modusFehler, modusTitel, zeitraumText } from './modus.js';

const CHECK_STUFEN = ['normal', 'leicht', 'reduziert', 'ersatz'];

export const KOPF = 'FITNESS-IMPORT v1';

// Feldtypen: [Typ, min, max]. '*' am Typ = Pflichtfeld.
const Z = (min, max) => ['zahl', min, max];
const G = (min, max) => ['ganz', min, max];
export const FELDER = {
  tag: {
    kcal: Z(0, 15000), eiweiss_g: Z(0, 1000), kh_g: Z(0, 2000), fett_g: Z(0, 1000),
    ballaststoffe_g: Z(0, 500), ges_fett_g: Z(0, 500), zucker_g: Z(0, 1000), salz_g: Z(0, 100),
    schritte: G(0, 200000), gewicht_kg: Z(20, 400), bauch_cm: Z(30, 250),
    schlaf_h: Z(0, 24), schlaf_qualitaet: G(1, 5), stress: G(1, 10),
    schlaf_tief_min: G(0, 900), schlaf_rem_min: G(0, 900), schlaf_leicht_min: G(0, 900), schlaf_wach_min: G(0, 900),
    einschlafen: ['uhrzeit'], aufwachen: ['uhrzeit'], ruhepuls: G(25, 150), hrv_ms: Z(1, 300),
    kreatin: ['bool'], fussball: ['bool'], ungenau: ['bool'], notiz: ['text'],
  },
  training: {
    einheit: ['text*'], dauer_min: Z(0, 600), verkuerzt: ['bool'], uebungen: ['uebungen'], notiz: ['text'],
    check_muskelkater: G(1, 5), check_schlaf: G(1, 5), check_energie: G(1, 5), check_regionen: ['regionen'],
    check_vorschlag: ['checkstufe'], check_angenommen: ['bool'], ersetzt: ['bool'],
    start: ['zeitpunkt'], ende: ['zeitpunkt'],
    puls_schnitt: G(30, 230), puls_max: G(30, 240), kcal_aktiv: G(0, 10000), // ab 1.56: Werte von der Uhr
  },
  // ab 1.25: km_geschaetzt, quelle, puls_schnitt, puls_max, kcal_aktiv (siehe js/core/cardio.js)
  cardio: { art: ['text*'], dauer_min: Z(0, 1440), km: Z(0, 500), km_geschaetzt: ['bool'], quelle: ['cardioquelle'], puls_schnitt: G(30, 230), puls_max: G(30, 240), kcal_aktiv: G(0, 10000), notiz: ['text'],
    zeit_sek: G(1, 86400), tempo_min_km: ['tempo', 2, 60], schmerz: ['schmerz'] }, // ab 1.56, für Laufen und Laufband
  messung: {
    bauch_cm: Z(30, 250), koerperfett_pct: Z(1, 80), gewicht_kg: Z(20, 400), muskelmasse_kg: Z(5, 200),
    fettmasse_kg: Z(0, 200), fettfrei_kg: Z(5, 300), viszeral: Z(0, 60), grundumsatz_kcal: Z(500, 6000),
    liegestuetze_max: G(0, 1000), kniebeugen_max: G(0, 5000),
    quelle: ['text'], ungueltig: ['bool'], grund: ['text'],
  },
  ziel: { gueltig_ab: ['datum*'], schluessel: ['text*'], wert: ['zahl*', -1e9, 1e9] },
  rezept: {
    name: ['text*'], kategorie: ['kategorie'], bezug: ['bezug'], portion: ['text'], zutaten: ['zutaten'], notiz: ['text'],
    kcal: Z(0, 15000), eiweiss_g: Z(0, 1000), kh_g: Z(0, 2000), fett_g: Z(0, 1000),
    ges_fett_g: Z(0, 500), zucker_g: Z(0, 1000), ballaststoffe_g: Z(0, 500), salz_g: Z(0, 100),
    topf_g: Z(1, 50000), portion_g: Z(1, 5000), // ab 1.34: Gewichte für „1/6 Topf“ und „1 Portion“
  },
  // ab 1.34: Lebensmittel mit Werten pro 100 g (siehe js/core/lebensmittel.js)
  lebensmittel: {
    name: ['text*'], marke: ['text'], barcode: ['barcode'], portionen: ['portionen'],
    ...Object.fromEntries(WERTE_100G.map(([feld, , , , max]) => [feld, Z(0, max)])),
  },
  // ab 1.38: gegessene Mahlzeit; Einträge werden über den Namen einem Lebensmittel oder Rezept zugeordnet
  mahlzeit: { mahlzeit: ['mahlzeitname*'], eintraege: ['essenliste*'] },
  // Einheit des Trainingsplans (z. B. "Kraft A"): ersetzt die Übungsliste dieser Einheit komplett.
  einheit: { name: ['text*'], uebungen: ['planuebungen*'] },
  // Ein Wochentag des Wochenplans. "wahl": mehrere Einheiten zur Auswahl (die App fragt beim Start).
  plantag: { wochentag: ['wochentag*'], art: ['planart'], einheit: ['text'], minuten: G(1, 600), text: ['text'], kurz: ['text'], wahl: ['planwahl'], gueltig_ab: ['datum'] },
  // Modus für einen Zeitraum (normal beendet/entfernt einen Modus in diesem Zeitraum), siehe js/core/modus.js
  modus: { art: ['modusart*'], von: ['datum*'], bis: ['datum'], name: ['text'] },
  // ab 1.39: Markierung für die Graphen (ohne Einfluss auf Ziele und Bewertung), siehe js/core/ereignisse.js
  ereignis: { von: ['datum*'], bis: ['datum*'], art: ['ereignisart*'], name: ['text*'], farbe: ['ereignisfarbe'] },
  // ab 1.49: Ausführung und Muskeln einer Übung, siehe js/core/uebungsinfo.js
  uebung_info: { name: ['text*'], aliase: ['texte'], bilder: ['bildpfade'], muskeln_haupt: ['muskeln'], muskeln_hilf: ['muskeln'], tipps: ['tipps'], fehler: ['text'], quelle_bild: ['text'] },
  blutwert: { name: ['text*'], wert: Z(-1e9, 1e9), wert_text: ['text'], einheit: ['text'], norm_min: Z(-1e9, 1e9), norm_max: Z(-1e9, 1e9) },
};

export const FELD_NAMEN = {
  kcal: 'Kalorien', eiweiss_g: 'Eiweiß (g)', kh_g: 'Kohlenhydrate (g)', fett_g: 'Fett (g)',
  ballaststoffe_g: 'Ballaststoffe (g)', ges_fett_g: 'Gesättigte Fette (g)', zucker_g: 'Zucker (g)', salz_g: 'Salz (g)',
  schritte: 'Schritte', gewicht_kg: 'Gewicht (kg)', bauch_cm: 'Bauchumfang (cm)', schlaf_h: 'Schlaf (Std.)',
  schlaf_qualitaet: 'Schlafqualität', stress: 'Stress',
  schlaf_tief_min: 'Tiefschlaf (Min.)', schlaf_rem_min: 'REM-Schlaf (Min.)', schlaf_leicht_min: 'Leichtschlaf (Min.)', schlaf_wach_min: 'Wach (Min.)',
  einschlafen: 'Eingeschlafen', aufwachen: 'Aufgewacht', ruhepuls: 'Ruhepuls', hrv_ms: 'HRV (ms)', kreatin: 'Kreatin', fussball: 'Fußball gespielt',
  ungenau: 'Werte ungenau', notiz: 'Notiz', einheit: 'Einheit', dauer_min: 'Dauer (Min.)', verkuerzt: 'Verkürzt',
  check_muskelkater: 'Check: Muskelkater', check_schlaf: 'Check: Schlaf', check_energie: 'Check: Energie', check_regionen: 'Check: Muskelkater-Regionen',
  check_vorschlag: 'Check: Vorschlag', check_angenommen: 'Check: Vorschlag angenommen', ersetzt: 'Durch Bewegung ersetzt', start: 'Beginn', ende: 'Ende',
  uebungen: 'Übungen', art: 'Art', km: 'Strecke (km)', km_geschaetzt: 'Strecke geschätzt', quelle: 'Quelle', puls_schnitt: 'Puls Ø', puls_max: 'Puls max', kcal_aktiv: 'Aktive kcal', zeit_sek: 'Zeit (Sek.)', tempo_min_km: 'Tempo (Min. je km)', schmerz: 'Schmerzen', koerperfett_pct: 'Körperfett (%)',
  muskelmasse_kg: 'Muskelmasse (kg)', fettmasse_kg: 'Fettmasse (kg)', fettfrei_kg: 'Fettfreie Masse (kg)',
  viszeral: 'Viszeralfett', grundumsatz_kcal: 'Grundumsatz (kcal)', liegestuetze_max: 'Liegestütze am Stück',
  kniebeugen_max: 'Kniebeugen am Stück', quelle: 'Quelle', ungueltig: 'Ungültig', grund: 'Grund',
  wert: 'Wert', wert_text: 'Wert (Text)', norm_min: 'Norm ab', norm_max: 'Norm bis', name: 'Name',
  kategorie: 'Kategorie', bezug: 'Nährwerte gelten', portion: 'Portion', zutaten: 'Zutaten',
  marke: 'Marke', barcode: 'Barcode', portionen: 'Portionen', topf_g: 'Ganzer Topf (g)', portion_g: 'Portion (g)',
  essen: 'Eintrag', neuesLebensmittel: 'Neues Lebensmittel', mahlzeit: 'Mahlzeit', eintraege: 'Einträge',
  plantag: 'Plan', modus: 'Modus', von: 'Von', bis: 'Bis', hinweis: 'Achtung', wochentag: 'Wochentag', minuten: 'Minuten', wahl: 'Auswahl', gueltig_ab: 'Gültig ab', text: 'Anzeigetext', kurz: 'Kurzname', zeitraum: 'Zeitraum', farbe: 'Farbe',
  aliase: 'Gilt auch für', bilder: 'Bilder', muskeln_haupt: 'Hauptmuskeln', muskeln_hilf: 'Hilfsmuskeln', tipps: 'Tipps', fehler: 'Typischer Fehler', quelle_bild: 'Bildquelle',
};

const TYP_NAMEN = { tag: 'Tag', training: 'Training', cardio: 'Cardio', messung: 'Messung', ziel: 'Ziel', blutwert: 'Blutwert', rezept: 'Rezept', lebensmittel: 'Lebensmittel', mahlzeit: 'Mahlzeit', einheit: 'Plan-Einheit', plantag: 'Wochenplan', modus: 'Modus', ereignis: 'Ereignis', uebung_info: 'Übungsinfo' };
const MESSWERTE = new Set(['schlaf_h', 'schlaf_tief_min', 'schlaf_rem_min', 'schlaf_leicht_min', 'schlaf_wach_min', 'einschlafen', 'aufwachen', 'ruhepuls', 'hrv_ms']);
/** Salz pro Tag, das außerhalb dieses Bereichs liegt, ist unglaubwürdig: Yazio gibt es für viele Lebensmittel nicht an Health weiter. */
export const SALZ_GLAUBHAFT = { min: 0.5, max: 30 };
export function salzHinweis(g) {
  if (typeof g !== 'number' || (g >= SALZ_GLAUBHAFT.min && g <= SALZ_GLAUBHAFT.max)) return null;
  // Zwei Stellen reichen, außer bei winzigen Werten: 0,0034 soll nicht als 0 dastehen
  const wert = `${fmt(g, g < 0.1 ? 4 : 2)} g Salz`;
  return g < SALZ_GLAUBHAFT.min
    ? `${wert} ist für einen ganzen Tag unglaubwürdig wenig. Meist fehlt das Salz bei Lebensmitteln in Yazio, der Tag läuft noch, oder es kam Natrium statt Salz an.`
    : `${wert} ist für einen Tag unglaubwürdig viel. Vermutlich stimmt die Einheit nicht (mg statt g).`;
}
const CHECK_FELDER = ['check_muskelkater', 'check_schlaf', 'check_energie', 'check_regionen', 'check_vorschlag', 'check_angenommen', 'ersetzt'];
const OHNE_DATUM = ['ziel', 'rezept', 'lebensmittel', 'einheit', 'plantag', 'modus', 'ereignis', 'uebung_info'];
const PLAN_ARTEN = ['kraft', 'laufband', 'bonus', 'fussball', 'frei'];
const PLAN_ART_NAMEN = { kraft: 'Kraft (Pflicht)', laufband: 'Laufband', bonus: 'Kraft (Bonus)', fussball: 'Fußball', frei: 'kein Trainingsziel' };

function pruefeWert(spec, wert, wo, fehler) {
  const typ = spec[0].replace('*', '');
  if (typ === 'zahl' || typ === 'ganz') {
    const n = typeof wert === 'string' ? parseZahl(wert) : wert;
    if (typeof n !== 'number' || !Number.isFinite(n)) { fehler.push(`${wo}: muss eine Zahl sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    if (typ === 'ganz' && !Number.isInteger(n)) { fehler.push(`${wo}: muss eine ganze Zahl sein (ist: ${fmt(n, 2)}).`); return undefined; }
    if (n < spec[1] || n > spec[2]) { fehler.push(`${wo}: ${fmt(n, 2)} liegt außerhalb des erlaubten Bereichs (${fmt(spec[1])}–${fmt(spec[2])}).`); return undefined; }
    return n;
  }
  if (typ === 'bool') {
    if (typeof wert !== 'boolean') { fehler.push(`${wo}: muss true oder false sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return wert;
  }
  if (typ === 'text') {
    if (typeof wert !== 'string') { fehler.push(`${wo}: muss ein Text sein.`); return undefined; }
    return wert.trim();
  }
  if (typ === 'datum') {
    if (!istDatum(wert)) { fehler.push(`${wo}: ungültiges Datum ${JSON.stringify(wert)} (erwartet JJJJ-MM-TT).`); return undefined; }
    return wert;
  }
  if (typ === 'zeitpunkt') {
    const m = typeof wert === 'string' ? wert.trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/) : null;
    if (!m || Number(m[2]) > 23 || Number(m[3]) > 59 || Number(m[4] || 0) > 59) { fehler.push(`${wo}: muss ein Zeitpunkt wie "2026-11-21T17:05:12" sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return `${m[1]}T${m[2]}:${m[3]}:${m[4] || '00'}`;
  }
  if (typ === 'uhrzeit') {
    const m = typeof wert === 'string' ? wert.trim().match(/^(\d{1,2})[:.](\d{2})$/) : null;
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) { fehler.push(`${wo}: muss eine Uhrzeit wie "23:15" sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return `${m[1].padStart(2, '0')}:${m[2]}`;
  }
  if (typ === 'regionen') {
    if (!Array.isArray(wert) || wert.some((r) => !REGIONEN.includes(r))) { fehler.push(`${wo}: muss eine Liste aus ${REGIONEN.map((r) => `"${r}"`).join(", ")} sein.`); return undefined; }
    return [...new Set(wert)];
  }
  if (typ === 'checkstufe') {
    if (!CHECK_STUFEN.includes(wert)) { fehler.push(`${wo}: muss einer von ${CHECK_STUFEN.join(', ')} sein.`); return undefined; }
    return wert;
  }
  if (typ === 'uebungen') return pruefeUebungen(wert, wo, fehler);
  if (typ === 'planuebungen') {
    if (!Array.isArray(wert) || !wert.length) { fehler.push(`${wo}: muss eine Liste mit mindestens einer Übung sein.`); return undefined; }
    // istVariante: die anspruchsvollere Version ("schwer") – ohne Vorgabewerte, Fehlendes erbt sie von der einfachen.
    const pruefeUebung = (u, w, istVariante) => {
      if (!u || typeof u !== 'object' || Array.isArray(u) || typeof u.name !== 'string' || !u.name.trim()) {
        fehler.push(`${w}: ${istVariante ? 'die anspruchsvollere Version' : 'jede Übung'} braucht einen "name".`);
        return null;
      }
      const ueb = istVariante ? { name: u.name.trim() } : { name: u.name.trim(), saetze: 3, wdh: '', kg: null };
      const zahl = (feld, spec) => {
        if (u[feld] === undefined || u[feld] === null) return;
        const v = pruefeWert(spec, u[feld], `${w}.${feld}`, fehler);
        if (v !== undefined) ueb[feld] = v;
      };
      zahl('saetze', G(1, 20)); zahl('kg', Z(0, 1000)); zahl('sek', G(1, 3600)); zahl('pause_sek', G(0, 600));
      if (typeof u.wdh === 'number' || typeof u.wdh === 'string') ueb.wdh = String(u.wdh).trim();
      else if (u.wdh !== undefined && u.wdh !== null) fehler.push(`${w}.wdh: muss eine Zahl oder ein Text wie "8-12" sein.`);
      if (typeof u.notiz === 'string' && u.notiz.trim()) ueb.notiz = u.notiz.trim();
      if (typeof u.band === 'string' && u.band.trim()) ueb.band = u.band.trim(); // ab 1.26: Bandstärke (siehe js/core/band.js)
      else if (u.band !== undefined && u.band !== null) fehler.push(`${w}.band: muss ein Text sein (z. B. "schwarz").`);
      if (!istVariante && u.schwer !== undefined && u.schwer !== null) {
        const s = pruefeUebung(u.schwer, `${w}.schwer`, true);
        if (s) ueb.schwer = s;
      }
      return ueb;
    };
    const aus = [];
    wert.forEach((u, i) => {
      const ueb = pruefeUebung(u, `${wo}[${i + 1}]`, false);
      if (ueb) aus.push(ueb);
    });
    return aus;
  }
  if (typ === 'wochentag') {
    const kurz = WT_KURZ.findIndex((w) => w.toLowerCase() === String(wert).trim().toLowerCase());
    const lang = WT_LANG.findIndex((w) => w.toLowerCase() === String(wert).trim().toLowerCase());
    const nr = Number.isInteger(wert) ? wert : kurz >= 0 ? kurz + 1 : lang >= 0 ? lang + 1 : 0;
    if (nr < 1 || nr > 7) { fehler.push(`${wo}: muss ein Wochentag sein (1–7 oder Mo, Di, Mi, Do, Fr, Sa, So).`); return undefined; }
    return nr;
  }
  if (typ === 'cardioquelle') {
    if (!CARDIO_QUELLEN.includes(wert)) { fehler.push(`${wo}: muss einer von ${CARDIO_QUELLEN.map((q) => `"${q}"`).join(', ')} sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return wert;
  }
  if (typ === 'schmerz') {
    const k = typeof wert === 'string' ? wert.trim().toLowerCase() : '';
    if (!Object.hasOwn(SCHMERZ, k)) { fehler.push(`${wo}: muss "nein", "leicht" oder "ja" sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return k;
  }
  if (typ === 'tempo') { // "7:12" oder 7.2 (Dezimalminuten)
    const sek = typeof wert === 'string' && wert.includes(':') ? leseZeit(wert) : null;
    const n = sek !== null ? sek / 60 : parseZahl(wert);
    if (n === null || n < spec[1] || n > spec[2]) { fehler.push(`${wo}: muss ein Tempo in Minuten je km sein, z. B. "7:12" oder 7.2 (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return runde(n, 3);
  }
  if (typ === 'modusart') {
    if (!MODUS_ARTEN.includes(wert)) { fehler.push(`${wo}: muss einer von ${MODUS_ARTEN.join(', ')} sein.`); return undefined; }
    return wert;
  }
  if (typ === 'ereignisart' || typ === 'ereignisfarbe') {
    const erlaubt = typ === 'ereignisart' ? EREIGNIS_ARTEN : EREIGNIS_FARBEN;
    if (typeof wert !== 'string' || !Object.hasOwn(erlaubt, wert)) { fehler.push(`${wo}: muss einer von ${Object.keys(erlaubt).join(', ')} sein (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return wert;
  }
  if (typ === 'planart') {
    if (!PLAN_ARTEN.includes(wert)) { fehler.push(`${wo}: muss eines von ${PLAN_ARTEN.join(', ')} sein.`); return undefined; }
    return wert;
  }
  if (typ === 'planwahl') {
    if (!Array.isArray(wert) || wert.length === 1 || wert.length > 4) { fehler.push(`${wo}: muss eine Liste mit 2 bis 4 Möglichkeiten sein (oder leer, um die Auswahl zu entfernen).`); return undefined; }
    const aus = [];
    wert.forEach((w, i) => {
      if (!w || typeof w !== 'object' || typeof w.text !== 'string' || !w.text.trim() || typeof w.einheit !== 'string' || !w.einheit.trim()) { fehler.push(`${wo}[${i + 1}]: jede Möglichkeit braucht "text" und "einheit".`); return; }
      aus.push({ text: w.text.trim(), einheit: w.einheit.trim() });
    });
    return aus;
  }
  if (typ === 'mahlzeitname') {
    const m = MAHLZEITEN.find((x) => x.toLowerCase() === String(wert).trim().toLowerCase());
    if (!m) { fehler.push(`${wo}: unbekannte Mahlzeit ${JSON.stringify(wert)}. Erlaubt: ${MAHLZEITEN.join(', ')}.`); return undefined; }
    return m;
  }
  if (typ === 'texte' || typ === 'tipps' || typ === 'bildpfade' || typ === 'muskeln') return pruefeTextliste(typ, wert, wo, fehler);
  if (typ === 'essenliste') return pruefeEssen(wert, wo, fehler);
  if (typ === 'kategorie') {
    const k = KATEGORIEN.find((x) => x.toLowerCase() === String(wert).trim().toLowerCase());
    if (!k) { fehler.push(`${wo}: unbekannte Kategorie ${JSON.stringify(wert)}. Erlaubt: ${KATEGORIEN.join(', ')}.`); return undefined; }
    return k;
  }
  if (typ === 'bezug') {
    if (wert !== 'portion' && wert !== '100g') { fehler.push(`${wo}: muss "portion" oder "100g" sein.`); return undefined; }
    return wert;
  }
  if (typ === 'barcode') {
    const code = barcodeLesen(wert);
    if (!code) { fehler.push(`${wo}: ein Barcode besteht aus 8 bis 14 Ziffern (ist: ${JSON.stringify(wert)}).`); return undefined; }
    return code;
  }
  if (typ === 'portionen') {
    if (!Array.isArray(wert)) { fehler.push(`${wo}: muss eine Liste sein.`); return undefined; }
    const aus = [];
    wert.forEach((p, i) => {
      const w = `${wo}[${i + 1}]`;
      if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim()) { fehler.push(`${w}: jede Portion braucht einen "name" (z. B. "1 Stück").`); return; }
      const gramm = pruefeWert(Z(0.1, 10000), p.gramm, `${w}.gramm`, fehler);
      if (gramm !== undefined) aus.push({ name: p.name.trim(), gramm });
    });
    return aus;
  }
  if (typ === 'zutaten') {
    if (!Array.isArray(wert)) { fehler.push(`${wo}: muss eine Liste sein.`); return undefined; }
    const aus = [];
    wert.forEach((z, i) => {
      if (!z || typeof z !== 'object' || typeof z.name !== 'string' || !z.name.trim()) { fehler.push(`${wo}[${i + 1}]: jede Zutat braucht einen "name".`); return; }
      const menge = typeof z.menge === 'number' ? `${fmt(z.menge, 2)} g` : typeof z.menge === 'string' ? z.menge.trim() : '';
      aus.push({ name: z.name.trim(), menge });
    });
    return aus;
  }
  return undefined;
}

/** Listen der Übungsinfo: Aliase, Tipps, Bildpfade, Muskeln. Eine leere Liste ist erlaubt und löscht den Inhalt. */
function pruefeTextliste(typ, wert, wo, fehler) {
  if (!Array.isArray(wert)) { fehler.push(`${wo}: muss eine Liste sein.`); return undefined; }
  if (typ === 'tipps' && wert.length > MAX_TIPPS) { fehler.push(`${wo}: höchstens ${MAX_TIPPS} kurze Sätze (sind: ${wert.length}).`); return undefined; }
  const aus = [];
  wert.forEach((x, i) => {
    const w = `${wo}[${i + 1}]`;
    if (typeof x !== 'string' || !x.trim()) { fehler.push(`${w}: muss ein Text sein.`); return; }
    if (typ === 'bildpfade' && !istBildPfad(x)) { fehler.push(`${w}: ${JSON.stringify(x)} ist kein Bild in der App (Pfad wie "bilder/uebungen/name-1.webp", keine Internet-Adresse).`); return; }
    const v = typ === 'muskeln' ? muskelName(x) : x.trim();
    if (!v) { fehler.push(`${w}: unbekannter Muskel ${JSON.stringify(x)}. Erlaubt: ${MUSKELN.join(', ')}.`); return; }
    if (!aus.includes(v)) aus.push(v);
  });
  return aus;
}

/** Einträge einer Mahlzeit: name, marke, Menge als gramm oder menge + einheit, freiwillig eigene Werte pro 100 g. */
function pruefeEssen(wert, wo, fehler) {
  if (!Array.isArray(wert) || !wert.length) { fehler.push(`${wo}: muss eine Liste mit mindestens einem Eintrag sein.`); return undefined; }
  const aus = [];
  wert.forEach((roh, i) => {
    const w = `${wo}[${i + 1}]`;
    if (!roh || typeof roh !== 'object' || typeof roh.name !== 'string' || !roh.name.trim()) { fehler.push(`${w}: jeder Eintrag braucht einen "name".`); return; }
    const da = (f) => roh[f] !== undefined && roh[f] !== null;
    const x = { name: roh.name.trim(), werte: {} };
    if (typeof roh.marke === 'string' && roh.marke.trim()) x.marke = roh.marke.trim();
    if (da('gramm') === da('menge')) { fehler.push(`${w} („${x.name}“): genau eine Mengenangabe nötig, "gramm" oder "menge" mit "einheit".`); return; }
    if (da('gramm')) {
      const g = pruefeWert(Z(0.1, 20000), roh.gramm, `${w}.gramm`, fehler);
      if (g === undefined) return;
      Object.assign(x, { menge: g, einheit: 'g' });
    } else {
      const m = parseMenge(roh.menge);
      if (m === null || m > 20000) { fehler.push(`${w}.menge: muss eine Zahl oder ein Bruch wie "1/6" sein (ist: ${JSON.stringify(roh.menge)}).`); return; }
      if (typeof roh.einheit !== 'string' || !roh.einheit.trim()) { fehler.push(`${w}: zu "menge" gehört eine "einheit" (z. B. "Stück", "Topf", "Portion").`); return; }
      Object.assign(x, { menge: m, einheit: roh.einheit.trim() });
    }
    for (const [feld, , , , max] of WERTE_100G) if (da(feld)) {
      const v = pruefeWert(Z(0, max), roh[feld], `${w}.${feld} (pro 100 g)`, fehler);
      if (v !== undefined) x.werte[feld] = v;
    }
    aus.push(x);
  });
  return aus;
}

/** Trägt eine Mahlzeit ein (state ist die Kopie). Schon vorhandene gleiche Einträge kommen nicht doppelt dazu. */
function mahlzeitEintragen(state, e, p, fehler, jetzt) {
  const hinweis = (neu) => p.felder.push({ feld: 'hinweis', alt: null, neu });
  p.titel = `${e.mahlzeit}, ${de(e.datum)}`;
  const vorher = quelleAm(state, e.datum);
  const vorhandene = [...eintraegeAm(state, e.datum, e.mahlzeit)];
  const neue = [];
  for (const x of e.eintraege) {
    const wo = `${p.titel}, „${x.name}“`;
    let f = findeNachName(state, x.name, x.marke);
    const eigene = Object.keys(x.werte).length > 0;
    if (f.mehrere) { fehler.push(`${wo}: gibt es mehrmals. Bitte die Marke angeben (${f.mehrere.map((l) => l.marke).join(', ')}).`); continue; }
    if (!f.x && eigene) {
      const l = neuesLebensmittel({ name: x.name, marke: x.marke || '', quelle: 'Claude', ...x.werte });
      (state.lebensmittel ||= []).push(l);
      f = { art: 'lebensmittel', x: l };
      p.felder.push({ feld: 'neuesLebensmittel', alt: null, neu: `${l.name}${l.marke ? ` (${l.marke})` : ''}, ${typeof l.kcal === 'number' ? `${fmt(l.kcal)} kcal pro 100 g` : 'kcal unbekannt'}${l.unvollstaendig ? ', unvollständig' : ''}` });
    } else if (f.x && eigene) hinweis(`„${x.name}“ gibt es schon. Es gelten die gespeicherten Nährwerte.`);
    if (!f.x) { fehler.push(`${wo}: kein Lebensmittel oder Rezept mit diesem Namen.${f.aehnlich.length ? ` Ähnlich: ${f.aehnlich.join(', ')}.` : ''} Lege es zuerst an oder gib die Nährwerte pro 100 g mit.`); continue; }
    const auswahl = alsAuswahl(f.x, f.art);
    const einheit = einheitVon(auswahl, x.einheit);
    const eintrag = einheit && neuerEintrag(auswahl, x.menge, einheit, e.mahlzeit, jetzt);
    if (!eintrag) { fehler.push(`${wo}: ${x.einheit === 'g' ? 'hat kein bekanntes Gewicht, Gramm lassen sich nicht umrechnen' : `kennt die Einheit „${x.einheit}“ nicht`}. Möglich: ${auswahl.einheiten.map((y) => y.name).join(', ')}.`); continue; }
    const i = vorhandene.findIndex((v) => v.art === eintrag.art && v.ref === eintrag.ref && (eintrag.gramm === null || v.gramm === null ? v.einheit === eintrag.einheit && v.menge === eintrag.menge : Math.abs(v.gramm - eintrag.gramm) < 0.05));
    if (i >= 0) { vorhandene.splice(i, 1); hinweis(`${eintrag.name}, ${mengeText(eintrag, fmt)} steht dort schon und wird nicht doppelt eingetragen.`); continue; }
    neue.push({ ...eintrag, quelle: 'Claude' });
    p.felder.push({ feld: 'essen', alt: null, neu: `${eintrag.name}, ${mengeText(eintrag, fmt)} · ${typeof eintrag.werte.kcal === 'number' ? `${fmt(eintrag.werte.kcal)} kcal` : 'kcal unbekannt'}` });
  }
  if (!neue.length) { p.art = 'gleich'; return; }
  trageEin(state, e.datum, neue);
  const tag = state.tage[e.datum];
  if (vorher === 'import' && quelleAm(state, e.datum) === 'app' && tag && WERTE_100G.some(([f]) => typeof tag[f] === 'number')) hinweis('Ab jetzt zählen für diesen Tag deine Einträge statt der Yazio-Werte. Umschalten geht unter „Essen“.');
}

function pruefeUebungen(wert, wo, fehler) {
  if (!Array.isArray(wert)) { fehler.push(`${wo}: muss eine Liste sein.`); return undefined; }
  const aus = [];
  wert.forEach((u, i) => {
    const w = `${wo}[${i + 1}]`;
    if (!u || typeof u !== 'object' || typeof u.name !== 'string' || !u.name.trim()) { fehler.push(`${w}: jede Übung braucht einen "name".`); return; }
    const saetze = [];
    if (u.saetze !== undefined && u.saetze !== null) {
      if (!Array.isArray(u.saetze)) { fehler.push(`${w}.saetze: muss eine Liste sein.`); return; }
      u.saetze.forEach((s, j) => {
        const ws = `${w}.saetze[${j + 1}]`;
        if (!s || typeof s !== 'object') { fehler.push(`${ws}: ungültiger Satz.`); return; }
        const satz = {};
        for (const [feld, spec] of [['wdh', G(0, 10000)], ['kg', Z(0, 1000)], ['sek', Z(0, 36000)], ['start', ['zeitpunkt']], ['dauer_sek', G(0, 36000)], ['pause_sek', G(0, 36000)], ['band', ['text']]]) {
          if (s[feld] === undefined || s[feld] === null) continue;
          const v = pruefeWert(spec, s[feld], `${ws}.${feld}`, fehler);
          if (v !== undefined) satz[feld] = v;
        }
        saetze.push(satz);
      });
    }
    const uebung = { name: u.name.trim(), saetze };
    if (typeof u.notiz === 'string' && u.notiz.trim()) uebung.notiz = u.notiz.trim();
    if (u.pause_geplant_sek !== undefined && u.pause_geplant_sek !== null) { const v = pruefeWert(G(0, 3600), u.pause_geplant_sek, `${w}.pause_geplant_sek`, fehler); if (v !== undefined) uebung.pause_geplant_sek = v; }
    aus.push(uebung);
  });
  return aus;
}

// Platzhalter für leere Werte, bis bekannt ist, in welchem Eintrag sie stehen (kommt in echten Texten nicht vor)
const LEER = '\u0000leer';

/** Leere Werte ("schritte": , oder "schritte": }) lesbar machen. Texte in Anführungszeichen bleiben unberührt. */
const leereWerteFuellen = (json) => json.replace(/("(?:\\.|[^"\\])*")(\s*:(?=\s*[,}]))?/g, (alles, text, leer) => (leer ? `${text}: ${JSON.stringify(LEER)}` : alles));

/** Ersetzt die Platzhalter durch null und liefert die Stellen, z. B. ["schritte", "uebungen[1].saetze[2].kg"]. */
function leereStellen(objekt, pfad = '') {
  const aus = [];
  for (const [k, v] of Object.entries(objekt)) {
    const wo = Array.isArray(objekt) ? `${pfad}[${Number(k) + 1}]` : pfad ? `${pfad}.${k}` : k;
    if (v === LEER) { objekt[k] = null; aus.push(wo); } else if (v && typeof v === 'object') aus.push(...leereStellen(v, wo));
  }
  return aus;
}

/**
 * Prüft den eingefügten Text. Ergebnis: { ok, fehler: [Text], eintraege: [geprüfte Einträge], hinweise: [Text] }.
 * Bei Fehlern wird NICHTS übernommen.
 * Leere Werte (Kurzbefehl) gelten als null; die Felder stehen am Eintrag in "leer" und in den Hinweisen.
 */
export function leseImport(text) {
  const fehler = [];
  const hinweise = [];
  if (typeof text !== 'string' || !text.trim()) return { ok: false, fehler: ['Das Feld ist leer. Füge den Block von Claude ein.'], eintraege: [], hinweise };

  let s = text.trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  if (!s.startsWith(KOPF)) {
    return { ok: false, fehler: [`Der Block muss mit der Zeile „${KOPF}“ beginnen.`], eintraege: [], hinweise };
  }
  s = s.slice(KOPF.length).trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();

  let daten;
  try {
    daten = JSON.parse(leereWerteFuellen(s));
  } catch (e) {
    return { ok: false, fehler: [`Der JSON-Teil ist nicht lesbar (vermutlich unvollständig kopiert): ${e.message}`], eintraege: [], hinweise };
  }
  if (!daten || typeof daten !== 'object' || !Array.isArray(daten.eintraege)) {
    return { ok: false, fehler: ['Es fehlt die Liste "eintraege".'], eintraege: [], hinweise };
  }
  if (daten.eintraege.length === 0) return { ok: false, fehler: ['Die Liste "eintraege" ist leer.'], eintraege: [], hinweise };

  const eintraege = [];
  daten.eintraege.forEach((roh, i) => {
    const nr = `Eintrag ${i + 1}`;
    const leere = roh && typeof roh === 'object' ? leereStellen(roh) : [];
    if (!roh || typeof roh !== 'object' || Array.isArray(roh)) { fehler.push(`${nr}: ist kein gültiger Eintrag.`); return; }
    const felder = FELDER[roh.typ];
    if (!felder) { fehler.push(`${nr}: unbekannter Typ ${JSON.stringify(roh.typ)}. Erlaubt: ${Object.keys(FELDER).join(', ')}.`); return; }
    const wo = `${nr} (${TYP_NAMEN[roh.typ]})`;
    const e = { typ: roh.typ };
    if (leere.length) e.leer = leere;
    for (const feld of leere) hinweise.push(`${daten.eintraege.length > 1 ? `${wo}, ` : ''}${feld}: kein Wert, wird übersprungen`);

    if (!OHNE_DATUM.includes(roh.typ)) {
      if (!istDatum(roh.datum)) { fehler.push(`${wo}: ungültiges oder fehlendes Datum ${JSON.stringify(roh.datum)} (erwartet JJJJ-MM-TT).`); return; }
      e.datum = roh.datum;
    }
    const unbekannt = [];
    for (const [feld, wert] of Object.entries(roh)) {
      if (feld === 'typ' || (feld === 'datum' && !OHNE_DATUM.includes(roh.typ))) continue;
      const spec = felder[feld];
      if (!spec) { unbekannt.push(feld); continue; }
      if (wert === null) continue; // null = nicht ändern
      // Messwerte aus dem Kurzbefehl: leer oder 0 heißt „keine Messung“ (z. B. Band noch nicht synchronisiert)
      if (MESSWERTE.has(feld) && (wert === '' || wert === 0 || wert === '0')) continue;
      // Der Kurzbefehl schreibt Dezimalpunkte: "7.125" ist hier 7,125 und nicht siebentausend
      const wertLesbar = MESSWERTE.has(feld) && /^(zahl|ganz)/.test(spec[0]) && typeof wert === 'string' && /^\d+\.\d+$/.test(wert.trim()) ? Number(wert.trim()) : wert;
      const v = pruefeWert(spec, wertLesbar, `${wo}, Feld "${feld}"`, fehler);
      // Körpergewicht wird auf eine Nachkommastelle gerundet (Health liefert oft viele Stellen).
      if (v !== undefined) e[feld] = feld === 'gewicht_kg' ? runde(v, 1) : v;
    }
    for (const [feld, spec] of Object.entries(felder)) {
      if (spec[0].endsWith('*') && (e[feld] === undefined || e[feld] === '')) fehler.push(`${wo}: Pflichtfeld "${feld}" fehlt.`);
    }
    if (roh.typ === 'ziel' && e.schluessel && !ZIEL_INFO[e.schluessel]) {
      fehler.push(`${wo}: unbekannter Ziel-Schlüssel "${e.schluessel}". Erlaubt: ${Object.keys(ZIEL_INFO).join(', ')}.`);
    }
    if (roh.typ === 'modus' && e.art && e.von) {
      const f = modusFehler(e);
      if (f) fehler.push(`${wo}: ${f}`);
      // Zwei Modi im selben Block dürfen sich nicht überschneiden ("normal" darf es: es beendet nur)
      const anderer = e.art !== 'normal' && eintraege.find((x) => x.typ === 'modus' && x.art !== 'normal' && x.von <= (e.bis || '9999-12-31') && e.von <= (x.bis || '9999-12-31'));
      if (anderer) fehler.push(`${wo}: überschneidet sich mit Eintrag ${anderer.index + 1} (${zeitraumText(anderer)}). Zeiträume dürfen sich nicht überschneiden.`);
    }
    if (roh.typ === 'ereignis' && e.art && e.von && e.bis && e.name) {
      const f = ereignisFehler(e);
      if (f) fehler.push(`${wo}: ${f}`);
    }
    if (roh.typ === 'uebung_info') {
      const doppelt = (e.muskeln_haupt || []).filter((m) => (e.muskeln_hilf || []).includes(m));
      if (doppelt.length) fehler.push(`${wo}: ${doppelt.join(', ')} steht bei Haupt- und Hilfsmuskeln. Jeden Muskel nur einmal nennen.`);
    }
    if (unbekannt.length) hinweise.push(`${wo}${e.datum ? ' ' + de(e.datum) : ''}: unbekannte Felder ignoriert: ${unbekannt.join(', ')}`);
    e.index = i;
    eintraege.push(e);
  });

  if (fehler.length) return { ok: false, fehler, eintraege: [], hinweise };
  return { ok: true, fehler: [], eintraege, hinweise };
}

const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const leer = (v) => v === undefined || v === null || v === '';

/** Übernimmt Felder in einen Datensatz und meldet die Unterschiede. */
function mische(ziel, quelle, felder) {
  const diff = [];
  for (const feld of felder) {
    if (quelle[feld] === undefined) continue;
    if (!gleich(ziel[feld], quelle[feld])) {
      diff.push({ feld, alt: leer(ziel[feld]) ? null : ziel[feld], neu: quelle[feld] });
      ziel[feld] = quelle[feld];
    }
  }
  return diff;
}

function messungFinden(state, datum, quelle) {
  const amTag = state.messungen.filter((m) => m.datum === datum);
  if (quelle !== undefined) return amTag.find((m) => (m.quelle || '') === quelle) || null;
  return amTag.length === 1 ? amTag[0] : null;
}

/**
 * Wendet geprüfte Einträge auf eine KOPIE des Stands an.
 * optionen.ersetzen: { [index]: false } überspringt das Ersetzen eines vorhandenen Trainings.
 * optionen.auto: Einträge aus einer import-auto-Datei. Von Hand gesetzte Tagesfelder bleiben (posten[].geschuetzt nennt sie).
 * optionen.jetzt: Zeitpunkt für neue Essenseinträge (Startwert: jetzt).
 * fehler: erst mit dem Stand erkennbar (z. B. unbekannter Name in einer Mahlzeit). Dann ist state unverändert: nichts übernehmen.
 * Ergebnis: { state: neuer Stand, fehler: [Text], posten: [{ index, typ, datum, titel, art, felder, rueckfrage, auffaellig: [Text] }] }
 * auffaellig: unglaubwürdige Werte (nur Hinweis, übernommen wird trotzdem)
 * art: 'neu' | 'aenderung' | 'ersetzt' | 'gleich' | 'uebersprungen'
 */
export function verarbeite(stateAlt, eintraege, optionen = {}) {
  const state = structuredClone(stateAlt);
  const ersetzen = optionen.ersetzen || {};
  const posten = [];
  const fehler = [];

  // Mahlzeiten zuletzt: Sie dürfen Lebensmittel und Rezepte aus demselben Block benutzen
  for (const e of [...eintraege.filter((x) => x.typ !== 'mahlzeit'), ...eintraege.filter((x) => x.typ === 'mahlzeit')]) {
    const p = { index: e.index, typ: e.typ, datum: e.datum || e.gueltig_ab, titel: '', art: 'neu', felder: [], rueckfrage: false };

    if (e.typ === 'tag') {
      p.titel = `Tag ${de(e.datum)}`;
      const vorhanden = !!state.tage[e.datum];
      const tag = state.tage[e.datum] || (state.tage[e.datum] = { datum: e.datum });
      const felder = Object.keys(FELDER.tag).filter((f) => f !== 'bauch_cm');
      const herkunft = tag.herkunft || {};
      const q = { ...e };
      const salz = salzHinweis(e.salz_g);
      if (optionen.auto) {
        const mass = messungFinden(state, e.datum, 'Maßband') || {};
        for (const feld of Object.keys(FELDER.tag)) {
          const wert = (feld === 'bauch_cm' ? mass : tag)[feld];
          if (q[feld] === undefined || herkunft[feld] !== 'manuell' || leer(wert)) continue;
          if (!gleich(wert, q[feld])) (p.geschuetzt ||= []).push({ feld, wert, import: q[feld] });
          delete q[feld];
        }
      }
      if (salz && q.salz_g !== undefined) p.auffaellig = [salz];
      // Ein neuer Eiweißwert ersetzt einen als ungenau markierten: Markierung fällt weg.
      const korrigiert = tag.ungenau === true && q.ungenau === undefined && q.eiweiss_g !== undefined && q.eiweiss_g !== tag.eiweiss_g;
      p.felder = mische(tag, korrigiert ? { ...q, ungenau: false } : q, felder);
      if (q.bauch_cm !== undefined) {
        let m = messungFinden(state, e.datum, 'Maßband');
        if (!m) { m = { id: neueId(), datum: e.datum, quelle: 'Maßband' }; state.messungen.push(m); }
        p.felder.push(...mische(m, q, ['bauch_cm']));
      }
      // Bestätigte Werte von Claude: „auto“ stimmt dann nicht mehr; „manuell“ bleibt, damit der Schutz weiter gilt.
      if (optionen.auto) for (const feld of Object.keys(FELDER.tag)) { if (q[feld] !== undefined) merkeHerkunft(state, e.datum, feld, 'auto'); }
      else for (const { feld } of p.felder) if (herkunft[feld] === 'auto') merkeHerkunft(state, e.datum, feld, null);
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
      if (p.art !== 'gleich' && WERTE_100G.some(([f]) => q[f] !== undefined) && quelleAm(state, e.datum) === 'app') p.felder.push({ feld: 'hinweis', alt: null, neu: 'Für diesen Tag zählen deine eigenen Einträge in der App. Die importierten Nährwerte werden getrennt gespeichert.' });
    } else if (e.typ === 'training') {
      p.titel = `Training ${e.einheit}, ${de(e.datum)}`;
      const i = state.trainings.findIndex((t) => t.typ === 'kraft' && t.datum === e.datum && t.einheit === e.einheit);
      const neu = { id: neueId(), typ: 'kraft', datum: e.datum, einheit: e.einheit, dauer_min: e.dauer_min ?? null, verkuerzt: e.verkuerzt ?? false, uebungen: e.uebungen || [], notiz: e.notiz || '' };
      for (const f of [...CHECK_FELDER, ...UHR_FELDER, 'start', 'ende']) if (e[f] !== undefined && e[f] !== null) neu[f] = e[f];
      const anzahl = (n) => (n === 1 ? '1 Übung' : `${n} Übungen`);
      p.felder = [{ feld: 'uebungen', alt: null, neu: anzahl(neu.uebungen.length) }];
      if (i >= 0) {
        p.rueckfrage = true;
        const alt = state.trainings[i];
        p.felder = [{ feld: 'uebungen', alt: anzahl((alt.uebungen || []).length), neu: anzahl(neu.uebungen.length) }];
        if (ersetzen[e.index] === false) p.art = 'uebersprungen';
        else {
          // Leere Werte ändern nichts, auch wenn die Einheit sonst ersetzt wird
          for (const f of e.leer || []) if (f in FELDER.training && alt[f] !== undefined) neu[f] = alt[f];
          for (const f of UHR_FELDER) if (neu[f] === undefined && alt[f] !== undefined) neu[f] = alt[f]; // Werte der Uhr gehen nicht verloren
          p.felder[0].neu = anzahl(neu.uebungen.length);
          neu.id = alt.id; state.trainings[i] = neu; p.art = 'ersetzt'; }
      } else {
        state.trainings.push(neu);
      }
    } else if (e.typ === 'cardio') {
      p.titel = `${e.art}, ${de(e.datum)}`;
      let c = state.trainings.find((t) => t.typ === 'cardio' && t.datum === e.datum && t.art === e.art);
      const vorhanden = !!c;
      if (!c) { c = { id: neueId(), typ: 'cardio', datum: e.datum, art: e.art }; state.trainings.push(c); }
      p.felder = mische(c, e, ['dauer_min', 'km', 'km_geschaetzt', 'quelle', 'puls_schnitt', 'puls_max', 'kcal_aktiv', 'notiz', 'zeit_sek', 'tempo_min_km', 'schmerz']);
      zeitAngleichen(c, e);
      // Mit Strecke und Zeit rechnet die App das Tempo selbst
      if (c.tempo_min_km !== undefined && tempoVon(c) !== c.tempo_min_km) { delete c.tempo_min_km; p.felder = p.felder.filter((x) => x.feld !== 'tempo_min_km'); }
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
    } else if (e.typ === 'messung') {
      p.titel = `Messung ${de(e.datum)}${e.quelle ? ' (' + e.quelle + ')' : ''}`;
      let m = messungFinden(state, e.datum, e.quelle);
      const vorhanden = !!m;
      if (!m) { m = { id: neueId(), datum: e.datum, quelle: e.quelle || '' }; state.messungen.push(m); }
      p.felder = mische(m, e, Object.keys(FELDER.messung).filter((f) => f !== 'quelle'));
      if (m.quelle === 'Maßband' && p.felder.some((x) => x.feld === 'bauch_cm') && state.tage[e.datum]?.herkunft?.bauch_cm === 'auto') merkeHerkunft(state, e.datum, 'bauch_cm', null);
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
    } else if (e.typ === 'ziel') {
      const info = ZIEL_INFO[e.schluessel];
      p.titel = `Ziel „${info.gruppe}: ${info.name}“ ab ${de(e.gueltig_ab)}`;
      const alt = state.ziele.find((z) => z.schluessel === e.schluessel && z.gueltig_ab === e.gueltig_ab);
      if (alt && alt.wert === e.wert) p.art = 'gleich';
      else {
        p.art = alt ? 'aenderung' : 'neu';
        p.felder = [{ feld: 'wert', alt: alt ? alt.wert : null, neu: e.wert }];
        setzeZiel(state.ziele, e.schluessel, e.gueltig_ab, e.wert);
      }
    } else if (e.typ === 'rezept') {
      p.titel = `Rezept „${e.name}“`;
      if (!Array.isArray(state.rezepte)) state.rezepte = [];
      let r = state.rezepte.find((x) => x.name.trim().toLowerCase() === e.name.toLowerCase());
      const vorhanden = !!r;
      if (!r) { r = { ...neuesRezept(e.kategorie), name: e.name }; state.rezepte.push(r); }
      const diff = mische(r, e, Object.keys(FELDER.rezept).filter((f) => f !== 'name'));
      p.felder = diff.map((d) => (d.feld === 'zutaten' ? { feld: 'zutaten', alt: d.alt ? `${d.alt.length} Zutaten` : null, neu: d.neu.map((z) => `${z.menge} ${z.name}`.trim()).join(', ') } : d));
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
    } else if (e.typ === 'lebensmittel') {
      p.titel = `Lebensmittel „${e.name}“${e.marke ? ` (${e.marke})` : ''}`;
      if (!Array.isArray(state.lebensmittel)) state.lebensmittel = [];
      let l = findeLebensmittel(state.lebensmittel, e.name, e.marke);
      const vorhanden = !!l;
      if (!l) { l = neuesLebensmittel({ name: e.name, marke: e.marke || '', quelle: 'Claude' }); state.lebensmittel.push(l); }
      const doppelt = e.barcode && state.lebensmittel.find((x) => x !== l && x.barcode === e.barcode);
      const portionen = e.portionen && mischePortionen(l.portionen, e.portionen);
      const text = (liste) => liste.map((x) => `${x.name} = ${fmt(x.gramm, 1)} g`).join(', ');
      p.felder = mische(l, { ...e, portionen }, ['barcode', ...WERTE_100G.map(([f]) => f), 'portionen'])
        .map((d) => (d.feld === 'portionen' ? { feld: 'portionen', alt: d.alt && d.alt.length ? text(d.alt) : null, neu: text(d.neu) } : d));
      pruefeVollstaendig(l);
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
      if (doppelt) p.felder.push({ feld: 'hinweis', alt: null, neu: `Diesen Barcode hat schon „${doppelt.name}“.` });
    } else if (e.typ === 'mahlzeit') {
      mahlzeitEintragen(state, e, p, fehler, optionen.jetzt || berlinIso(Date.now()));
    } else if (e.typ === 'einheit') {
      p.titel = `Trainingsplan: Einheit „${e.name}“`;
      const plan = state.einstellungen.plan;
      const alt = plan.einheiten[e.name];
      const kurz = (u) => `${u.name} (${u.saetze} × ${u.sek ? u.sek + ' Sek.' : u.wdh || '?'}${u.kg ? ', ' + fmt(u.kg, 1) + ' kg' : ''}${typeof u.pause_sek === 'number' ? ', Pause ' + u.pause_sek + ' Sek.' : ''})${u.schwer ? ' [anspruchsvoller: ' + u.schwer.name + ']' : ''}`;
      if (alt && gleich(alt, e.uebungen)) p.art = 'gleich';
      else {
        p.art = alt ? 'ersetzt' : 'neu';
        p.felder = [{ feld: 'uebungen', alt: alt ? alt.map((u) => u.name).join(', ') : null, neu: e.uebungen.map(kurz).join(' · ') }];
        plan.einheiten[e.name] = e.uebungen;
      }
    } else if (e.typ === 'plantag') {
      p.titel = `Wochenplan: ${WT_LANG[e.wochentag - 1]}${e.gueltig_ab ? ` (ab ${de(e.gueltig_ab)})` : ''}`;
      const plan = state.einstellungen.plan;
      const alt = plan.wochenplan[e.wochentag] || { typ: 'frei', text: '' };
      const neu = structuredClone(alt);
      if (e.art !== undefined) neu.typ = e.art;
      if (e.einheit !== undefined) neu.einheit = e.einheit;
      if (e.minuten !== undefined) neu.minuten = e.minuten;
      if (e.text !== undefined) neu.text = e.text;
      if (e.kurz !== undefined) { if (e.kurz.trim()) neu.kurz = e.kurz.trim(); else delete neu.kurz; } // leerer Text entfernt den Kurznamen
      else if (neu.typ !== alt.typ) delete neu.kurz; // andere Art: der alte Kurzname passt nicht mehr
      if (e.wahl !== undefined) { if (e.wahl.length) neu.wahl = e.wahl; else delete neu.wahl; }
      if (neu.typ !== 'kraft' && neu.typ !== 'bonus') { delete neu.einheit; delete neu.wahl; }
      if (neu.typ !== 'laufband') delete neu.minuten;
      if ((neu.typ === 'kraft' || neu.typ === 'bonus') && !neu.einheit && neu.wahl) neu.einheit = neu.wahl[0].einheit;
      const text = (x) => `${x.text || PLAN_ART_NAMEN[x.typ] || x.typ} [${PLAN_ART_NAMEN[x.typ] || x.typ}${x.einheit ? ': ' + x.einheit : ''}${x.minuten ? ', ' + x.minuten + ' Min.' : ''}]${x.kurz ? ` · Kurzname: ${x.kurz}` : ''}${x.wahl ? ' · Auswahl: ' + x.wahl.map((w) => `${w.text} → ${w.einheit}`).join(' / ') : ''}`;
      if (gleich(alt, neu)) p.art = 'gleich';
      else {
        p.art = 'aenderung';
        p.felder = [{ feld: 'plantag', alt: text(alt), neu: text(neu) }];
        const fehlend = [...new Set([neu.einheit, ...(neu.wahl || []).map((w) => w.einheit)].filter((n) => n && !plan.einheiten[n]))];
        if (fehlend.length) p.felder.push({ feld: 'hinweis', alt: null, neu: `Die Einheit ${fehlend.map((n) => `„${n}“`).join(', ')} gibt es im Plan noch nicht.` });
        // Mit "gueltig_ab" werden frühere Tage weiter nach dem bisherigen Wochenplan bewertet.
        if (e.gueltig_ab) {
          const bis = plusTage(e.gueltig_ab, -1);
          plan.wochenplanAlt = plan.wochenplanAlt || [];
          if (bis >= (state.einstellungen.start || '') && !plan.wochenplanAlt.some((a) => a.bis >= bis)) plan.wochenplanAlt.push({ bis, wochenplan: structuredClone(plan.wochenplan) });
        }
        plan.wochenplan[e.wochentag] = neu;
      }
    } else if (e.typ === 'modus') {
      p.datum = e.von;
      const zeitraum = zeitraumText({ von: e.von, bis: e.bis || null });
      p.titel = e.art === 'normal' ? `Modus normal (${zeitraum})` : `${modusTitel(e)} (${zeitraum})`;
      const alt = state.einstellungen.modi || [];
      const { modi, betroffen } = modusEintragen(alt, e);
      if (gleich(modi, alt)) p.art = 'gleich';
      else {
        p.art = e.art === 'normal' ? 'aenderung' : 'neu';
        p.felder = e.art === 'normal' ? [] : [{ feld: 'modus', alt: null, neu: `${modusTitel(e)}, ${zeitraum}` }];
        // Vorhandene Zeiträume an dieser Stelle werden gekürzt, geteilt oder entfernt (keine Überschneidung)
        for (const x of betroffen) p.felder.push({ feld: 'modus', alt: `${modusTitel(x.alt)}, ${zeitraumText(x.alt)}`, neu: x.rest.length ? x.rest.map((r) => `${modusTitel(r)}, ${zeitraumText(r)}`).join(' und ') : 'entfernt' });
        state.einstellungen.modi = modi;
      }
    } else if (e.typ === 'ereignis') {
      p.datum = e.von;
      p.titel = `Ereignis „${e.name}“ (${EREIGNIS_ARTEN[e.art].name})`;
      const alt = findeEreignis(state, e);
      const x = alt || { id: neueId(), von: e.von, bis: e.bis, art: e.art, name: e.name };
      if (!alt) { (state.ereignisse ||= []).push(x); p.felder.push({ feld: 'zeitraum', alt: null, neu: zeitraumText(e) }); }
      else if (alt.bis !== e.bis) { p.felder.push({ feld: 'zeitraum', alt: zeitraumText(alt), neu: zeitraumText(e) }); alt.bis = e.bis; }
      if (e.farbe && x.farbe !== e.farbe) { p.felder.push({ feld: 'farbe', alt: x.farbe ? EREIGNIS_FARBEN[x.farbe] : null, neu: EREIGNIS_FARBEN[e.farbe] }); x.farbe = e.farbe; }
      p.art = !alt ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
      if (p.art !== 'gleich' && modusDazu(state, x)) p.felder.push({ feld: 'hinweis', alt: null, neu: 'Dieser Zeitraum ist schon als Modus eingetragen und erscheint in den Graphen nur einmal.' });
    } else if (e.typ === 'uebung_info') {
      p.titel = `Übungsinfo „${e.name}“`;
      const r = infoEintragen(state, e);
      p.felder = r.felder;
      p.art = r.neu ? 'neu' : r.felder.length ? 'aenderung' : 'gleich';
      for (const neu of r.hinweise) p.felder.push({ feld: 'hinweis', alt: null, neu });
    } else if (e.typ === 'blutwert') {
      p.titel = `Blutwert ${e.name}, ${de(e.datum)}`;
      let b = state.blutwerte.find((x) => x.datum === e.datum && x.name === e.name);
      const vorhanden = !!b;
      if (!b) { b = { id: neueId(), datum: e.datum, name: e.name }; state.blutwerte.push(b); }
      p.felder = mische(b, e, ['wert', 'wert_text', 'einheit', 'norm_min', 'norm_max']);
      p.art = !vorhanden ? 'neu' : p.felder.length ? 'aenderung' : 'gleich';
    }
    posten.push(p);
  }
  posten.sort((a, b) => a.index - b.index);
  return { state: fehler.length ? stateAlt : state, posten, fehler };
}
