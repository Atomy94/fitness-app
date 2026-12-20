import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagBewertung } from '../js/core/bewertung.js';
import { tagWertung } from '../js/core/wertung.js';
import { tagesZiele, minimalAktiv, urlaubAktiv, planTag } from '../js/core/ziele.js';
import { modusAm, modusEintragen, modusBeenden } from '../js/core/modus.js';
import { urlaubStand, urlaubHeute, studioText, urlaubVorschlag, gesternStudio, rueckkehr, wocheImUrlaub, urlaubReferenz } from '../js/core/urlaub.js';
import { steigerungHinweis } from '../js/core/kraft.js';
import { wochenWerte, checkinZeilen, checkinJson, checkinText } from '../js/core/checkin.js';
import { exportDaten, standDatei } from '../js/core/claude-dateien.js';
import { leseImport, verarbeite } from '../js/core/import.js';
import { ergaenze } from '../js/core/state.js';
import { stand, kraft, START, SPAETER } from './hilfe.mjs';

// Erfundener Urlaub: Mo 16.11. bis Mi 25.11.2026 (10 Tage). Plan: Mo/Do Kraft, Di/Fr Laufband, Sa Bonus, So Fußball.
const VON = '2026-11-16', BIS = '2026-11-25';
function mitUrlaub() {
  const st = stand();
  st.einstellungen.modi = [{ art: 'urlaub', von: VON, bis: BIS, name: 'Testreise' }];
  return st;
}
const tag = (st, datum, werte) => { st.tage[datum] = { datum, ...werte }; };
const bl = (zeilen) => `FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: zeilen })}`;

test('Urlaub: kein Wochenplan, keine roten Trainingstage; Krafteinheit = grün, sonst grau', () => {
  const st = mitUrlaub();
  assert.equal(planTag(st.einstellungen, VON), null);
  assert.equal(tagBewertung(st, VON, SPAETER).training, 'grau'); // Montag ohne Training: sonst rot
  assert.equal(tagBewertung(st, '2026-11-17', SPAETER).training, 'grau'); // Laufband-Tag
  st.trainings.push(kraft('2026-11-18', 'Gym A'));
  const b = tagBewertung(st, '2026-11-18', SPAETER);
  assert.equal(b.training, 'gruen');
  assert.equal(b.urlaub, true);
  // durch Bewegung ersetzt zählt nicht als Studio
  st.trainings.push(kraft('2026-11-19', 'Gym B', { ersetzt: true, verkuerzt: true }));
  assert.equal(tagBewertung(st, '2026-11-19', SPAETER).training, 'grau');
  // Grau wird in der Tageswertung nicht gewertet
  tag(st, VON, { kcal: 2400, eiweiss_g: 140, schritte: 7000 });
  assert.equal(tagWertung(st, VON, SPAETER).bereiche.training.prozent, null);
});

test('Urlaub: Ziele aus den Urlaubsschlüsseln, auch sonntags', () => {
  const st = mitUrlaub();
  const so = '2026-11-22';
  const z = tagesZiele(st, so, true);
  assert.equal(z.urlaub, true);
  assert.deepEqual([z.kcal.art, z.kcal.min, z.kcal.max, z.kcal.gelbMin, z.kcal.gelbMax], ['urlaub', 2200, 2600, 2000, 2900]);
  assert.equal(z.eiweiss.min, 130);
  assert.equal(z.eiweiss.gelbMin, 110);
  assert.equal(z.eiweiss.ziel, tagesZiele(st, '2026-11-26').eiweiss.ziel); // Ring-Ziel bleibt
  assert.equal(z.schritte.ziel, 7000);
  tag(st, so, { kcal: 2300, eiweiss_g: 135, schritte: 6500 });
  const b = tagBewertung(st, so, SPAETER);
  assert.equal(b.kcal, 'gruen');
  assert.equal(b.eiweiss, 'gruen');
  assert.equal(b.schritte, 'gelb'); // 90 % von 7.000 = 6.300
  tag(st, so, { kcal: 2950, eiweiss_g: 105, schritte: 7000 });
  const r = tagBewertung(st, so, SPAETER);
  assert.equal(r.kcal, 'rot');
  assert.equal(r.eiweiss, 'rot');
  // Zielwert geändert ab einem Datum: frühere Urlaubstage behalten den alten Wert
  st.ziele.push({ id: 'neu', schluessel: 'urlaub_kcal_max', gueltig_ab: '2026-11-20', wert: 2700 });
  assert.equal(tagesZiele(st, '2026-11-19').kcal.max, 2600);
  assert.equal(tagesZiele(st, '2026-11-20').kcal.max, 2700);
});

test('Übergang normal → Urlaub → normal (alte Tage bleiben, wie sie waren)', () => {
  const st = mitUrlaub();
  const davor = '2026-11-12', danach = '2026-11-26'; // beides Donnerstag = Kraft-Plantag
  assert.equal(modusAm(st.einstellungen, davor), null);
  assert.equal(tagBewertung(st, davor, SPAETER).training, 'rot');
  assert.equal(tagBewertung(st, BIS, SPAETER).training, 'grau');
  assert.equal(urlaubAktiv(st.einstellungen, BIS), true);
  assert.equal(urlaubAktiv(st.einstellungen, danach), false);
  assert.equal(tagBewertung(st, danach, SPAETER).training, 'rot');
  assert.equal(tagesZiele(st, danach).kcal.art, 'normal');
});

test('Studio-Zähler, Tag x von y, Referenzgewicht und Halten', () => {
  const st = mitUrlaub();
  for (let i = 9; i <= 15; i++) tag(st, `2026-11-${String(i).padStart(2, "0")}`, { gewicht_kg: i % 2 ? 90 : 91 }); // Ø 90,43
  st.messungen.push({ id: 'b1', datum: '2026-11-15', bauch_cm: 95, quelle: 'Maßband' });
  st.trainings.push(kraft('2026-11-17', 'Gym A'), kraft('2026-11-17', 'Gym B'), kraft('2026-11-19', 'Gym B'));
  tag(st, '2026-11-18', { gewicht_kg: 91.2 });
  tag(st, '2026-11-19', { gewicht_kg: 91.4 });
  const u = urlaubStand(st, st.einstellungen.modi[0], '2026-11-19');
  assert.equal(u.tag, 4);
  assert.equal(u.tage, 10);
  assert.equal(u.studio, 2); // zwei Einheiten am selben Tag zählen einmal
  assert.equal(studioText(u), 'Studio 2 von 3 (Bonus 4)');
  assert.equal(u.referenz, 90.43);
  assert.equal(u.gewichtSchnitt, 91.3);
  assert.equal(u.gewichtStatus, 'gruen'); // +0,87 ≤ 1,0
  assert.equal(u.bauchStatus, 'leer');
  st.messungen.push({ id: 'b2', datum: '2026-11-19', bauch_cm: 96.5, quelle: 'Maßband' });
  assert.equal(urlaubStand(st, st.einstellungen.modi[0], '2026-11-19').bauchStatus, 'gelb');
  // festgeschriebene Referenz gilt
  st.einstellungen.modi[0].referenz_kg = 89;
  assert.equal(urlaubReferenz(st, st.einstellungen.modi[0]), 89);
  assert.equal(urlaubStand(st, st.einstellungen.modi[0], '2026-11-19').gewichtStatus, 'rot');
  // außerhalb kein Urlaub
  assert.equal(urlaubHeute(st, '2026-11-26'), null);
});

test('ergaenze schreibt die Referenz fest, sobald der Urlaub begonnen hat', () => {
  const st = mitUrlaub();
  for (let i = 9; i <= 15; i++) tag(st, `2026-11-${String(i).padStart(2, "0")}`, { gewicht_kg: 90 });
  ergaenze(st, '2026-11-15');
  assert.equal(st.einstellungen.modi[0].referenz_kg, undefined);
  ergaenze(st, VON);
  assert.equal(st.einstellungen.modi[0].referenz_kg, 90);
  tag(st, '2026-11-15', { gewicht_kg: 80 }); // spätere Änderung verschiebt die Referenz nicht mehr
  ergaenze(st, '2026-11-17');
  assert.equal(st.einstellungen.modi[0].referenz_kg, 90);
});

test('Vorschlag A/B im Wechsel und Hinweis nach einem Studio-Tag', () => {
  const st = mitUrlaub();
  ergaenze(st, '2026-11-10');
  assert.equal(urlaubVorschlag(st, VON), 'Gym A');
  st.trainings.push(kraft(VON, 'Gym A'));
  assert.equal(urlaubVorschlag(st, '2026-11-17'), 'Gym B');
  assert.equal(gesternStudio(st, '2026-11-17'), true);
  st.trainings.push(kraft('2026-11-18', 'Gym B'));
  assert.equal(urlaubVorschlag(st, '2026-11-20'), 'Gym A');
  assert.equal(gesternStudio(st, '2026-11-20'), false);
});

test('Urlaubs-Einheiten werden einmalig in den Plan geschrieben, vorhandene bleiben unverändert', () => {
  const st = stand();
  st.einstellungen.plan.einheiten['Gym A'] = [{ name: 'Eigene Übung', saetze: 2, wdh: '10' }];
  ergaenze(st, '2026-11-10');
  const e = st.einstellungen;
  assert.equal(e.plan.einheiten['Gym A'][0].name, 'Eigene Übung');
  assert.equal(e.plan.einheiten['Gym B'].length, 7);
  assert.equal(e.plan.einheiten['Band-Zirkel'].length, 6);
  assert.equal(e.plan.einheiten['Gym B'][0].kg, 0);
  assert.match(e.plan.einheiten['Gym B'][1].notiz, /je Hand · Ziel 2 × 18 kg/);
  assert.ok(e.plan.einheitHinweise['Gym A'].startsWith('Aufwärmen'));
  assert.deepEqual(e.urlaubEinheiten, ['Gym A', 'Gym B', 'Band-Zirkel']);
  // Gelöschte Einheit kommt nicht wieder
  delete e.plan.einheiten['Band-Zirkel'];
  ergaenze(st, '2026-11-11');
  assert.equal(e.plan.einheiten['Band-Zirkel'], undefined);
});

test('Steigerung: Kurzhantel +2 kg je Hand, Maschine +5 kg, nur wenn alle Sätze oben', () => {
  const kh = { name: 'Schrägbankdrücken Kurzhanteln', wdh: '8-12', notiz: 'je Hand · Ziel 2 × 18 kg' };
  assert.match(steigerungHinweis(kh, [{ kg: 14, wdh: 12 }, { kg: 14, wdh: 12 }, { kg: 14, wdh: 12 }]), /\+2 kg je Hand/);
  assert.equal(steigerungHinweis(kh, [{ kg: 14, wdh: 12 }, { kg: 14, wdh: 11 }]), '');
  const ma = { name: 'Kabelrudern sitzend', wdh: '10-12', notiz: 'Ziel 60–65 kg · Maschine: erster Satz = Testsatz' };
  assert.match(steigerungHinweis(ma, [{ kg: 50, wdh: 12 }, { kg: 50, wdh: 12 }]), /\+5 kg/);
  assert.match(steigerungHinweis({ name: 'Kniebeuge', wdh: '8-12' }, [{ kg: 20, wdh: 12 }]), /1–2 kg/);
  assert.equal(steigerungHinweis({ name: 'Dips', wdh: 'max' }, [{ kg: 0, wdh: 12 }]), '');
});

test('Minimalversion: alte Zeiträume werden übernommen und gelten rückwirkend unverändert', () => {
  const alt = stand();
  delete alt.einstellungen.modi;
  alt.einstellungen.minimal = { zeitraeume: [{ von: '2026-11-16', bis: '2026-11-18' }, { von: '2026-12-07', bis: null }] };
  const st = ergaenze(alt, '2026-12-20');
  assert.equal(st.einstellungen.minimal, undefined);
  assert.deepEqual(st.einstellungen.modi.map((m) => [m.art, m.von, m.bis]), [['minimal', '2026-11-16', '2026-11-18'], ['minimal', '2026-12-07', null]]);
  assert.equal(minimalAktiv(st.einstellungen, '2026-11-17'), true);
  assert.equal(minimalAktiv(st.einstellungen, '2026-11-19'), false);
  assert.equal(minimalAktiv(st.einstellungen, '2027-03-01'), true);
  assert.equal(tagesZiele(st, '2026-11-17').kcal.art, 'minimal');
  assert.equal(tagesZiele(st, '2026-11-17').schritte.ziel, 6000);
});

test('Urlaub unterbricht eine offene Minimalversion; danach gilt sie weiter', () => {
  const modi = [{ art: 'minimal', von: '2026-12-07', bis: null }];
  const { modi: neu, betroffen } = modusEintragen(modi, { art: 'urlaub', von: '2026-12-31', bis: '2027-01-09', name: 'Reise' });
  assert.deepEqual(neu.map((m) => [m.art, m.von, m.bis]), [['minimal', '2026-12-07', '2026-12-30'], ['urlaub', '2026-12-31', '2027-01-09'], ['minimal', '2027-01-10', null]]);
  assert.equal(betroffen.length, 1);
  const e = { modi: neu };
  assert.equal(modusAm(e, '2026-12-30').art, 'minimal');
  assert.equal(modusAm(e, '2027-01-01').art, 'urlaub');
  assert.equal(modusAm(e, '2027-01-10').art, 'minimal');
  // normal entfernt / beendet
  const ohne = modusEintragen(neu, { art: 'normal', von: '2027-01-06', bis: '2027-01-09' }).modi;
  assert.equal(ohne.find((m) => m.art === 'urlaub').bis, '2027-01-05');
  // Heute beenden: gestern war der letzte Tag; noch nicht begonnen → entfernt
  const beendet = modusBeenden(neu, neu[1], '2027-01-03');
  assert.equal(beendet[1].bis, '2027-01-03');
  assert.equal(modusBeenden(neu, neu[1], '2026-12-20').length, 2);
});

test('Import "modus": gültig mit Vorschau, ungültig und überschneidend wird abgelehnt', () => {
  const st = stand();
  st.einstellungen.modi = [{ art: 'minimal', von: '2026-12-07', bis: null }];
  const r = leseImport(bl([{ typ: 'modus', art: 'urlaub', von: '2026-12-31', bis: '2027-01-09', name: 'Reise' }]));
  assert.equal(r.ok, true, r.fehler.join('\n'));
  const v = verarbeite(st, r.eintraege);
  assert.equal(v.posten[0].art, 'neu');
  assert.equal(v.posten[0].titel, 'Urlaubsmodus Reise (31.12.2026 – 09.01.2027)');
  assert.ok(v.posten[0].felder.some((f) => f.alt === 'Minimalversion, ab 07.12.2026' && /bis|–/.test(f.neu)));
  assert.equal(v.state.einstellungen.modi.length, 3);
  assert.equal(st.einstellungen.modi.length, 1); // Original unverändert bis "Übernehmen"
  // derselbe Import noch einmal: unverändert
  assert.equal(verarbeite(v.state, r.eintraege).posten[0].art, 'gleich');
  // normal beendet
  const n = leseImport(bl([{ typ: 'modus', art: 'normal', von: '2027-01-06', bis: '2027-01-09' }]));
  assert.equal(n.ok, true, n.fehler.join('\n'));
  assert.equal(verarbeite(v.state, n.eintraege).state.einstellungen.modi.find((m) => m.art === 'urlaub').bis, '2027-01-05');
  // ungültig
  for (const [e, muster] of [
    [{ typ: 'modus', art: 'ferien', von: '2026-12-31', bis: '2027-01-09' }, /art/],
    [{ typ: 'modus', art: 'urlaub', von: '2026-12-31' }, /Enddatum/],
    [{ typ: 'modus', art: 'urlaub', von: '2027-01-09', bis: '2026-12-31' }, /vor dem Beginn/],
    [{ typ: 'modus', art: 'urlaub', bis: '2026-12-31' }, /von/],
  ]) {
    const x = leseImport(bl([e]));
    assert.equal(x.ok, false);
    assert.match(x.fehler.join(' '), muster);
  }
  // zwei Modi im selben Block überschneiden sich
  const u = leseImport(bl([{ typ: 'modus', art: 'urlaub', von: '2026-12-31', bis: '2027-01-09' }, { typ: 'modus', art: 'minimal', von: '2027-01-05', bis: null }]));
  assert.equal(u.ok, false);
  assert.match(u.fehler.join(' '), /überschneidet/);
});

test('Check-in: Urlaubswoche vereinfacht, keine Entscheidungsregeln in der Woche und der Woche danach', () => {
  const st = mitUrlaub();
  tag(st, VON, { kcal: 2400, eiweiss_g: 140, schritte: 8000, gewicht_kg: 90.5, schlaf_h: 7 });
  st.trainings.push(kraft('2026-11-18', 'Gym A'));
  const w = wochenWerte(st, VON, SPAETER);
  assert.ok(w.urlaub);
  assert.equal(w.regeln, false);
  const zeilen = checkinZeilen(w).map((z) => z[0]);
  assert.deepEqual(zeilen, ['Urlaub', 'Gewicht Ø', 'Studio', 'Schritte Ø', 'Kalorien Ø', 'Schlaf Ø']);
  const j = checkinJson(w);
  assert.equal(j.entscheidungsregeln_anwenden, false);
  assert.equal(j.urlaub.studio, 1);
  assert.match(checkinText(w), /Urlaubswoche: bitte keine Anpassungen/);
  // Woche 23.–29.11. enthält noch Urlaubstage, Woche 30.11. ist die Woche direkt danach
  assert.equal(wocheImUrlaub(st.einstellungen, '2026-11-23').urlaubTage, 3);
  const nach = wochenWerte(st, '2026-11-30', SPAETER);
  assert.equal(nach.urlaub, null);
  assert.equal(nach.nachUrlaub, true);
  assert.equal(checkinJson(nach).entscheidungsregeln_anwenden, false);
  assert.match(checkinText(nach), /meist Wasser/);
  const spaeter = wochenWerte(st, '2026-12-07', SPAETER);
  assert.equal(spaeter.regeln, true);
  assert.equal(checkinJson(spaeter).entscheidungsregeln_anwenden, true);
});

test('Willkommen zurück am ersten Tag nach dem Urlaub', () => {
  const st = mitUrlaub();
  st.einstellungen.modi[0].referenz_kg = 90;
  tag(st, '2026-11-20', { kcal: 2400, schritte: 9000, gewicht_kg: 90.6 });
  tag(st, '2026-11-26', { gewicht_kg: 91.1 });
  st.trainings.push(kraft('2026-11-18', 'Gym A'));
  assert.equal(rueckkehr(st, BIS), null);
  const r = rueckkehr(st, '2026-11-26');
  assert.equal(r.referenz, 90);
  assert.equal(r.gewichtJetzt, 91.1);
  assert.equal(r.studio, 1);
  assert.equal(r.schritte, 9000);
  assert.equal(r.kcal, 2400);
  assert.equal(rueckkehr(st, '2026-11-27'), null);
});

test('stand.md und Export: Modus heute, alle Zeiträume, Referenz und Fortschritt', () => {
  const st = mitUrlaub();
  st.einstellungen.modi.push({ art: 'minimal', von: '2026-12-07', bis: null });
  st.einstellungen.modi[0].referenz_kg = 90.4;
  st.trainings.push(kraft('2026-11-17', 'Gym B'));
  const d = exportDaten(st, '2026-11-19');
  assert.deepEqual(d.modus_heute, { art: 'urlaub', von: VON, bis: BIS, name: 'Testreise', referenz_kg: 90.4 });
  assert.equal(d.modus_zeitraeume.length, 2);
  assert.equal(d.urlaub_referenz_gewicht_kg, 90.4);
  assert.equal(d.urlaub_fortschritt.tag, 4);
  assert.equal(d.urlaub_fortschritt.studio, 1);
  assert.deepEqual(d.minimalversion_zeitraeume, [{ von: '2026-12-07', bis: null }]);
  const md = standDatei(st, '2026-11-19', '19.11.2026 10:00', '1.22.0');
  assert.match(md, /\*\*Modus heute: Urlaubsmodus Testreise \(16\.11\.2026 – 25\.11\.2026\)\*\* · Tag 4 von 10 · Studio 1 von 3 \(Bonus 4\)/);
  const normal = exportDaten(st, '2026-11-30');
  assert.deepEqual(normal.modus_heute, { art: 'normal' });
  assert.equal(normal.urlaub_fortschritt, undefined);
  assert.match(standDatei(st, START, 'x', '1.22.0'), /Modus heute: Normal/);
});

test('Modus heute beenden: gestern oder heute als letzter Tag, Zukünftiges entfernen', async () => {
  const { beendenOptionen } = await import('../js/core/modus.js');
  const m = { art: 'minimal', von: '2026-12-07', bis: null };
  const o = beendenOptionen(m, '2026-12-20');
  assert.deepEqual(o.map((x) => [x.wahl, x.bis]), [['gestern', '2026-12-19'], ['heute', '2026-12-20']]);
  const e = { modi: modusBeenden([m], m, o[0].bis) };
  assert.equal(modusAm(e, '2026-12-19').art, 'minimal');
  assert.equal(modusAm(e, '2026-12-20'), null);
  assert.equal(modusAm({ modi: modusBeenden([m], m, o[1].bis) }, '2026-12-20').art, 'minimal');
  // beginnt heute: entfernen oder nur heute
  assert.deepEqual(beendenOptionen({ art: 'urlaub', von: '2026-12-20', bis: '2026-12-29' }, '2026-12-20').map((x) => x.wahl), ['entfernen', 'heute']);
  // heute ist schon der letzte Tag: nur gestern
  assert.deepEqual(beendenOptionen({ art: 'urlaub', von: '2026-12-15', bis: '2026-12-20' }, '2026-12-20').map((x) => x.wahl), ['gestern']);
  // Zukunft
  assert.deepEqual(beendenOptionen({ art: 'urlaub', von: '2026-12-31', bis: '2027-01-09' }, '2026-12-20').map((x) => [x.wahl, x.bis]), [['entfernen', null]]);
});
