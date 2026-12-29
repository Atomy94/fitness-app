// Werte beim Wischen über Graphen: Punktfindung, Ränder, Karte, Vorlesen (js/core/ablesen.js, js/ui/ablesen.js)
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { finger } from './dom-nachbau.mjs';
import { haltepunkte, naechsterPunkt, ableseDatum, phasenAm, kartenLage, richtung } from '../js/core/ablesen.js';
import { trendTag, trendReihen } from '../js/core/trends.js';
import { stand } from './hilfe.mjs';

const { diagramm } = await import('../js/ui/dom.js');
const { funke } = await import('../js/ui/bausteine.js');
const { kombiGraph } = await import('../js/ui/trends.js');
const { S } = await import('../js/store.js');
const HEUTE = '2026-12-28';
let letzter = null;
const wische = (svg, ...rest) => { letzter = svg; return finger(svg, ...rest); };
afterEach(() => { if (letzter) letzter.hoerer.pointercancel(); letzter = null; S.state = null; });
const text = (karte) => karte.outerHTML.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const gewicht = (extra = {}) => diagramm({ stellen: 1, ablesen: { einheit: 'kg' }, ...extra, serien: [
  { name: 'Tageswerte', klasse: 'cg', punkte: [{ x: '2027-01-04', y: 92 }, { x: '2027-01-05', y: null }, { x: '2027-01-14', y: 91.2 }] },
  { name: 'Schnitt', klasse: 'c1', punkte: [{ x: '2027-01-04', y: 92 }, { x: '2027-01-14', y: 91.6 }] }] });

test('Punktfindung: nächster Punkt, Gleichstand, Ränder, seltene Punkte haben Vorrang', () => {
  const p = haltepunkte([{ datum: '2027-01-03', x: 30 }, { datum: '2027-01-01', x: 10 }, { datum: '2027-01-03', x: 30, name: 'b' }]);
  assert.deepEqual(p.map((x) => [x.datum, x.werte.length]), [['2027-01-01', 1], ['2027-01-03', 2]]);
  assert.equal(naechsterPunkt(p, 19).x, 10);
  assert.equal(naechsterPunkt(p, 20).x, 10);
  assert.equal(naechsterPunkt(p, 21).x, 30);
  assert.equal(naechsterPunkt(p, -500).x, 10);
  assert.equal(naechsterPunkt(p, 9999).x, 30);
  assert.equal(naechsterPunkt([], 5), null);
  const selten = [{ datum: '2027-01-03', x: 30, y: 40 }];
  assert.equal(naechsterPunkt(p, 20, 45, [{ ...selten[0], x: 25 }]).datum, '2027-01-03');
  assert.equal(naechsterPunkt(p, 20, 90, [{ ...selten[0], x: 25 }]).datum, '2027-01-01'); // senkrecht zu weit weg
});

test('Karte: rechts vom Punkt, am rechten Rand links, immer im Bildschirm, über dem Finger', () => {
  const k = { breite: 160, hoehe: 60, schirm: 375 };
  assert.deepEqual(kartenLage({ ...k, x: 50, y: 400 }), { links: 70, oben: 320 });
  assert.deepEqual(kartenLage({ ...k, x: 330, y: 400 }), { links: 150, oben: 320 });
  assert.equal(kartenLage({ ...k, x: 50, y: 400, fingerY: 350 }).oben, 270); // Finger über dem Punkt
  assert.equal(kartenLage({ ...k, x: 50, y: 400, fingerY: 500 }).oben, 320);
  for (let x = 0; x <= 375; x += 5) for (const breite of [80, 160, 260]) {
    const l = kartenLage({ ...k, breite, x, y: 30 });
    assert.ok(l.links >= 8 && l.links + breite <= 367 && l.oben >= 8, `${x}/${breite}`);
  }
});

test('Richtung: seitlich liest ab, senkrecht scrollt', () => {
  assert.equal(richtung(3, 2), null);
  assert.equal(richtung(-9, 4), 'wischen');
  assert.equal(richtung(4, 9), 'scrollen');
});

test('Datum: Wochentag, anderes Jahr mit Jahreszahl, Wochen als KW', () => {
  assert.equal(ableseDatum('2026-12-28', HEUTE), 'Mo, 28.12.');
  assert.equal(ableseDatum('2025-12-28', HEUTE), 'So, 28.12.2025');
  assert.equal(ableseDatum('2026-12-28', HEUTE, true), 'KW 53 · 28.12.–03.01.');
  const p = [{ von: '2026-12-31', bis: '2027-01-02' }];
  assert.deepEqual([phasenAm(p, '2026-12-30').length, phasenAm(p, '2026-12-31').length, phasenAm(p, '2026-12-28', true).length], [0, 1, 1]);
});

test('Wischen: Karte mit allen Reihen, rastet ein, Seite scrollt nicht, verschwindet beim Loslassen', () => {
  const svg = gewicht().kinder[0];
  const r = wische(svg, [[60, 80], [120, 82], [325, 84]], { ende: false });
  assert.match(text(r.karte), /14\.01\.(2027)?\|Tageswerte\|91,2 kg\|Schnitt\|91,6 kg\|/);
  assert.equal(r.verhindert, 2);
  assert.deepEqual([svg.klasse('abpunkt').length, svg.klasse('trwahl').length], [2, 1]);
  assert.equal(svg.klasse('trwahl')[0].attrs.x1, '330.0');
  svg.hoerer.pointerup({ clientX: 325, clientY: 384, timeStamp: 400 });
  assert.equal(document.body.klasse('abkarte').length, 0);
  assert.equal(svg.klasse('abebene').length, 0);
});

test('Leere Tage werden übersprungen', () => {
  const r = wische(gewicht().kinder[0], [[90, 80], [66, 80]], { ende: false }); // liegt auf dem leeren 05.01.
  assert.match(text(r.karte), /04\.01\./);
});

test('Senkrecht wischen: keine Karte, nichts wird aufgehalten', () => {
  const r = wische(gewicht().kinder[0], [[60, 80], [62, 100], [180, 140]]);
  assert.deepEqual(r, { verhindert: 0, karte: null });
});

test('Antippen zeigt die Karte; ein anderer Graph löst sie ab', () => {
  const a = gewicht().kinder[0], b = gewicht().kinder[0];
  assert.match(text(wische(a, [[40, 80]]).karte), /92,0 kg/);
  wische(b, [[330, 80]]);
  assert.equal(document.body.klasse('abkarte').length, 1);
  assert.equal(a.klasse('abebene').length, 0);
});

test('Phasen stehen als Zusatzzeile in der Karte, ausgeblendet nicht', () => {
  S.state = stand();
  S.state.ereignisse = [{ id: 'e', von: '2027-01-03', bis: '2027-01-04', art: 'krank', name: 'Erkältung' }];
  const karte = () => text(wische(gewicht().kinder[0], [[36, 80]]).karte);
  assert.match(karte(), /Erkältung/);
  letzter.hoerer.pointercancel();
  S.state.einstellungen.phasenAnzeigen = false;
  assert.doesNotMatch(karte(), /Erkältung/);
});

test('Zielpfad steht mit in der Karte, ist aber kein Haltepunkt; eigene Texte und Zusätze', () => {
  const el = diagramm({ ablesen: { einheit: 'cm', stellen: 1 }, serien: [
    { name: 'Zielpfad', klasse: 'ct', wertAm: () => 97.34, punkte: [{ x: '2027-01-01', y: 98 }, { x: '2027-12-31', y: 90 }] },
    { name: 'Gemessen', klasse: 'c1', punkte: [{ x: '2027-01-10', y: 97, wertText: '97 genau', zusatz: 'vorläufig' }] }] });
  assert.match(text(wische(el.kinder[0], [[330, 50]]).karte), /10\.01\.(2027)?\|Zielpfad\|97,3 cm\|Gemessen\|97 genau \(vorläufig\)/);
});

test('VoiceOver: alle Datenpunkte mit Datum und Wert, neueste zuerst, aufklappbar', () => {
  const el = gewicht();
  const [knopf] = el.alle((k) => k.tag === 'button' && k.attrs.class === 'nurvorlesen');
  const [liste] = el.alle((k) => k.tag === 'ul');
  assert.match(knopf.outerHTML, /Alle Werte des Graphen \(2\)/);
  assert.equal(liste.kinder.length, 0);
  knopf.hoerer.click();
  assert.deepEqual(liste.kinder.map((k) => k.kinder[0].text.replace('2027', '')), ['Do, 14.01.: Tageswerte 91,2 kg, Schnitt 91,6 kg', 'Mo, 04.01.: Tageswerte 92,0 kg, Schnitt 92,0 kg']);
  knopf.hoerer.click();
  assert.equal(liste.kinder.length, 0);
});

test('Kleine Verlaufslinie: Wischen zeigt den Wert, Antippen bleibt dem Link überlassen', () => {
  const svg = funke([{ x: '2027-01-01', y: 90 }, { x: '2027-01-08', y: 89.5 }], 't', (y) => `${y} kg`);
  assert.equal(wische(svg, [[10, 20]]).karte, null);
  assert.match(text(wische(svg, [[10, 20], [110, 20]], { ende: false }).karte), /89\.5 kg/);
  svg.hoerer.pointerup({ clientX: 110, clientY: 320, timeStamp: 300 });
  let verhindert = 0;
  const klick = { preventDefault: () => { verhindert++; }, stopPropagation() {} };
  svg.hoerer.click(klick); svg.hoerer.click(klick);
  assert.equal(verhindert, 1); // nur der Klick direkt nach dem Wischen
});

test('Kombi-Graph: alle sichtbaren Reihen mit Einheit, Krafteinheiten der Woche', () => {
  const s = stand();
  for (let i = 1; i <= 28; i++) { const d = `2026-12-${String(i).padStart(2, '0')}`; s.tage[d] = { datum: d, gewicht_kg: 91, kcal: 2200, schritte: 8000 }; }
  s.messungen = [{ datum: '2026-12-13', bauch_cm: 98.5 }];
  s.trainings = [{ id: 'k', typ: 'kraft', datum: '2026-12-10', einheit: 'Kraft A', uebungen: [] }];
  S.state = s;
  const z = { von: '2026-12-01', bis: HEUTE };
  const r = trendReihen(s, z, HEUTE);
  const el = kombiGraph(r, ['gewicht', 'bauch', 'kcal', 'kraft'], z);
  const svg = el.kinder[0];
  const x = 36 + (12 / 27) * 268;
  assert.match(text(wische(svg, [[x - 20, 60], [x, 60]], { ende: false }).karte), /13\.12\.(2026)?\|Gewicht Ø 7 Tage\|91,0 kg\|Bauchumfang\|98,5 cm\|Kalorien Ø 7 Tage\|2\.200 kcal\|Krafteinheiten \(Woche\)\|1\|/);
  letzter.hoerer.pointercancel();
  const nurKraft = kombiGraph(r, ['kraft'], z).kinder[0];
  assert.match(text(wische(nurKraft, [[36, 30]]).karte), /01\.12\./); // Woche beginnt vor dem Zeitraum
  assert.doesNotMatch(document.body.outerHTML, /NaN|undefined/);
});

test('Tageskarte: Bauchumfang mit letzter und nächster Messung', () => {
  const s = stand();
  s.messungen = [{ datum: '2026-12-06', bauch_cm: 96.5 }, { datum: '2026-11-29', bauch_cm: 98.5 }, { datum: '2026-12-02', bauch_cm: 50, ungueltig: true }];
  const bauch = (d) => trendTag(s, d, HEUTE).find((z) => z.reihe === 'bauch');
  assert.deepEqual(bauch('2026-12-01'), { reihe: 'bauch', tag: 98.5, vom: '2026-11-29', naechste: { datum: '2026-12-06', wert: 96.5 } });
  assert.deepEqual([bauch('2026-12-06').vom, bauch('2026-12-06').naechste], [null, null]);
  assert.deepEqual([bauch('2026-11-20').tag, bauch('2026-11-20').naechste.datum], [null, '2026-11-29']);
  S.state = s;
  const z = { von: '2026-11-20', bis: '2026-12-10' };
  const el = kombiGraph(trendReihen(s, z, HEUTE), ['bauch'], z);
  wische(el.kinder[0], [[36 + (9 / 20) * 268, 60]]);
  assert.match(el.outerHTML, /nächste 06\.12\.: 96,5/);
});
