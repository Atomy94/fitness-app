// Parallelbetrieb: Quelle pro Tag, Umstellen ohne Folgen für die Vergangenheit, Vergleich Yazio/App (erfundene Werte)
import test from 'node:test';
import assert from 'node:assert/strict';
import { quelleAm, quelleWahl, setzeQuelle, setzeTagQuelle, tagWerte, loescheEintrag } from '../js/core/essen.js';
import { vergleich, vergleichTag, eintragZeiten } from '../js/core/vergleich.js';
import { tagBewertung } from '../js/core/bewertung.js';
import { exportDaten, standDatei } from '../js/core/claude-dateien.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { stand, MO, DI, MI } from './hilfe.mjs';

const e = (id, datum, zeit, werte) => ({ id, mahlzeit: 'Snacks', art: 'lebensmittel', ref: 'x', name: 'Test', menge: 1, einheit: 'g', gramm: 1, erstellt: `${datum}T${zeit}`, werte });
function basis() {
  const s = stand();
  s.tage = { [MO]: { datum: MO, kcal: 2200, eiweiss_g: 170, zucker_g: 40, schritte: 9000 }, [DI]: { datum: DI, kcal: 2000, eiweiss_g: 160 } };
  s.essen = {
    [MO]: [e('1', MO, '07:12:00', { kcal: 500, eiweiss_g: 40, zucker_g: 5 }), e('2', MO, '07:12:30', { kcal: 1800, eiweiss_g: 126 })],
    [DI]: [e('3', MI, '09:00:00', { kcal: 1900, eiweiss_g: 165 })],
  };
  return s;
}

test('Quelle: automatisch, Yazio, App', () => {
  const s = basis();
  assert.deepEqual([quelleAm(s, MO), quelleAm(s, MI)], ['app', 'import']);
  setzeQuelle(s.einstellungen, 'import', MO);
  assert.deepEqual([tagWerte(s, MO).kcal, tagWerte(s, MO).ernaehrung_quelle, tagBewertung(s, MO, MI).tag.kcal], [2200, 'import', 2200]);
  setzeQuelle(s.einstellungen, 'app', MO);
  assert.equal(tagWerte(s, MO).kcal, 2300);
  s.essen = {};
  const t = tagWerte(s, MO); // App ohne Einträge: leer, nicht heimlich Yazio
  assert.deepEqual([t.kcal, t.ernaehrung_quelle, t.schritte], [undefined, undefined, 9000]);
});

test('Umstellen ändert vergangene Tage nicht; am selben Tag ersetzt die letzte Wahl die vorige', () => {
  const s = basis();
  setzeQuelle(s.einstellungen, 'import', DI);
  setzeQuelle(s.einstellungen, 'app', DI);
  setzeQuelle(s.einstellungen, 'import', MI);
  assert.deepEqual([MO, DI, MI].map((d) => quelleWahl(s.einstellungen, d)), ['auto', 'app', 'import']);
  assert.equal(s.einstellungen.ernaehrungsquelle.length, 2);
  assert.equal(quelleAm(s, MO), 'app');
});

test('Quelle für einen einzelnen Tag; ohne Einträge gilt wieder die Einstellung', () => {
  const s = basis();
  setzeTagQuelle(s, MO, 'import');
  assert.deepEqual([tagWerte(s, MO).kcal, tagWerte(s, DI).kcal], [2200, 1900]);
  setzeTagQuelle(s, DI, 'app');
  loescheEintrag(s, DI, '3');
  assert.equal(tagWerte(s, DI).kcal, 2000);
  setzeTagQuelle(s, MI, 'app');
  assert.deepEqual(tagWerte(s, MI), { datum: MI });
});

test('Import und stand.md: getrennt gespeichert, Quelle steht dabei', () => {
  const s = basis();
  const imp = () => verarbeite(s, leseImport(`${KOPF}\n${JSON.stringify({ eintraege: [{ typ: 'tag', datum: MO, kcal: 2250 }] })}`).eintraege);
  assert.ok(imp().posten[0].felder.some((f) => f.feld === 'hinweis'));
  assert.deepEqual(imp().state.essen, s.essen);
  setzeQuelle(s.einstellungen, 'import', MO);
  assert.ok(!imp().posten[0].felder.some((f) => f.feld === 'hinweis'));
  const x = exportDaten(s, DI, 7);
  assert.deepEqual([x.ernaehrungsquelle_heute, x.tage.map((t) => [t.kcal, t.ernaehrung_quelle])], ['import', [[2200, 'import'], [2000, 'import']]]);
  assert.match(standDatei(s, DI, '20:00', '1'), /Quelle: Yazio-Import/);
});

test('Vergleich: Differenz je Tag, „mind.“ und heute zählen nicht im Durchschnitt', () => {
  const s = basis();
  const t = vergleichTag(s, MO);
  assert.deepEqual([t.felder.kcal.diff, t.felder.eiweiss_g.diff, t.felder.salz_g.diff], [100, -4, null]);
  assert.deepEqual([t.felder.zucker_g.diff, t.felder.zucker_g.mindestens], [-35, true]);
  const v = vergleich(s, MI);
  assert.deepEqual(v.tage.map((x) => x.datum), [MI, DI, MO]);
  assert.deepEqual(v.schnitt.kcal, { diff: 0, betrag: 100, tage: 2 });
  assert.equal(v.schnitt.zucker_g.tage, 0);
  assert.deepEqual([v.fertigeTage, v.tageMitEintrag, v.eintraegeSchnitt], [2, 2, 1.5]);
  assert.equal(vergleich(s, DI).schnitt.kcal.diff, 100);
  assert.equal(vergleich(s, MI, DI).tage.length, 2);
  // Der Vergleich hängt nicht von der gewählten Quelle ab
  setzeQuelle(s.einstellungen, 'import', MO);
  assert.equal(vergleich(s, MI).schnitt.kcal.betrag, 100);
  assert.deepEqual(vergleich({ tage: {}, essen: {}, einstellungen: {} }, MI).tage, []);
});

test('Uhrzeiten: gleiche Minute zusammen, Nachgetragenes getrennt', () => {
  const s = basis();
  assert.deepEqual(eintragZeiten(s.essen[MO], MO), { zeiten: [{ zeit: '07:12', anzahl: 2 }], nachgetragen: 0, vonClaude: 0 });
  assert.deepEqual(eintragZeiten(s.essen[DI], DI), { zeiten: [], nachgetragen: 1, vonClaude: 0 });
});
