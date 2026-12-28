// Beispiel-Graphen mit allen Darstellungsarten, die es vor 1.39 gab (für den Test „bestehende Graphen unverändert“).
const p = (l) => l.map(([x, y, extra]) => ({ x, y, ...extra }));
export const BEISPIELE = [
  { stellen: 1, serien: [
    { name: 'Tageswerte', klasse: 'cg', linie: false, radius: 2.5, punkte: p([['2026-11-09', 95], ['2026-11-12', 94.4], ['2026-11-20', 94]]) },
    { name: '7-Tage-Schnitt', klasse: 'c1', punkteZeigen: false, dick: 3, punkte: p([['2026-11-09', 95], ['2026-11-20', 94.2]]) }] },
  { stellen: 0, baender: [{ von: null, bis: 92 }], hLinien: [{ y: 92, text: 'Ziel 92 cm', name: 'Ziel' }], serien: [
    { name: 'Zielpfad', klasse: 'ct', strich: '3 4', punkteZeigen: false, dick: 1.5, punkte: p([['2026-11-09', 102], ['2027-05-31', 92]]) },
    { name: 'Gemessen', klasse: 'c1', dick: 3, radius: 4, punkte: p([['2026-11-15', 101], ['2026-11-22', 100.5]]) }] },
  { yMin: 0, yMax: 100, hoehe: 210, einheit: '%', hinweis: 'läuft', xMarken: [{ x: '2026-11-09', text: 'KW 46' }, { x: '2026-11-16', text: 'KW 47' }], serien: [
    { name: 'Training', klasse: 'c2', form: 'quadrat', punkte: p([['2026-11-09', 50], ['2026-11-16', 100, { vorlaeufig: true }]]) },
    { name: 'Schritte', klasse: 'c3', form: 'raute', punkte: p([['2026-11-09', 20], ['2026-11-16', null]]) }] },
  { yMin: -0.3, yMax: 2.3, yTexte: [{ y: 0, text: 'grün' }, { y: 2, text: 'ohne' }], serien: [{ klasse: 'c2', radius: 4, stufen: true, punkte: p([['2026-11-09', 0, { text: '8/8' }], ['2026-11-16', 2, { text: '5' }]]) }] },
];
