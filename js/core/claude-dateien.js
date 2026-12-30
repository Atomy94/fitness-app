// Inhalte der Dateien, die die App für Claude in den Dropbox-Ordner legt:
//   stand.md                 aktueller Stand (letzte 8 Wochen im Detail, alle Wochen als Übersicht)
//   rezepte.md               alle Rezepte
//   uebungen.md              alle Übungen mit Ausführung und Muskeln, und was davon fehlt
//   LIESMICH-fuer-Claude.md  Anleitung: wie lesen, wie Einträge ablegen (Importformat)
//   sicherung/fitness-sicherung.json   vollständige Sicherung
// Claude legt neue Einträge als Datei in "eingang/" ab; die App holt sie ab.

import { ZIEL_INFO, zielWert, minimalAktiv } from './ziele.js';
import { wochenWertung, tagBewertung } from './bewertung.js';
import { tagWertung, wochenProzent } from './wertung.js';
import { SAMMLUNGEN } from './state.js';
import { ereignisListe, EREIGNIS_FARBEN } from './ereignisse.js';
import { tempoFuerClaude } from './tempo.js';
import { kraftIndexFuerClaude } from './kraftindex.js';
import { monatswerteFuerClaude } from './monate.js';
import { KATEGORIEN, NAEHRWERTE } from './rezepte.js';
import { alleTage, quelleWahl, quelleAm, eintraegeAm, summe, mengeText, MAHLZEITEN } from './essen.js';
import { WERTE_100G, fehlendeWerte } from './lebensmittel.js';
import { MUSKELN, MAX_TIPPS, alleUebungen, fehltBei } from './uebungsinfo.js';
import { fmt, runde } from './zahl.js';
import { de, montag, plusTage, kw, WT_LANG } from './datum.js';
import { modusAm, modusListe, modusTitel, zeitraumText } from './modus.js';
import { bandReihe } from './band.js';
import { volumen } from './volumen.js';
import { dauerText, tempoVon, tempoText, schmerzfreiInFolge } from './cardio.js';
import { urlaubHeute, urlaubReferenz, wocheImUrlaub, studioText } from './urlaub.js';

/** Modus heute für stand.md/Export. */
function modusJson(m) {
  if (!m) return { art: 'normal' };
  const aus = { art: m.art, von: m.von, bis: m.bis || null };
  if (m.name) aus.name = m.name;
  if (typeof m.referenz_kg === 'number') aus.referenz_kg = m.referenz_kg;
  return aus;
}

/** Referenzgewicht des laufenden, sonst des nächsten, sonst des letzten Urlaubs. */
function referenzGewicht(state, heuteIso) {
  const urlaube = modusListe(state.einstellungen).filter((m) => m.art === 'urlaub');
  const m = urlaube.find((x) => x.von <= heuteIso && heuteIso <= x.bis) || urlaube.find((x) => x.von > heuteIso) || urlaube.filter((x) => x.bis < heuteIso).at(-1);
  return m ? urlaubReferenz(state, m) : null;
}

export const ORDNER = { eingang: '/eingang', erledigt: '/erledigt', sicherung: '/sicherung' };
export const DATEI = { stand: '/stand.md', rezepte: '/rezepte.md', lebensmittel: '/lebensmittel.md', uebungen: '/uebungen.md', liesmich: '/LIESMICH-fuer-Claude.md', sicherung: '/sicherung/fitness-sicherung.json' };
export const LIESMICH_VERSION = 33;

const ohneId = ({ id, ...rest }) => rest;
const nachDatum = (a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);

function wochenUebersicht(state, heuteIso, maxWochen) {
  const wochen = [];
  const start = state.einstellungen.start || heuteIso;
  for (let mo = montag(heuteIso), i = 0; mo >= montag(start) && i < maxWochen; mo = plusTage(mo, -7), i++) {
    const w = wochenWertung(state, mo, heuteIso);
    if (!w.hatDaten) continue;
    const gewichte = w.tage.map((t) => t.tag.gewicht_kg).filter((v) => typeof v === 'number');
    wochen.push({
      kw: kw(mo), montag: mo, ernaehrung: `${w.ernaehrung.x}/7`, training: `${w.training.x}/${w.training.von}`, schritte: `${w.schritte.x}/7`,
      schritte_schnitt: w.schritteSchnitt === null ? null : Math.round(w.schritteSchnitt),
      kcal_schnitt: w.kcalSchnitt === null ? null : Math.round(w.kcalSchnitt), kcal_schnitt_status: w.kcalSchnittStatus,
      wertung_pct: (() => { const p = wochenProzent(state, mo, heuteIso); return p.prozent === null ? null : Math.round(p.prozent); })(),
      gewicht_schnitt_kg: gewichte.length ? Math.round((gewichte.reduce((a, b) => a + b, 0) / gewichte.length) * 100) / 100 : null,
      ...(() => { const u = wocheImUrlaub(state.einstellungen, mo); return u.regeln ? {} : { urlaub_tage: u.urlaubTage, nach_urlaub: u.nachUrlaub, entscheidungsregeln_anwenden: false }; })(),
    });
  }
  return wochen;
}

/** Daten für Claude. tageZahl = 0 bedeutet: alle Tage und Trainings. */
/** Mahlzeiten eines Tages für Claude; {} ohne Einträge. Steht neben den Tageswerten, egal welche Quelle zählt. */
function essenFuerClaude(state, datum) {
  const alle = eintraegeAm(state, datum);
  if (!alle.length) return {};
  const s = summe(alle);
  const tag = state.tage[datum] || {};
  const yazio = Object.fromEntries(WERTE_100G.filter(([f]) => typeof tag[f] === 'number').map(([f]) => [f, tag[f]]));
  return {
    mahlzeiten: Object.fromEntries(MAHLZEITEN.map((m) => [m, eintraegeAm(state, datum, m).map((e) => ({
      name: e.name, ...(e.marke ? { marke: e.marke } : {}), gramm: e.gramm === null ? null : runde(e.gramm, 1), ...(e.einheit === 'g' ? {} : { menge: mengeText({ ...e, gramm: null }, fmt) }),
      kcal: typeof e.werte.kcal === 'number' ? Math.round(e.werte.kcal) : null, eiweiss_g: typeof e.werte.eiweiss_g === 'number' ? runde(e.werte.eiweiss_g, 1) : null,
    }))]).filter(([, l]) => l.length)),
    app_tagessumme: { ...s.werte, ...(s.mindestens.length ? { mindestens: s.mindestens } : {}) },
    ...(quelleAm(state, datum) === 'app' && Object.keys(yazio).length ? { yazio_tageswerte: yazio } : {}),
  };
}

export function exportDaten(state, heuteIso, tageZahl) {
  const ab = tageZahl ? plusTage(heuteIso, -(tageZahl - 1)) : '0000-00-00';
  const e = state.einstellungen;
  return {
    erstellt: heuteIso, zeitraum: { von: tageZahl ? ab : 'alles', bis: heuteIso },
    modus_heute: modusJson(modusAm(e, heuteIso)),
    modus_zeitraeume: modusListe(e).map(modusJson),
    ereignisse: ereignisListe(state).map(ohneId), // ab 1.39, ohne die Modus-Zeiträume
    ...tempoFuerClaude(state, heuteIso), // ab 1.41
    kraft_index: kraftIndexFuerClaude(state, heuteIso), // ab 1.42, alle Wochen
    monatswerte: monatswerteFuerClaude(state, heuteIso), // ab 1.43
    urlaub_referenz_gewicht_kg: referenzGewicht(state, heuteIso),
    baender: bandReihe(e), // ab 1.26: stärkste Hilfe zuerst, der letzte Eintrag ist das Ziel
    ...(() => {
      const u = urlaubHeute(state, heuteIso);
      return u ? { urlaub_fortschritt: { name: u.modus.name || null, tag: u.tag, tage: u.tage, studio: u.studio, studio_ziel: u.ziel, studio_bonus: u.bonus, gewicht_schnitt_kg: u.gewichtSchnitt, gewicht_diff_kg: u.gewichtDiff, bauch_diff_cm: u.bauchDiff } } : {};
    })(),
    minimalversion_heute: minimalAktiv(e, heuteIso),
    minimalversion_zeitraeume: modusListe(e).filter((m) => m.art === 'minimal').map((m) => ({ von: m.von, bis: m.bis || null })),
    ernaehrungsquelle_heute: quelleWahl(e, heuteIso),
    ziele_heute: Object.fromEntries(Object.keys(ZIEL_INFO).map((k) => [k, zielWert(state.ziele, k, heuteIso)])),
    ziel_aenderungen: state.ziele.filter((z) => z.gueltig_ab !== e.start).map(({ schluessel, gueltig_ab, wert }) => ({ schluessel, gueltig_ab, wert })),
    wochenplan: Object.fromEntries(Object.entries(e.plan.wochenplan).map(([wt, p]) => [WT_LANG[wt - 1], p.text || p.typ])),
    ...(() => { // ab 1.43.2, nur Wochentage mit eigenem Kurznamen
      const kurz = Object.entries(e.plan.wochenplan).filter(([, p]) => p.kurz).map(([wt, p]) => [WT_LANG[wt - 1], p.kurz]);
      return kurz.length ? { wochenplan_kurz: Object.fromEntries(kurz) } : {};
    })(),
    einheiten_plan: e.plan.einheiten,
    wochenwertungen: wochenUebersicht(state, heuteIso, tageZahl ? 60 : 500),
    tage: alleTage(state).filter((t) => t.datum >= ab).map((t) => {
      const b = tagBewertung(state, t.datum, heuteIso);
      const w = tagWertung(state, t.datum, heuteIso);
      return { ...t, ...essenFuerClaude(state, t.datum), ...(b.schritteErsetzt ? { schritte_ersetzt_durch_fussball: true } : {}), status: { ernaehrung: b.ernaehrung, training: b.training, schritte: b.schritte }, wertung_pct: w.prozent === null ? null : Math.round(w.prozent) };
    }),
    trainings: state.trainings.filter((t) => t.datum >= ab).sort(nachDatum).map((t) => {
      const tempo = t.typ === 'cardio' ? tempoVon(t) : null; // Tempo steht immer dabei, auch wenn es nur berechnet ist
      const v = volumen(state, t);
      return { ...ohneId(t), ...(v ? { bewegtes_gewicht_kg: v.kg, ...(v.diff === null ? {} : { bewegtes_gewicht_diff_kg: v.diff }) } : {}), ...(tempo === null ? {} : { tempo_min_km: runde(tempo, 2), tempo: tempoText(t) }) };
    }),
    laufen_schmerzfrei_in_folge: schmerzfreiInFolge(state, plusTage(heuteIso, 1)),
    messungen: [...state.messungen].sort(nachDatum).map(ohneId),
    blutwerte: [...state.blutwerte].sort(nachDatum).map(ohneId),
    supplements: e.supplements || [],
    snacks: e.snacks || [],
  };
}

/** Block für die Zwischenablage (Mehr → Export). */
export function exportText(state, heuteIso, tageZahl) {
  const daten = exportDaten(state, heuteIso, tageZahl);
  daten.rezepte = (state.rezepte || []).map(ohneId);
  daten.lebensmittel = (state.lebensmittel || []).map(ohneId);
  return `FITNESS-EXPORT v1 (aus der Fitness-App, ${de(heuteIso)})\n${JSON.stringify(daten)}`;
}

/** Abschnitt „Essen heute“ in lesbarer Form; leer ohne Einträge. */
function essenZeilen(state, datum) {
  const alle = eintraegeAm(state, datum);
  if (!alle.length) return [];
  const s = summe(alle);
  const kurz = (w) => `${typeof w.kcal === 'number' ? fmt(w.kcal) : '–'} kcal, ${typeof w.eiweiss_g === 'number' ? fmt(w.eiweiss_g, 1) : '–'} g Eiweiß`;
  return ['## Essen heute (Einträge in der App)', '',
    ...MAHLZEITEN.flatMap((m) => eintraegeAm(state, datum, m).map((e) => `- ${m}: ${e.name}${e.marke ? ` (${e.marke})` : ''}, ${mengeText(e, fmt)}: ${kurz(e.werte)}`)),
    `- **Summe:** ${WERTE_100G.map(([f, name, einheit, st]) => `${name.replace('davon ', '')} ${s.mindestens.includes(f) ? 'mind. ' : ''}${typeof s.werte[f] === 'number' ? `${fmt(s.werte[f], st)} ${einheit}` : 'unbekannt'}`).join(' · ')}`, ''];
}

export function standDatei(state, heuteIso, zeitText, version) {
  const b = tagBewertung(state, heuteIso, heuteIso);
  const w = wochenWertung(state, montag(heuteIso), heuteIso);
  const t = b.tag;
  const z = (v, einheit = '') => (v === undefined || v === null ? '–' : `${fmt(v, 1)}${einheit}`);
  const mHeute = modusAm(state.einstellungen, heuteIso);
  const u = urlaubHeute(state, heuteIso);
  return [
    '# Fitness-App: aktueller Stand',
    '',
    `Erzeugt am ${de(heuteIso)} um ${zeitText} Uhr von der App (Version ${version}). Diese Datei wird bei jedem Abgleich überschrieben.`,
    'Regeln und das Format zum Hinzufügen von Daten stehen in `LIESMICH-fuer-Claude.md`.',
    '',
    `**Modus heute: ${modusTitel(mHeute)}${mHeute ? ` (${zeitraumText(mHeute)})` : ''}**${u ? ` · Tag ${u.tag} von ${u.tage} · ${studioText(u)} · Ziel: Gewicht und Bauchumfang halten` : mHeute && mHeute.art === 'minimal' ? ' · Ziel: Gewicht und Bauchumfang halten' : ''}`,
    '',
    `## Heute (${de(heuteIso)})`,
    '',
    `- Kalorien: ${z(t.kcal, ' kcal')} (Ziel ${fmt(b.ziele.kcal.ziel)}, grün ${fmt(b.ziele.kcal.min)}–${fmt(b.ziele.kcal.max)}) → ${b.kcal}${t.ernaehrung_quelle ? ` · Quelle: ${t.ernaehrung_quelle === 'app' ? 'App-Einträge' : 'Yazio-Import'}` : ''}`,
    `- Eiweiß: ${z(t.eiweiss_g, ' g')} (grün ab ${fmt(b.ziele.eiweiss.min)}) → ${b.eiweiss}`,
    `- Schritte: ${z(t.schritte)} (Ziel ${fmt(b.ziele.schritte.ziel)}) → ${b.schritte}${b.schritteErsetzt ? ' (Fußball ersetzt Schritte)' : ''}`,
    `- Training: ${u ? `Urlaub, kein Wochenplan (${studioText(u)})` : b.plan ? b.plan.text || b.plan.typ : 'kein Trainingsziel'} → ${b.training}${b.einheiten.length ? ` (${b.einheiten.map((e) => (e.typ === 'kraft' ? e.einheit : `${e.art} ${dauerText(e)}`.trim())).join(', ')})` : ''}`,
    `- Gewicht: ${z(t.gewicht_kg, ' kg')}${u && u.referenz !== null ? ` · Referenz vor dem Urlaub ${z(u.referenz, ' kg')}, Ø im Urlaub ${z(u.gewichtSchnitt, ' kg')}` : ''}`,
    `- Schlaf letzte Nacht: ${z(t.schlaf_h, ' Std.')}${t.ruhepuls ? ` · Ruhepuls ${t.ruhepuls}` : ''}${t.hrv_ms ? ` · HRV ${fmt(t.hrv_ms)} ms` : ''} · Stress: ${t.stress ? `${t.stress}/10` : '–'}`,
    '',
    ...essenZeilen(state, heuteIso),
    `## Laufende Woche (KW ${kw(heuteIso)})`,
    '',
    `- Ernährung ${w.ernaehrung.x} von 7 Tagen · Training ${w.training.x} von ${w.training.von} Plantagen · Schritte ${w.schritte.x} von 7 Tagen`,
    `- Schritte Ø ${z(w.schritteSchnitt === null ? null : Math.round(w.schritteSchnitt))} · Kalorien Ø ${z(w.kcalSchnitt === null ? null : Math.round(w.kcalSchnitt))} (${w.kcalSchnittStatus})`,
    '',
    '## Daten',
    '',
    'Tage und Trainings der letzten 8 Wochen im Detail, alle Wochen als Übersicht (`wochenwertungen`), dazu alle Messungen und Blutwerte.',
    'Statuswerte: gruen = geschafft, gelb = knapp daneben, rot = verfehlt, grau = trifft nicht zu, leer = keine Daten, offen = heute noch nicht erledigt.',
    'Ältere Einzeltage stehen in `sicherung/fitness-sicherung.json`.',
    '',
    '```json',
    JSON.stringify(exportDaten(state, heuteIso, 56)),
    '```',
    '',
  ].join('\n');
}

export function rezepteDatei(state, heuteIso) {
  const zeilen = ['# Fitness-App: Rezepte', '', `Stand ${de(heuteIso)}. Wird bei jedem Abgleich überschrieben. Neue oder geänderte Rezepte bitte als Import-Eintrag vom Typ \`rezept\` ablegen (siehe LIESMICH).`, ''];
  for (const k of KATEGORIEN) {
    const liste = (state.rezepte || []).filter((r) => r.kategorie === k).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    zeilen.push(`## ${k}`, '');
    if (!liste.length) zeilen.push('(keine)', '');
    for (const r of liste) {
      zeilen.push(`### ${r.name}`, '');
      const werte = NAEHRWERTE.filter(([f]) => typeof r[f] === 'number').map(([f, name, einheit, st]) => `${name} ${fmt(r[f], st)} ${einheit}`);
      zeilen.push(`Nährwerte ${r.bezug === '100g' ? 'pro 100 g' : `pro Portion${r.portion ? ` (${r.portion})` : ''}`}: ${werte.join(' · ') || 'keine Angaben'}`);
      const gewichte = [r.portion_g ? `1 Portion = ${fmt(r.portion_g)} g` : null, r.topf_g ? `ganzer Topf = ${fmt(r.topf_g)} g` : null].filter(Boolean);
      if (gewichte.length) zeilen.push('', `Gewicht: ${gewichte.join(' · ')}`);
      if (r.zutaten && r.zutaten.length) zeilen.push('', ...r.zutaten.map((z) => `- ${z.menge ? z.menge + ' ' : ''}${z.name}`));
      if (r.notiz) zeilen.push('', `Notiz: ${r.notiz}`);
      zeilen.push('');
    }
  }
  return zeilen.join('\n');
}

/** lebensmittel.md: eine Tabellenzeile je Lebensmittel, damit auch lange Listen kurz bleiben. */
export function lebensmittelDatei(state, heuteIso) {
  const liste = [...(state.lebensmittel || [])].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const zelle = (t) => String(t || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  return [
    '# Fitness-App: Lebensmittel', '',
    `Stand ${de(heuteIso)}, ${liste.length} Lebensmittel. Alle Nährwerte pro 100 g. „fehlt“ = Wert unbekannt (nicht 0). Wird bei jedem Abgleich überschrieben. Neue oder geänderte Lebensmittel bitte als Import-Eintrag vom Typ \`lebensmittel\` ablegen (siehe LIESMICH).`, '',
    `| Name | Marke | ${WERTE_100G.map(([, name, einheit]) => (einheit === 'kcal' ? 'kcal' : `${name} (g)`)).join(' | ')} | Portionen | Barcode | Quelle | Unvollständig |`,
    `|${'---|'.repeat(WERTE_100G.length + 6)}`,
    ...liste.map((l) => `| ${zelle(l.name)} | ${zelle(l.marke)} | ${WERTE_100G.map(([f, , , st]) => (typeof l[f] === 'number' ? fmt(l[f], st) : 'fehlt')).join(' | ')} | ${zelle((l.portionen || []).map((p) => `${p.name} = ${fmt(p.gramm, 1)} g`).join(', '))} | ${zelle(l.barcode)} | ${zelle(l.quelle)} | ${fehlendeWerte(l).length ? 'ja' : 'nein'} |`),
    '',
  ].join('\n');
}

/** uebungen.md: alle Übungen aus allen Einheiten, ihre Infos und was noch fehlt. */
export function uebungenDatei(state, heuteIso) {
  const zelle = (t) => String(t || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
  const alle = alleUebungen(state);
  const plan = alle.filter((x) => x.einheiten.length);
  const frueher = alle.filter((x) => !x.einheiten.length);
  const genutzt = new Set(alle.map((x) => x.info).filter(Boolean));
  const ungenutzt = (state.uebungsinfos || []).filter((i) => !genutzt.has(i));
  const haken = (da) => (da ? 'ja' : 'fehlt');
  const zeile = (x) => {
    const i = x.info;
    return `| ${zelle(x.name)} | ${zelle(x.einheiten.join(', ')) || '–'} | ${i ? zelle(i.name) : 'keine'} | ${haken(i && i.bilder.length)} | ${haken(i && i.muskeln_haupt.length)} | ${haken(i && i.tipps.length)} | ${haken(i && i.fehler)} |`;
  };
  const tabelle = (liste) => ['| Übung | Einheiten | Info unter dem Namen | Bilder | Muskeln | Tipps | Typischer Fehler |', '|---|---|---|---|---|---|---|', ...liste.map(zeile)];
  const zeilen = ['# Fitness-App: Übungen', '',
    `Stand ${de(heuteIso)}, ${plan.length} Übungen in den Einheiten, davon ${plan.filter((x) => !fehltBei(x.info).length).length} vollständig. Wird bei jedem Abgleich überschrieben. Fehlendes bitte als Import-Eintrag vom Typ \`uebung_info\` ablegen (siehe LIESMICH). Bilder kann nur eine neue App-Version mitbringen.`, '',
    '## Übungen aus allen Einheiten', '', ...(plan.length ? tabelle(plan) : ['(keine)']), ''];
  if (frueher.length) zeilen.push('## Nur in gespeicherten Trainings', '', 'Zurzeit in keiner Einheit des Plans.', '', ...tabelle(frueher), '');
  zeilen.push('## Vorhandene Infos', '');
  const liste = [...(state.uebungsinfos || [])].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  if (!liste.length) zeilen.push('(noch keine)', '');
  for (const i of liste) {
    zeilen.push(`### ${i.name}`, '');
    if (i.aliase.length) zeilen.push(`- Gilt auch für: ${i.aliase.join(', ')}`);
    if (i.muskeln_haupt.length) zeilen.push(`- Hauptmuskeln: ${i.muskeln_haupt.join(', ')}`);
    if (i.muskeln_hilf.length) zeilen.push(`- Hilfsmuskeln: ${i.muskeln_hilf.join(', ')}`);
    if (i.tipps.length) zeilen.push('- Tipps:', ...i.tipps.map((t) => `  - ${t}`));
    if (i.fehler) zeilen.push(`- Typischer Fehler: ${i.fehler}`);
    if (i.bilder.length) zeilen.push(`- Bilder: ${i.bilder.join(', ')}${i.quelle_bild ? ` (Quelle: ${i.quelle_bild})` : ''}`);
    const fehlt = fehltBei(i);
    if (fehlt.length) zeilen.push(`- Fehlt noch: ${fehlt.join(', ')}`);
    if (ungenutzt.includes(i)) zeilen.push('- Achtung: passt zu keiner Übung. Schreibweise des Namens prüfen oder den Namen der Übung als Alias eintragen.');
    zeilen.push('');
  }
  return zeilen.join('\n');
}

/** geraet (freiwillig): { geraet: Kennung, geraet_name } des hochladenden Geräts, siehe core/schutz.js. */
export function sicherungText(state, erstelltIso, geraet = {}) {
  const daten = {};
  for (const s of SAMMLUNGEN) daten[s] = state[s];
  return JSON.stringify({ format: 'fitness-sicherung', version: 1, erstellt: erstelltIso, ...geraet, daten }, null, 1);
}

/** Anleitung für Claude. Ändert sich der Text, LIESMICH_VERSION erhöhen (dann lädt die App ihn neu hoch). */
export function liesmichDatei() {
  const ziele = Object.entries(ZIEL_INFO).map(([k, i]) => `- \`${k}\` – ${i.gruppe}: ${i.name} (${i.einheit})`).join('\n');
  return `# Anleitung für Claude: Fitness-App

Dieser Ordner ist die Schnittstelle zwischen dir (Claude) und der Fitness-App des Nutzers.
Die App läuft auf seinem iPhone und gleicht diesen Ordner ab, sobald sie geöffnet wird.

## Dateien

| Datei | Inhalt | Wer schreibt |
|---|---|---|
| \`stand.md\` | Aktueller Stand: heute, laufende Woche, Daten der letzten 8 Wochen als JSON | App (überschreibt) |
| \`rezepte.md\` | Alle Rezepte mit Mengen und Nährwerten | App (überschreibt) |
| \`lebensmittel.md\` | Alle Lebensmittel mit Nährwerten pro 100 g und Portionen (ab 1.34) | App (überschreibt) |
| \`uebungen.md\` | Alle Übungen aus allen Einheiten mit Ausführung und Muskeln und was davon fehlt (ab 1.49) | App (überschreibt) |
| \`sicherung/fitness-sicherung.json\` | Vollständige Sicherung aller Daten | App (überschreibt) |
| \`sicherung/fitness-sicherung-JJJJ-MM-TT.json\`, \`…-ersetzt.json\` | Ältere Sicherungen (ab 1.61): Stand am Ende des Tages bzw. ein ersetzter Stand. Zum Lesen des aktuellen Stands ungeeignet; nie verändern, verschieben oder löschen. | App (behält je 14) |
| \`eingang/\` | Neue Einträge von dir | **Du** (neue Datei anlegen) |
| \`erledigt/\` | Von der App verarbeitete Einträge | App (verschiebt) |
| \`fotos/\` | Private Fortschrittsfotos (JPG). **Nur öffnen, wenn der Nutzer ausdrücklich darum bittet; nie verändern, verschieben oder löschen.** | App |

## Daten lesen

Schickt dir der Nutzer im Chat einen Text, der mit \`TAGESSTAND\` oder \`WOCHEN-CHECK-IN\` beginnt (ab 1.47, Knopf „An Claude schicken“), ist das eine Momentaufnahme aus der App zum Lesen, kein Import. Beim Tagesstand läuft der Tag noch: Unerreichte Ziele sind offen, nicht verfehlt. Die Zeile „Verbleibend“ (ab 1.55) nennt, was heute noch bis zum Kalorien- und Eiweißziel fehlt. Er kann neuer sein als \`stand.md\`. Für alles darüber hinaus:

Lies \`stand.md\`. Die Zeile „Erzeugt am …“ zeigt, wie aktuell der Stand ist. Ist er älter als erwartet, bitte den Nutzer, die App kurz zu öffnen.

Tempo und Prognose (ab 1.41, im JSON): \`tempo_gewicht_kg_woche\` und \`tempo_bauch_cm_woche\` (Ausgleichsgerade der letzten 4 Wochen, negativ = Abnahme), \`prognose_bauch_von\`/\`prognose_bauch_bis\` und \`prognose_gewicht_von\`/\`prognose_gewicht_bis\` (Tag, an dem \`bauch_ziel\` bzw. \`gewicht_ziel\` erreicht wäre; Spanne aus dem Tempo der letzten 4 und 8 Wochen). \`null\` heißt: zu wenige Werte, falsche Richtung, Ziel schon erreicht oder mehr als zwei Jahre entfernt; dann keine eigene Prognose erfinden. Urlaub, Feiertage und Krankheit samt 7 Tagen danach sind nicht eingerechnet. Die Schlüssel \`tempo_gruen_min\` und \`tempo_gruen_max\` sind Abnahmen pro Woche als positive Zahl (0,3 = 0,3 kg weniger pro Woche).

Kraft-Index (ab 1.42, im JSON unter \`kraft_index\`): je Woche (\`woche_ab\` = Montag) \`index\` und je Übungsfamilie der Wert in Prozent der Basis (100 = Durchschnitt der ersten 2 Wochen). Es zählt der beste Satz der Woche: mit Gewicht das geschätzte Maximum nach Epley, sonst Wiederholungen oder Sekunden, jeweils mal Varianten- bzw. Bandfaktor. Neue Geräte starten auf dem Stand der Familie. Wochen mit \`wenig_daten: true\` (unter 2 Krafteinheiten oder unter 3 Familien) und \`laeuft: true\` nicht als Trend werten. Bei Klimmzügen und Dips bitte immer \`band\` je Satz angeben, sonst zählen die Sätze nicht.

Monatswerte (ab 1.43, im JSON unter \`monatswerte\`): je Kalendermonat Durchschnitte, letzte Bauchmessung, \`training_erledigt\` von \`training_geplant\` Plantagen (nur grüne), \`kraft_index\` und \`phasen_tage\` (Tage je Art). \`laeuft: true\` = Monat noch nicht zu Ende, nicht voll vergleichbar.
Für Rezepte lies \`rezepte.md\`, für Lebensmittel \`lebensmittel.md\`, für Übungen \`uebungen.md\`. Die Sicherung brauchst du nur für Fragen zu Tagen, die länger als 8 Wochen zurückliegen.

## Daten hinzufügen oder ändern

Ändere **nie** \`stand.md\`, \`rezepte.md\`, \`lebensmittel.md\`, \`uebungen.md\` oder die Sicherung – die App überschreibt sie.
Lege stattdessen **eine neue Textdatei** im Ordner \`eingang/\` an, z. B. \`eingang/import-2026-11-15-1930.md\`.
Der Dateiinhalt ist genau ein Block in diesem Format (kein weiterer Text davor oder danach):

\`\`\`
FITNESS-IMPORT v1
{
  "eintraege": [
    { "typ": "tag", "datum": "2026-11-14", "kcal": 2078, "eiweiss_g": 172, "kh_g": 206, "fett_g": 54, "ballaststoffe_g": 28.5, "ges_fett_g": 22.1, "salz_g": 6.2, "schritte": 6900, "gewicht_kg": 93.4, "schlaf_h": 7.5, "schlaf_qualitaet": 4, "stress": 5, "kreatin": true, "fussball": null, "notiz": "..." },
    { "typ": "training", "datum": "2026-11-14", "einheit": "Kraft C", "dauer_min": 35, "verkuerzt": false, "uebungen": [ { "name": "Liegestütze", "saetze": [ { "wdh": 10, "kg": 0 }, { "wdh": 10, "kg": 0 } ], "notiz": "..." } ] },
    { "typ": "cardio", "datum": "2026-11-14", "art": "Laufband", "dauer_min": 26, "km": 2.85, "quelle": "Laufband" },
    { "typ": "cardio", "datum": "2026-11-13", "art": "Laufen", "km": 3.9, "zeit_sek": 1710, "quelle": "Uhr", "puls_schnitt": 138, "puls_max": 161, "kcal_aktiv": 240, "schmerz": "nein" },
    { "typ": "cardio", "datum": "2026-11-15", "art": "Hallenfußball", "dauer_min": 60, "km": 5.5, "km_geschaetzt": true, "quelle": "Uhr", "puls_schnitt": 148, "puls_max": 182, "kcal_aktiv": 620 },
    { "typ": "messung", "datum": "2026-11-15", "bauch_cm": 101, "quelle": "Maßband" },
    { "typ": "ziel", "gueltig_ab": "2026-12-07", "schluessel": "kcal_mo_sa_min", "wert": 2350 },
    { "typ": "blutwert", "datum": "2026-11-12", "name": "Ferritin", "wert": 250, "einheit": "ng/ml", "norm_min": 30, "norm_max": 400 },
    { "typ": "rezept", "name": "Linsensuppe", "kategorie": "Mittagessen", "bezug": "100g", "kcal": 85, "eiweiss_g": 5.2, "zutaten": [ { "name": "Rote Linsen", "menge": "300 g" } ] },
    { "typ": "lebensmittel", "name": "Banane", "marke": "", "kcal": 89, "fett_g": 0.3, "ges_fett_g": 0.1, "kh_g": 20, "zucker_g": 17, "ballaststoffe_g": 2, "eiweiss_g": 1.1, "salz_g": 0, "portionen": [ { "name": "1 Stück", "gramm": 120 } ] },
    { "typ": "mahlzeit", "datum": "2026-12-21", "mahlzeit": "Abendessen", "eintraege": [ { "name": "Linsensuppe", "gramm": 400 }, { "name": "Banane", "menge": 1, "einheit": "Stück" } ] },
    { "typ": "einheit", "name": "Kraft A", "uebungen": [ { "name": "Liegestütze", "saetze": 3, "wdh": "8-12", "kg": 0, "pause_sek": 60, "notiz": "2 Wdh. Reserve", "schwer": { "name": "Liegestütze Füße erhöht", "wdh": "6-10", "notiz": "Füße auf einem Stuhl" } }, { "name": "Seitstütz", "saetze": 2, "sek": 40, "pause_sek": 30 } ] },
    { "typ": "plantag", "wochentag": "Sa", "art": "bonus", "einheit": "Kraft C", "text": "Kraft C oder Studio (Bonus)", "wahl": [ { "text": "Alleine", "einheit": "Kraft C" }, { "text": "Im Studio", "einheit": "Studio" } ], "gueltig_ab": "2026-11-21" },
    { "typ": "modus", "art": "urlaub", "von": "2026-12-31", "bis": "2027-01-09", "name": "Reise" },
    { "typ": "ereignis", "von": "2026-12-24", "bis": "2026-12-27", "art": "feiertage", "name": "Weihnachten" },
    { "typ": "uebung_info", "name": "Liegestütze", "aliase": [ "Liegestütze mit Pause" ], "muskeln_haupt": [ "Brust", "Trizeps" ], "muskeln_hilf": [ "vordere Schulter", "gerade Bauchmuskeln" ], "tipps": [ "Körper bildet eine gerade Linie.", "Ellbogen schräg nach hinten führen." ], "fehler": "Die Hüfte hängt durch." }
  ]
}
\`\`\`

Der Nutzer sieht beim nächsten Öffnen der App eine Vorschau (alter Wert → neuer Wert) und bestätigt mit „Übernehmen“. Erst dann sind die Daten gespeichert und erscheinen nach dem nächsten Abgleich in \`stand.md\`. Sag ihm das, nachdem du eine Datei abgelegt hast.

### Regeln

- Pflicht sind nur \`typ\` und \`datum\` (JJJJ-MM-TT). Ausnahmen: \`ziel\` braucht \`gueltig_ab\`, \`schluessel\`, \`wert\`; \`rezept\`, \`lebensmittel\` und \`einheit\` brauchen \`name\` und haben kein Datum; \`plantag\` braucht \`wochentag\` und hat kein Datum; \`modus\` braucht \`art\` und \`von\` statt \`datum\`; \`ereignis\` braucht \`von\`, \`bis\`, \`art\` und \`name\` statt \`datum\`; \`uebung_info\` braucht \`name\` und hat kein Datum; \`training\` braucht \`einheit\`, \`cardio\` braucht \`art\`, \`blutwert\` braucht \`name\`.
- Nur Felder angeben, die du wirklich kennst. Fehlende Felder und \`null\` lassen vorhandene Werte unverändert. Nichts schätzen oder erfinden.
- Der Nutzer korrigiert Tageswerte auch von Hand. Dateien, deren Name mit \`import-auto-\` beginnt (nur für den Kurzbefehl, nicht für dich), überschreiben solche Werte ab 1.38.2 nicht. Deine Dateien überschreiben sie nach der Vorschau: Schicke deshalb nur Felder, die wirklich geändert werden sollen.
- Zahlen mit Punkt (93.4). Ein einziger ungültiger Eintrag führt dazu, dass die App die ganze Datei ablehnt.
- Unbekannte Felder werden ignoriert. Unbekannte Typen sind ein Fehler.

### Felder je Typ

- **tag**: kcal, eiweiss_g, kh_g, fett_g, ballaststoffe_g, ges_fett_g, zucker_g, salz_g (Salz in g, nicht Natrium; Salz = Natrium × 2,5), schritte (ganze Zahl), gewicht_kg, bauch_cm, schlaf_h (Gesamtschlaf der Nacht, die am Morgen dieses Tages endet), schlaf_qualitaet (1–5, alt), stress (1–10), ab 1.17 optional: schlaf_tief_min, schlaf_rem_min, schlaf_leicht_min, schlaf_wach_min (Minuten je Schlafphase), einschlafen, aufwachen ("HH:MM"), ruhepuls (Schläge/Min.), hrv_ms, kreatin (true/false), fussball (true/false: hat am Fußballtag Fußball stattgefunden), ungenau (true/false), notiz
- **training** (Krafteinheit): einheit (z. B. „Kraft A“, „Kraft B“, „Kraft C“), dauer_min, verkuerzt (true/false), uebungen [ { name, saetze [ { wdh, kg, sek } ], notiz } ], notiz. Optional (ab 1.16, Check vor dem Training, je 1–5, 5 = gut): check_muskelkater, check_schlaf, check_energie, check_regionen (Liste aus „Oberkörper“, „Beine“, „Rumpf“), check_vorschlag (normal, leicht, reduziert, ersatz), check_angenommen (true/false), ersetzt (true = Kraft durch Spaziergang/Laufband ersetzt, zählt wie verkürzt). **Werte der Uhr (ab 1.56, optional):** puls_schnitt, puls_max (Schläge/Min., ganze Zahlen), kcal_aktiv (aktive Kalorien; fließen NICHT in die Ernährung ein). Beim Ersetzen einer Einheit bleiben vorhandene Werte der Uhr erhalten, wenn der Import sie nicht nennt. **Bewegtes Gewicht (ab 1.57):** In stand.md stehen je Krafteinheit bewegtes_gewicht_kg (Summe kg × Wiederholungen, ohne Körpergewichts- und Halteübungen; „je Seite“/„je Bein“ zählt doppelt, ebenso kg „je Hand“ laut Plan) und bewegtes_gewicht_diff_kg (Unterschied zur letzten Einheit gleichen Namens). Die App berechnet beides selbst: nicht importieren. Es ist eine reine Kennzahl ohne Ziel und Bewertung; bei verkürzten Einheiten oder gewechselten Übungen sagt der Unterschied wenig. **Zeiten (ab 1.19, nur bei live in der App aufgezeichneten Einheiten; fehlen bei alten oder nachgetragenen und bei Sätzen, die der Nutzer später ergänzt hat; seit 1.46 kann er gespeicherte Einheiten in der App korrigieren, es gilt immer der Stand in stand.md):** am Training start und ende (Ortszeit Berlin, "2026-11-21T17:05:12"); je Übung pause_geplant_sek (Pause laut Plan); je Satz start (Beginn), dauer_sek (Satzdauer) und pause_sek (gemessene Pause bis zum nächsten Satz, egal welcher Übung – bei Supersätzen also bis zur Partnerübung; beim allerletzten Satz null). Die App kennt nur den Haken: Satzende = ✓, Satzbeginn = Ende der Pause (Timer abgelaufen, „Pause aus“ oder Anhalten) bzw. Trainingsstart; kommt der ✓ vor Ablauf der Pause, gilt Pause 0. Angehaltene Zeit zählt nicht mit. Beispiel: { "wdh": 12, "kg": 16, "start": "2026-11-21T17:05:12", "dauer_sek": 38, "pause_sek": 72 }. **Band (ab 1.26):** je Satz optional band (Text, z. B. "schwarz"; "ohne" = ohne Band), etwa { "wdh": 8, "kg": 0, "band": "schwarz" }. Die Reihenfolge der Bänder (stärkste Hilfe zuerst, Ziel "ohne") steht in stand.md unter baender (Start: grün, blau, schwarz, rot, ohne). Steigerung bei Bandübungen: alle Sätze an der oberen Wiederholungszahl → nächstes, schwächeres Band. Gleiches Datum und gleiche Einheit **ersetzt** die vorhandene Einheit (der Nutzer wird gefragt).
- **cardio**: art („Laufen“ = draußen ab 1.56, „Laufband“, „Hallenfußball“, „Spaziergang“ werden ausgewertet; „Laufen“ und „Laufband“ erfüllen beide einen Lauftag im Wochenplan), dauer_min, km, notiz. Ab 1.25 optional: km_geschaetzt (true = Strecke nur geschätzt, z. B. aus Schritten; die App zeigt „ca.“ und zählt sie nicht zu Bestwerten und km-Summen), quelle ("Laufband", "Uhr", "Schritte" oder "manuell"), puls_schnitt und puls_max (Schläge/Min., ganze Zahlen), kcal_aktiv (aktive Kalorien laut Uhr; fließen NICHT in die Ernährung ein). Beim Fußball ist km freiwillig. Schätze keine Strecke selbst; liefere km_geschaetzt nur, wenn die Quelle selbst schätzt. **Nur bei Laufen und Laufband (ab 1.56, optional):** zeit_sek (Zeit in Sekunden, 28:30 = 1710; dauer_min berechnet die App dann selbst), tempo_min_km (Minuten je km, "7:12" oder 7.2; nur angeben, wenn die Strecke fehlt, sonst rechnet die App es aus Strecke und Zeit), schmerz ("nein", "leicht" oder "ja" = Abbruch; Schmerzen in Knie, Schienbein oder Achillessehne – nur eintragen, was der Nutzer gesagt hat). In stand.md steht bei jeder Laufeinheit das Tempo (tempo_min_km als Dezimalzahl und tempo als Text) und oben laufen_schmerzfrei_in_folge. Ab 2 zeigt die App am nächsten Lauftag „Steigerung möglich – mit Claude abstimmen“ und ändert den Plan nicht selbst. Besprich die Steigerung mit dem Nutzer und liefere sie als plantag **mit gueltig_ab**; danach beginnt die Zählung neu.
- **messung**: bauch_cm, koerperfett_pct, gewicht_kg, muskelmasse_kg, fettmasse_kg, fettfrei_kg, viszeral, grundumsatz_kcal, liegestuetze_max, kniebeugen_max, quelle („Maßband“, „Tanita“, „Krafttest“), ungueltig, grund
- **blutwert**: name, wert, wert_text, einheit, norm_min, norm_max
- **rezept**: name, kategorie (${KATEGORIEN.join(' / ')}), bezug („portion“ oder „100g“), portion, zutaten [ { name, menge } ], kcal, eiweiss_g, kh_g, fett_g, ges_fett_g, zucker_g, ballaststoffe_g, salz_g, notiz. Ab 1.34 optional: topf_g (Gewicht des fertigen Topfs in g, damit „1/6 Topf“ berechnet werden kann) und portion_g (Gewicht einer Portion in g). Gleicher Name ergänzt das vorhandene Rezept.
- **lebensmittel** (ab 1.34, kein Datum): name (Pflicht), marke, barcode (Text aus 8–14 Ziffern), dazu die 8 Nährwerte **pro 100 g**: kcal, fett_g, ges_fett_g, kh_g, zucker_g, ballaststoffe_g, eiweiss_g, salz_g; portionen [ { name (z. B. „1 Stück“, „1 Dose“, „1 Scheibe“), gramm } ]. Gleicher Name **und** gleiche Marke ergänzen den vorhandenen Eintrag (Portionen mit gleichem Namen werden aktualisiert, andere bleiben); sonst entsteht ein neuer. Fehlt einer der 8 Werte, gilt das Lebensmittel als unvollständig. Übliche Durchschnittswerte für Grundlebensmittel (z. B. Banane, Reis roh) sind erlaubt; bei Markenprodukten nur Werte von der Packung. Sieh vorher in lebensmittel.md nach, was es schon gibt.
- **mahlzeit** (ab 1.38): datum, mahlzeit (Pflicht: ${MAHLZEITEN.join(' / ')}) und eintraege [ { name, marke, gramm } ]. Statt gramm geht menge mit einheit: { "name": "Chili", "menge": "1/6", "einheit": "Topf" } (Einheiten: Portionen des Lebensmittels, „Topf“ und „Portion“ bei Rezepten mit Gewicht). Der Name muss zu einem Eintrag in \`lebensmittel.md\` oder \`rezepte.md\` passen (Groß-/Kleinschreibung egal; bei gleichem Namen mit mehreren Marken marke angeben; Lebensmittel gehen vor Rezepten). **Unbekannter Name = die ganze Datei wird abgelehnt.** Ausweg: das Lebensmittel im selben Block als Typ lebensmittel mitliefern oder die 8 Nährwerte **pro 100 g** direkt am Eintrag angeben (kcal, fett_g …), dann legt die App es neu an. Einträge kommen zu den vorhandenen dazu; genau gleiche (gleiches Lebensmittel, gleiche Menge, gleiche Mahlzeit) werden nicht doppelt eingetragen. Löschen und Ändern geht nur in der App.
- **einheit** (Trainingsplan, kein Datum): name (z. B. „Kraft A“) und uebungen [ { name, saetze, wdh (Zahl oder Text wie „8-12“), kg (Startgewicht), sek (bei Halteübungen statt wdh), pause_sek (vorgeschriebene Pause nach jedem Satz), notiz, band (ab 1.26: Bandstärke zum Start, z. B. "schwarz"), schwer } ]. \`schwer\` ist optional die anspruchsvollere Version derselben Übung: { name (Pflicht), wdh, kg, sek, saetze, pause_sek, notiz }; was dort fehlt, übernimmt die App von der einfachen Version. Der Nutzer wählt vor dem Training per Knopf zwischen einfacher und anspruchsvoller Version. **Ersetzt die komplette Übungsliste** dieser Einheit; die Reihenfolge zählt (in der Minimalversion werden nur die ersten Übungen gemacht). Den aktuellen Plan findest du in \`stand.md\` unter \`einheiten_plan\`. Nur auf ausdrücklichen Wunsch des Nutzers ändern.
- **plantag** (Wochenplan, kein Datum): wochentag (Pflicht: 1–7 oder Mo…So), art (kraft = Pflicht, bonus, laufband, fussball, frei), einheit (bei kraft/bonus), minuten (bei laufband), text (Anzeigetext, darf ausführlich sein: „Heute“ zeigt nur den Kurznamen, Antippen den ganzen Text), kurz (ab 1.43.2, optional: Kurzname für „Heute“, am besten bis 25 Zeichen, z. B. „Lauf-Geh-Einheit“; ohne kurz nimmt die App den Teil von text vor dem ersten Doppelpunkt, sonst den Namen der Einheit oder die ersten Wörter; leerer Text entfernt ihn; beim Ändern von text auch kurz prüfen, gesetzte stehen in stand.md unter wochenplan_kurz), wahl [ { text, einheit } ] (2–4 Möglichkeiten: die App fragt beim Start, welche Einheit es wird; leere Liste entfernt die Auswahl), gueltig_ab (ab diesem Datum; frühere Tage werden weiter nach dem alten Plan bewertet). Nur gelieferte Felder ändern sich. Einheiten, auf die verwiesen wird, müssen im Plan vorhanden sein oder im selben Block als \`einheit\` davor stehen. Nur auf ausdrücklichen Wunsch des Nutzers ändern.
- **modus** (ab 1.22, kein Datum): art (Pflicht: urlaub, minimal oder normal), von (Pflicht, JJJJ-MM-TT, inklusive), bis (inklusive; bei urlaub Pflicht, bei minimal leer = bis auf Weiteres), name (optional, z. B. Reiseziel). Setzt den Modus für diesen Zeitraum. Liegt dort schon ein anderer Modus, wird er an dieser Stelle unterbrochen bzw. gekürzt (die Vorschau zeigt das). art "normal" beendet oder entfernt einen Modus im angegebenen Zeitraum (z. B. Urlaub früher beendet: { "typ": "modus", "art": "normal", "von": "2027-01-06", "bis": "2027-01-09" }). Zwei Modi im selben Block dürfen sich nicht überschneiden. Nur auf Wunsch des Nutzers.
- **ereignis** (ab 1.39, kein Datum): von, bis (beide JJJJ-MM-TT, inklusive), art (urlaub, minimal, feiertage, krank, verletzung, sonstiges) und name sind Pflicht; farbe ist optional (${Object.keys(EREIGNIS_FARBEN).join(', ')}). Markiert den Zeitraum als blasse Fläche in allen Verlaufs-Graphen und ändert **keine** Ziele und keine Bewertung. Für Urlaub und Minimalversion mit eigenen Zielen den Typ modus nehmen; er erscheint von selbst in den Graphen, trage ihn nicht zusätzlich als Ereignis ein. Gleiche Art, gleicher Beginn und gleicher Name: Ende und Farbe werden geändert. Die Liste steht in stand.md unter ereignisse. Nur auf Wunsch des Nutzers.
- **uebung_info** (ab 1.49, kein Datum): Ausführung und Muskeln einer Übung, gilt in jeder Einheit. name (Pflicht, am besten genau wie in \`uebungen.md\`), aliase [ Texte ] (andere Namen, für die dieselbe Info gilt, z. B. „… mit Pause“; ähnliche Namen werden nie geraten), muskeln_haupt und muskeln_hilf [ Texte nur aus dieser Liste: ${MUSKELN.join(', ')} ] (unbekannte Namen sind ein Fehler, jeden Muskel nur einmal nennen), tipps [ 2–${MAX_TIPPS} kurze Sätze auf Deutsch ], fehler (ein typischer Fehler als Satz), bilder und quelle_bild (**nicht ausfüllen**: die App trägt ihre mitgelieferten Bilder selbst ein, ab 1.51 meist eigene Illustrationen mit Start und Ende in einem Bild; Internet-Adressen werden abgelehnt. Nur wenn ein Bild falsch ist: "bilder": [] entfernt es dauerhaft). Gleicher Name: Die genannten Felder ersetzen die alten, Listen immer als Ganzes, alles andere bleibt. Eine leere Liste oder ein leerer Text löscht das Feld. Was fehlt, steht in \`uebungen.md\`.
- **ziel**: gilt ab \`gueltig_ab\`; frühere Tage behalten den alten Wert. Erlaubte Schlüssel:

${ziele}

## Bewertung in der App (zum Verständnis)

Drei Bereiche werden getrennt bewertet: Ernährung (Kalorien-Korridor und Eiweiß), Training (nur an Plantagen), Schritte. Es gibt bewusst keinen Gesamtwert. Hauptkennzahl ist der Bauchumfang, beim Gewicht zählt der 7-Tage-Schnitt. Tageswerte der Ernährung kommen aus dem Import (Yazio) oder, ab 1.35, aus den Einträgen in der App. In stand.md steht je Tag die Quelle der 8 Nährwerte: "ernaehrung_quelle": "import" oder "app" (aus App-Einträgen berechnet). Welche zählt, stellt der Nutzer in der App ein ("ernaehrungsquelle_heute": auto, import oder app); "mindestens" nennt Felder, bei denen einem Eintrag der Wert fehlt (die Summe ist dann eine Untergrenze). Ein Import vom Typ tag wird für App-Tage weiter gespeichert, aber nicht mit den App-Werten vermischt. **Mahlzeiten (ab 1.38):** Tage mit Einträgen haben in stand.md zusätzlich "mahlzeiten" (je Mahlzeit name, gramm, bei Portionen auch menge, kcal, eiweiss_g), "app_tagessumme" (Summe der 8 Werte aus den Einträgen) und, wenn die App zählt und Yazio-Werte vorliegen, "yazio_tageswerte" zum Vergleich. Screenshots brauchst du für diese Tage nicht. In der Testphase nutzt der Nutzer Yazio und App parallel: Yazio-Tageswerte bitte weiter als Typ tag importieren, auch für Tage mit App-Einträgen.

**Salz aus dem Kurzbefehl:** meist deutlich zu niedrig, weil Yazio es für viele Lebensmittel nicht an Apple Health weitergibt. Keine Schlüsse daraus ziehen; verlässlich ist Salz nur an Tagen mit Einträgen in der App.

**Nährwerte (ab 1.24):** Die App zeigt alle 8 Werte (kcal, Fett, gesättigte Fette, Kohlenhydrate, Zucker, Ballaststoffe, Eiweiß, Salz) und liefert im Check-in den Wochenschnitt aller 8. Den Bereich Ernährung bestimmen weiterhin nur Kalorien und Eiweiß (Untergrenze). Eigene Farben ohne Einfluss: Fett grün zwischen fett_min und fett_max, Salz grün bis salz_max, gelb bis salz_gelb_max, Eiweiß über eiweiss_max gelb („über Obergrenze“). Eine Quark-Tagesgrenze gibt es nicht mehr.

**Modus (ab 1.22):** Jeder Tag hat einen Modus: normal, minimal (Minimalversion) oder urlaub. Den Modus heute und alle Zeiträume findest du in stand.md (Kopfzeile „Modus heute“, JSON modus_heute und modus_zeitraeume). Im **Urlaubsmodus** gelten die Zielschlüssel urlaub_… (Kalorien-Korridor an allen Tagen gleich, auch sonntags; Eiweiß grün ab urlaub_eiweiss_min, das Ring-Ziel bleibt eiweiss_ziel; Schritte urlaub_schritte_ziel). Der Wochenplan gilt im Urlaub nicht: Es gibt keine roten Trainingstage, jeder Tag mit erledigter Krafteinheit ist grün, alle anderen grau. Gezählt werden Studio-Einheiten im ganzen Urlaub gegen urlaub_trainings_ziel (Bonus urlaub_trainings_bonus); im Urlaub nutzt der Nutzer die Plan-Einheiten „Gym A“, „Gym B“ (wechseln sich ab) und „Band-Zirkel“ (Ersatz). Erfolg im Urlaub = Gewicht und Bauchumfang halten: Referenz ist der Gewichtsschnitt der 7 Tage vor Urlaubsbeginn (urlaub_referenz_gewicht_kg), grün innerhalb ±urlaub_halten_kg bzw. ±urlaub_halten_cm. Während des Urlaubs steht in stand.md urlaub_fortschritt (Tag x von y, Studio-Zähler). **Wichtig für den Wochen-Check-in:** Für Wochen mit Urlaubstagen und für die Woche direkt nach dem Urlaub gelten KEINE Entscheidungsregeln (z. B. keine Kalorien-Anpassung wie „−150 kcal“), denn mehr Gewicht nach der Reise ist meist Wasser; bewertet wird der Schnitt nach 7 Tagen. Der Check-in enthält dann "entscheidungsregeln_anwenden": false mit Grund, die Wochen in stand.md tragen urlaub_tage bzw. nach_urlaub.

**Fußball ersetzt Schritte (ab 1.20):** Beim Fußball ist kein Handy dabei. Gibt es an einem Tag Cardio-Einträge mit Fußball in der Art (z. B. art "Hallenfußball") mit zusammen mindestens fussball_ersetzt_schritte_min Minuten (Zielschlüssel, Startwert 45, per typ "ziel" änderbar), gilt der Bereich Schritte an diesem Tag als grün (Tageswertung Schritte 100 %), egal wie viele Schritte gemessen wurden. Der Tag zählt bei „Schritte x von 7 Tagen“ als erfüllt; der Schrittdurchschnitt rechnet weiter nur mit echten Schritten. In stand.md trägt so ein Tag zusätzlich "schritte_ersetzt_durch_fussball": true. Gilt rückwirkend für alle Tage.
`;
}
