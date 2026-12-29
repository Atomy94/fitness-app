// Startwerte für den Kraft-Index: Übungsfamilien, Vergleichsgruppen, Varianten- und Bandfaktoren.
// Werden einmalig in die DATEN übernommen (einstellungen.kraftIndex) und dort gepflegt (Mehr → Trainingsplan und Einheiten → Kraft-Index).
//
// Übung: { name, familie (null = zählt nicht), gruppe, faktor, doppelt, band }
//   gruppe   Nur Übungen derselben Gruppe werden direkt verglichen (80 kg Beinpresse sind nicht 20 kg Goblet Squat).
//   doppelt  Gewicht zählt doppelt (eine Hantel, einarmig gedrückt)
//   band     Leistung hängt vom Band ab; Sätze ohne eingetragenes Band zählen nicht

export function standardKraftIndex() {
  const l = [];
  const u = (familie, gruppe, ...liste) => { for (const [name, faktor = 1, extra = {}] of liste) l.push({ name, familie, gruppe, faktor, ...extra }); };
  u('Drücken horizontal', 'Liegestütze', ['Liegestütze'], ['Liegestütze (Studio)'], ['Liegestütze Füße erhöht', 1.2], ['Liegestütze Füße erhöht mit Pause', 1.32]);
  u('Drücken horizontal', 'Dips', ['Dips', 1, { band: true }], ['Dips ohne Band', 1.6]);
  u('Drücken horizontal', 'Bankdrücken', ['Kurzhantel-Bankdrücken'], ['Schrägbankdrücken Kurzhanteln', 1.15]);
  u('Ziehen', 'Einarmiges Rudern', ['Einarmiges Rudern'], ['Einarmiges Kurzhantelrudern'], ['Einarmiges Kurzhantelrudern mit Halten', 1.1], ['Einarmiges Rudern Kettlebell'], ['Einarmiges Rudern Kettlebell mit Halten', 1.1]);
  u('Ziehen', 'Klimmzüge', ['Klimmzüge mit Band', 1, { band: true }], ['Klimmzüge', 1.6]);
  u('Ziehen', 'Latzug', ['Latzug']);
  u('Ziehen', 'Kabelrudern', ['Kabelrudern sitzend']);
  u('Ziehen', 'Rudern Langhantel', ['Rudern Langhantel'], ['Rudern vorgebeugt']);
  u('Ziehen', 'Rudern mit Band', ['Rudern mit Band (Türanker)']);
  u('Beine einbeinig', 'Ausfallschritt', ['Ausfallschritt rückwärts'], ['Bulgarian Split Squat', 1.15]);
  u('Beine beidbeinig', 'Goblet Squat', ['Goblet Squat'], ['Anderthalb-Goblet-Squat', 1.15]);
  u('Beine beidbeinig', 'Beinpresse', ['Beinpresse']);
  u('Beine beidbeinig', 'Kniebeuge mit Band', ['Kniebeuge mit Band']);
  u('Hüfte', 'Kreuzheben', ['Kreuzheben gestreckt'], ['Rumänisches Kreuzheben Kurzhanteln'], ['Einbeiniges Kreuzheben', 1.15], ['Einbeiniges Kreuzheben Kettlebell', 1.15], ['Einbeiniges Kreuzheben Kettlebell mit Pause', 1.27]);
  u('Hüfte', 'Kettlebell Swings', ['Russian kettlebell swings']);
  u('Hüfte', 'Glute Bridge', ['Glute Bridge'], ['Glute Bridge einbeinig', 1.15]);
  u('Hüfte', 'Beinbeuger Maschine', ['Beinbeuger Maschine']);
  u('Hüfte', 'Kreuzheben mit Band', ['Rumänisches Kreuzheben mit Band']);
  u('Schulter', 'Schulterdrücken', ['Schulterdrücken'], ['Schulterdrücken Kurzhanteln'], ['Kurzhantel-Schulterdrücken sitzend'], ['Einarmiges Schulterdrücken', 1.15, { doppelt: true }]);
  u('Schulter', 'Seitheben', ['Seitheben']);
  u('Schulter', 'Schulterdrücken mit Band', ['Schulterdrücken mit Band']);
  u('Rumpf', 'Unterarmstütz', ['Unterarmstütz'], ['Unterarmstütz mit Armheben', 1.15]);
  u('Rumpf', 'Seitstütz', ['Seitstütz'], ['Seitstütz mit Beinheben', 1.15]);
  u('Rumpf', 'Hollow Hold', ['Hollow Hold']);
  u('Rumpf', 'Dead Bug', ['Dead Bug']);
  u('Rumpf', 'Hängendes Knieheben', ['Hängendes Knieheben']);
  u('Rumpf', 'Pallof Press', ['Pallof Press (Türanker)']);
  u(null, null, ['Hüftbeuger-Dehnung im Halbkniestand'], ['Hampelmänner'], ['Laufband Aufwärmen']);
  return {
    familien: ['Drücken horizontal', 'Ziehen', 'Beine einbeinig', 'Beine beidbeinig', 'Hüfte', 'Schulter', 'Rumpf'],
    uebungen: l,
    bandFaktoren: { grün: 1, blau: 1.15, schwarz: 1.3, rot: 1.45, ohne: 1.6 }, // schwächeres Band = höherer Faktor
  };
}
