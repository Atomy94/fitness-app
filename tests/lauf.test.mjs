// Uhrwerte bei Kraft und Cardio, Laufeinheiten mit Zeit, Tempo und Schmerz-Check (1.56). Erfundene Werte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zeitText, leseZeit, zeitEingabe } from '../js/core/zahl.js';
import { istLauf, uhrText, tempoText, tempoVon, dauerText, cardioStatistik, laufVerlauf, schmerzfreiInFolge, steigerungMoeglich, schmerzAusNotiz } from '../js/core/cardio.js';
import { bearbeitung, istGeaendert, bearbeitungFehler, uebernehme } from '../js/core/bearbeiten.js';
import { leseImport, verarbeite } from '../js/core/import.js';
import { trainingStatus } from '../js/core/bewertung.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { tagesText } from '../js/core/tagestext.js';
import { stand, kraft, cardio, MO, DI, MI, FR, SPAETER } from './hilfe.mjs';

const lese = (z) => leseImport(`FITNESS-IMPORT v1\n${JSON.stringify({ eintraege: z })}`);
const nimm = (st, z) => { const r = lese(z); assert.equal(r.ok, true, r.fehler.join('\n')); return verarbeite(st, r.eintraege).state; };

test('Zeit: Ziffern werden von rechts gefüllt, lesen und schreiben', () => {
  assert.deepEqual(['2', '28', '283', '2830', '10205', '28:30', 'abc', ''].map(zeitEingabe), ['0:02', '0:28', '2:83', '28:30', '1:02:05', '28:30', '', '']);
  assert.deepEqual(['28:30', '1:02:05', '90:00', '2:83', '28', '1:75:00'].map(leseZeit), [1710, 3725, 5400, null, null, null]);
  assert.deepEqual([1710, 3725, 59.6, null].map(zeitText), ['28:30', '1:02:05', '1:00', '']);
});

test('Tempo: aus Strecke und Zeit, sonst von Hand; geschätzt mit „ca.“; Dauer bleibt lesbar', () => {
  const l = { art: 'Laufen', km: 5, zeit_sek: 2160, dauer_min: 36 };
  assert.equal(tempoText(l), '7:12 min/km · 8,3 km/h');
  assert.equal(tempoText(l, true), '7:12 min/km');
  assert.equal(tempoText({ ...l, km_geschaetzt: true }, true), 'ca. 7:12 min/km');
  assert.equal(tempoText({ art: 'Laufband', dauer_min: 36, km: 5 }), '7:12 min/km · 8,3 km/h'); // alte Einträge
  assert.equal(tempoText({ art: 'Laufband', zeit_sek: 1800, tempo_min_km: 7.5 }), '7:30 min/km · 8 km/h');
  assert.equal(tempoText({ art: 'Laufband', dauer_min: 30 }), '');
  assert.equal(tempoVon({ art: 'Spaziergang', km: 5, dauer_min: 60 }), null);
  assert.deepEqual([dauerText(l), dauerText({ dauer_min: 34.3 }), dauerText({ zeit_sek: 3725 }), dauerText({})], ['36:00 Min.', '34,3 Min.', '1:02:05 Std.', '']);
  assert.deepEqual(['Laufen', 'Laufband', 'Spaziergang', 'Hallenfußball', undefined].map(istLauf), [true, true, false, false, false]);
});

test('Uhrwerte: nur vorhandene Teile, bei Kraft und Cardio gleich', () => {
  assert.equal(uhrText({ puls_schnitt: 144, puls_max: 171, kcal_aktiv: 320 }), 'Puls Ø 144 · max 171 · 320 kcal');
  assert.equal(uhrText({ kcal_aktiv: 320 }), '320 kcal');
  assert.equal(uhrText({}), '');
});

test('Krafteinheit bearbeiten: Uhrwerte setzen, leeren, Prüfung; Sätze bleiben', () => {
  const t = kraft(MO, 'Kraft A', { uebungen: [{ name: 'X', saetze: [{ wdh: 8, kg: 10 }] }] });
  const b = bearbeitung(t);
  assert.equal(istGeaendert(b), false);
  Object.assign(b.uhr, { puls_schnitt: 171, puls_max: 144 });
  assert.equal(istGeaendert(b), true);
  assert.match(bearbeitungFehler(b), /max\. Puls ist kleiner/);
  Object.assign(b.uhr, { puls_schnitt: 144, puls_max: 171 });
  uebernehme(t, b);
  assert.deepEqual([t.puls_schnitt, t.puls_max, 'kcal_aktiv' in t, t.uebungen[0].saetze.length], [144, 171, false, 1]);
  const c = bearbeitung(t); c.uhr.puls_max = null; uebernehme(t, c);
  assert.equal('puls_max' in t, false);
});

test('Import training: Uhrwerte, beim Ersetzen bleiben nicht genannte erhalten', () => {
  let st = nimm(stand(), [{ typ: 'training', datum: MO, einheit: 'Kraft A', puls_schnitt: 120, puls_max: 150, kcal_aktiv: 200 }]);
  st = nimm(st, [{ typ: 'training', datum: MO, einheit: 'Kraft A', puls_schnitt: 125 }]);
  const t = st.trainings[0];
  assert.deepEqual([st.trainings.length, t.puls_schnitt, t.puls_max, t.kcal_aktiv], [1, 125, 150, 200]);
  assert.equal(exportDaten(st, MI, 30).trainings[0].puls_max, 150);
  assert.match(tagesText(st, MO), /Puls Ø 125 · max 150 · 200 kcal/);
});

test('Import cardio: Zeit setzt die Dauer, Tempo als Text oder Zahl, Schmerz geprüft', () => {
  let st = nimm(stand(), [{ typ: 'cardio', datum: DI, art: 'Laufen', km: 5, zeit_sek: 2160, tempo_min_km: '9:00', schmerz: 'Nein' }, { typ: 'cardio', datum: FR, art: 'Laufband', dauer_min: 30, tempo_min_km: '7:30' }]);
  const [l, b] = st.trainings;
  assert.deepEqual([l.dauer_min, l.zeit_sek, l.tempo_min_km, l.schmerz, b.tempo_min_km], [36, 2160, undefined, 'nein', 7.5]);
  const ex = exportDaten(st, FR, 30);
  assert.deepEqual([ex.trainings[0].tempo_min_km, ex.trainings[0].tempo, ex.laufen_schmerzfrei_in_folge], [7.2, '7:12 min/km · 8,3 km/h', 1]);
  const text = tagesText(st, DI);
  for (const m of [/Dauer: 36:00 Min\./, /Tempo: 7:12 min\/km · 8,3 km\/h/, /Schmerzen .*: Nein/]) assert.match(text, m);
  st = nimm(st, [{ typ: 'cardio', datum: DI, art: 'Laufen', dauer_min: 40 }]); // alte Schreibweise
  assert.deepEqual([st.trainings[0].dauer_min, st.trainings[0].zeit_sek], [40, undefined]);
  for (const [e, m] of [[{ schmerz: 'stark' }, /"nein", "leicht" oder "ja"/], [{ tempo_min_km: 'schnell' }, /7:12/], [{ zeit_sek: 0 }, /außerhalb/]]) {
    const r = lese([{ typ: 'cardio', datum: DI, art: 'Laufen', ...e }]);
    assert.equal(r.ok, false); assert.match(r.fehler.join(' '), m);
  }
});

test('Laufen draußen erfüllt den Lauftag; Bestwerte nur aus gemessenen Strecken', () => {
  const st = stand();
  st.trainings.push(cardio(DI, 'Laufen', 30, { km: 4, zeit_sek: 1800, puls_schnitt: 140 }), cardio(FR, 'Laufen', 30, { km: 6, km_geschaetzt: true }), cardio(MI, 'Laufband', 20, { km: 2 }));
  assert.equal(trainingStatus(st, DI, SPAETER).status, 'gruen');
  const s = cardioStatistik(st, 'Laufen');
  assert.deepEqual([s.bestesTempo, s.tempoSchnitt, s.laengste.km], [{ tempo: 7.5, datum: DI }, 7.5, 4]);
  assert.deepEqual(laufVerlauf(st).map((x) => [x.t.datum, x.tempo, x.puls]), [[DI, 7.5, 140], [MI, 10, null], [FR, 5, null]]);
});

test('Steigerungshinweis: 2 × „Nein“ in Folge, ohne Antwort neutral, „Leicht“ setzt zurück, neuer Plan zählt neu', () => {
  const st = stand();
  const lauf = (d, schmerz) => cardio(d, 'Laufband', 30, schmerz ? { schmerz } : {});
  st.trainings.push(lauf(DI, 'nein'));
  assert.equal(steigerungMoeglich(st, FR), false);
  st.trainings.push(lauf(MI), lauf(FR, 'nein'));
  assert.equal(steigerungMoeglich(st, FR), false); // die Einheit vom Tag selbst zählt noch nicht
  assert.equal(steigerungMoeglich(st, '2026-11-17'), true);
  const neu = nimm(st, [{ typ: 'plantag', wochentag: 'Di', art: 'laufband', minuten: 30, text: '4 × 5 Min. joggen', gueltig_ab: '2026-11-16' }]);
  assert.equal(schmerzfreiInFolge(neu, '2026-11-17'), 0);
  st.trainings.push(lauf('2026-11-17', 'leicht'));
  assert.equal(schmerzfreiInFolge(st, '2026-11-20'), 0);
});

test('Einmalige Übernahme: „schmerzfrei“ in der Notiz einer Laufeinheit', () => {
  const st = stand();
  st.trainings.push(cardio(DI, 'Laufband', 30, { notiz: 'Intervalle · schmerzfrei (Knie)' }), cardio(MI, 'Laufband', 30, { notiz: 'nicht schmerzfrei' }), cardio(FR, 'Laufband', 30, { notiz: 'nach 2 schmerzfreien Einheiten mehr' }), cardio(FR, 'Spaziergang', 30, { notiz: 'schmerzfrei' }));
  schmerzAusNotiz(st);
  assert.deepEqual(st.trainings.map((t) => t.schmerz), ['nein', undefined, undefined, undefined]);
  delete st.trainings[0].schmerz; schmerzAusNotiz(st);
  assert.equal(st.trainings[0].schmerz, undefined); // nur einmal
});
