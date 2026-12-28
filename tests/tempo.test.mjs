// Tempo und Prognose: Regression, Mindestmengen, Ausschluss von Phasen, Richtung, Zielpfad, stand.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regression, tempo, tempoStatus, planVergleich, spanneText, tempoFuerClaude } from '../js/core/tempo.js';
import { plusTage } from '../js/core/datum.js';
import { setzeZiel } from '../js/core/ziele.js';
import { exportDaten } from '../js/core/claude-dateien.js';
import { leseImport, verarbeite, KOPF } from '../js/core/import.js';
import { stand } from './hilfe.mjs';

const HEUTE = '2027-06-16';
const nah = (a, b, wo = 1e-9) => assert.ok(Math.abs(a - b) < wo, `${a} statt ${b}`);
/** Erfundene Werte: f(i) kg bzw. cm vor i Tagen. */
function mit({ gewicht, bauch, tage = 70 }) {
  const s = stand();
  for (let i = 0; i < tage; i++) {
    const datum = plusTage(HEUTE, -i);
    if (gewicht) s.tage[datum] = { datum, gewicht_kg: gewicht(i) };
    if (bauch && i % 7 === 3) s.messungen.push({ datum, bauch_cm: bauch(i) });
  }
  return s;
}

test('Regression: genaue Gerade, Streuung, nicht bestimmbar', () => {
  assert.deepEqual(regression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]), { steigung: 2, achse: 1 });
  nah(regression([{ x: 0, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }]).steigung, 0.5);
  assert.equal(regression([{ x: 1, y: 1 }]), null);
  assert.equal(regression([{ x: 1, y: 1 }, { x: 1, y: 2 }]), null);
});

test('Tempo pro Woche und Prognose bei gleichmäßiger Abnahme', () => {
  const s = mit({ gewicht: (i) => 92 + i * 0.06, bauch: (i) => 94 + i * 0.1 });
  const g = tempo(s, 'gewicht', HEUTE), b = tempo(s, 'bauch', HEUTE);
  nah(g.tempo, -0.42); nah(b.tempo, -0.7);
  assert.deepEqual(g.prognose, { von: plusTage(HEUTE, 50), bis: plusTage(HEUTE, 50) }); // 3 kg / 0,06
  assert.deepEqual(b.prognose, { von: plusTage(HEUTE, 20), bis: plusTage(HEUTE, 20) });
  assert.deepEqual([g.grund, g.ausgelassen.tage], [null, 0]);
});

test('Prognose ist eine Spanne, wenn sich das Tempo geändert hat', () => {
  const s = mit({ gewicht: (i) => (i < 28 ? 92 + i * 0.05 : 92 + 28 * 0.05 + (i - 28) * 0.1) });
  const t = tempo(s, 'gewicht', HEUTE);
  assert.ok(t.lang.proWoche < t.kurz.proWoche);
  assert.equal(t.prognose.bis, plusTage(HEUTE, 60));
  assert.ok(t.prognose.von < t.prognose.bis && t.prognose.von > HEUTE);
});

test('Zu wenig Daten: unter 14 Gewichtstagen bzw. 4 Bauchmessungen keine Prognose', () => {
  assert.equal(tempo(mit({ gewicht: (i) => 92 + i * 0.05, tage: 13 }), 'gewicht', HEUTE).grund, 'daten');
  assert.ok(tempo(mit({ gewicht: (i) => 92 + i * 0.05, tage: 14 }), 'gewicht', HEUTE).prognose);
  const drei = tempo(mit({ bauch: (i) => 95 + i * 0.1, tage: 20 }), 'bauch', HEUTE);
  assert.deepEqual([drei.kurz.anzahl, drei.tempo, drei.prognose, drei.grund], [3, null, null, 'daten']);
  assert.ok(tempo(mit({ bauch: (i) => 95 + i * 0.1, tage: 25 }), 'bauch', HEUTE).prognose);
  // zwei Messungen am selben Tag zählen als ein Tag, ungültige gar nicht
  const s = mit({ bauch: (i) => 95 + i * 0.1, tage: 20 });
  s.messungen.push({ ...s.messungen[0] }, { datum: plusTage(HEUTE, -5), bauch_cm: 60, ungueltig: true });
  assert.equal(tempo(s, 'bauch', HEUTE).kurz.anzahl, 3);
  assert.equal(tempo(stand(), 'gewicht', HEUTE).grund, 'daten');
});

test('Falsche Richtung, Stillstand, sehr langsam und Ziel erreicht', () => {
  assert.equal(tempo(mit({ gewicht: (i) => 92 - i * 0.05 }), 'gewicht', HEUTE).grund, 'richtung');
  assert.equal(tempo(mit({ gewicht: () => 92 }), 'gewicht', HEUTE).prognose, null);
  // nur die letzten 4 Wochen aufwärts, über 8 Wochen noch abwärts: ebenfalls keine Prognose
  assert.equal(tempo(mit({ gewicht: (i) => (i < 28 ? 92 - i * 0.02 : 91.44 + (i - 28) * 0.2) }), 'gewicht', HEUTE).grund, 'richtung');
  assert.equal(tempo(mit({ gewicht: (i) => 95 + i * 0.002 }), 'gewicht', HEUTE).grund, 'fern');
  const da = tempo(mit({ gewicht: (i) => 88 + i * 0.01 }), 'gewicht', HEUTE);
  assert.deepEqual([da.erreicht, da.prognose, da.grund], [true, null, null]);
});

test('Urlaub, Feiertage und Krankheit samt 7 Tagen danach zählen nicht; andere Phasen schon', () => {
  const von = plusTage(HEUTE, -14), bis = plusTage(HEUTE, -12); // mit Nachlauf: vor 14 bis vor 5 Tagen
  const bauen = () => mit({ gewicht: (i) => 92 + i * 0.05 + (i <= 14 && i >= 5 ? 2 : 0) });
  for (const art of ['urlaub', 'feiertage', 'krank']) {
    const s = bauen();
    s.ereignisse = [{ id: 'e', von, bis, art, name: 'Pause' }];
    const t = tempo(s, 'gewicht', HEUTE);
    nah(t.tempo, -0.35);
    assert.deepEqual(t.ausgelassen, { tage: 10, namen: ['Pause'] });
    assert.equal(t.kurz.anzahl, 18);
  }
  const m = bauen();
  m.einstellungen.modi = [{ art: 'urlaub', von, bis, name: 'Reise' }];
  nah(tempo(m, 'gewicht', HEUTE).tempo, -0.35);
  for (const art of ['minimal', 'verletzung', 'sonstiges']) {
    const s = bauen();
    s.ereignisse = [{ id: 'e', von, bis, art, name: 'Pause' }];
    assert.equal(tempo(s, 'gewicht', HEUTE).ausgelassen.tage, 0);
  }
  // Durch den Ausschluss können zu wenige Werte übrig bleiben
  const s = bauen();
  s.ereignisse = [{ id: 'e', von: plusTage(HEUTE, -25), bis: plusTage(HEUTE, -10), art: 'krank', name: 'Grippe' }];
  assert.equal(tempo(s, 'gewicht', HEUTE).grund, 'daten');
});

test('Farbe des Gewichtstempos, Grenzen aus den Zielen und per Import änderbar', () => {
  const s = stand();
  const f = (n) => tempoStatus(s, n, HEUTE);
  assert.deepEqual([-0.3, -0.5, -0.8, -0.2, -0.1, 0, -0.9, 0.1, null].map(f), ['gruen', 'gruen', 'gruen', 'gelb', 'gelb', 'gelb', 'gelb', 'rot', 'leer']);
  assert.deepEqual([-0.26, 0.04, -0.84].map(f), ['gruen', 'gelb', 'gruen']); // wie angezeigt gerundet
  const r = leseImport(`${KOPF}\n${JSON.stringify({ eintraege: [{ typ: 'ziel', gueltig_ab: '2027-06-01', schluessel: 'tempo_gruen_min', wert: 0.5 }, { typ: 'ziel', gueltig_ab: '2027-06-01', schluessel: 'gewicht_ziel', wert: 85 }] })}`);
  assert.equal(r.ok, true, r.fehler.join());
  const neu = verarbeite(s, r.eintraege).state;
  assert.equal(tempoStatus(neu, -0.4, HEUTE), 'gelb');
  assert.equal(tempo(neu, 'gewicht', HEUTE).ziel, 85);
  setzeZiel(s.ziele, 'tempo_gruen_min', '2027-06-01', -0.3); // versehentlich mit Minus
  assert.equal(f(-0.5), 'gruen');
});

test('Vergleich mit dem Zielpfad und Schreibweise der Spanne', () => {
  const p = (a, b) => planVergleich({ von: plusTage('2027-05-31', a), bis: plusTage('2027-05-31', b) }, '2027-05-31');
  assert.deepEqual([p(-28, -14), p(-21, -21), p(7, 7), p(7, 28), p(-14, 7), p(0, 2), p(-20, 0)],
    ['2–4 Wochen vor Plan', '3 Wochen vor Plan', '1 Woche hinter Plan', '1–4 Wochen hinter Plan', 'zwischen 2 Wochen vor und 1 Woche hinter Plan', 'genau im Plan', '0–3 Wochen vor Plan']);
  const t = (von, bis) => spanneText({ von, bis });
  assert.deepEqual([t('2027-01-10', '2027-01-24'), t('2027-01-28', '2027-02-11'), t('2026-12-20', '2027-01-10'), t('2027-01-10', '2027-01-10')],
    ['10.–24.01.2027', '28.01.–11.02.2027', '20.12.2026–10.01.2027', '10.01.2027']);
});

test('stand.md: Tempo und Prognose, ohne genug Daten null', () => {
  const s = mit({ gewicht: (i) => 92 + i * 0.06 });
  const e = exportDaten(s, HEUTE, 56);
  assert.deepEqual([e.tempo_gewicht_kg_woche, e.tempo_bauch_cm_woche, e.prognose_gewicht_von, e.prognose_gewicht_bis, e.prognose_bauch_von, e.prognose_bauch_bis],
    [-0.42, null, plusTage(HEUTE, 50), plusTage(HEUTE, 50), null, null]);
  assert.equal(e.ziele_heute.gewicht_ziel, 89);
  assert.ok(Object.values(tempoFuerClaude(stand(), HEUTE)).every((v) => v === null));
});
