// Mitgelieferte Übungsfotos: Quelle Free Exercise DB (Public Domain), https://github.com/yuhonas/free-exercise-db
// Zuordnung vom Nutzer am 29.12.2026 freigegeben. Neue Fotos: Datei in bilder/uebungen/, hier und in sw.js (BILDER) eintragen.
// Bewusst ohne Foto: Hollow Hold und Hampelmänner (kein Foto in der Datenbank), Rudern mit Band (nur ein Kabelzug im Sitzen).

import { infoMitNamen, uebungsinfo, neueUebungsinfo } from './uebungsinfo.js';

export const BILD_QUELLE = 'Free Exercise DB';

// [Übung, Varianten mit derselben Info, Dateiname ohne Nummer, Anzahl Fotos]; Kommentar: Eintrag der Datenbank
const ZUORDNUNG = [
  ['Liegestütze', ['Liegestütze (Studio)'], 'liegestuetze', 2], // Pushups
  ['Liegestütze Füße erhöht', ['Liegestütze Füße erhöht mit Pause'], 'liegestuetze-fuesse-erhoeht', 2], // Push-Ups_With_Feet_Elevated
  ['Einarmiges Rudern Kettlebell', ['Einarmiges Rudern Kettlebell mit Halten'], 'rudern-kettlebell', 2], // One-Arm_Kettlebell_Row
  ['Einarmiges Kurzhantelrudern', ['Einarmiges Kurzhantelrudern mit Halten', 'Einarmiges Rudern'], 'rudern-kurzhantel', 2], // One-Arm_Dumbbell_Row
  ['Bulgarian Split Squat', [], 'bulgarian-split-squat', 2], // Split_Squat_with_Dumbbells
  ['Schulterdrücken Kurzhanteln', [], 'schulterdruecken-stehend', 2], // Standing_Dumbbell_Press
  ['Einarmiges Schulterdrücken', [], 'schulterdruecken-einarmig', 2], // Dumbbell_One-Arm_Shoulder_Press
  ['Kurzhantel-Schulterdrücken sitzend', [], 'schulterdruecken-sitzend', 2], // Dumbbell_Shoulder_Press
  ['Goblet Squat', [], 'goblet-squat', 2], // Goblet_Squat
  ['Anderthalb-Goblet-Squat', [], 'goblet-squat', 2], // Goblet_Squat
  ['Einbeiniges Kreuzheben Kettlebell', ['Einbeiniges Kreuzheben Kettlebell mit Pause', 'Einbeiniges Kreuzheben'], 'kreuzheben-einbeinig', 2], // Kettlebell_One-Legged_Deadlift
  ['Seitstütz', [], 'seitstuetz', 2], // Side_Bridge
  ['Seitstütz mit Beinheben', [], 'seitstuetz', 2], // Side_Bridge
  ['Russian kettlebell swings', [], 'kettlebell-swing', 2], // One-Arm_Kettlebell_Swings
  ['Unterarmstütz', [], 'unterarmstuetz', 1], // Plank
  ['Unterarmstütz mit Armheben', [], 'unterarmstuetz', 1], // Plank
  ['Klimmzüge mit Band', [], 'klimmzuege-band', 2], // Band_Assisted_Pull-Up
  ['Dips', ['Dips ohne Band'], 'dips', 2], // Parallel_Bar_Dip
  ['Hüftbeuger-Dehnung im Halbkniestand', [], 'hueftbeuger-dehnung', 2], // Kneeling_Hip_Flexor
  ['Glute Bridge', [], 'glute-bridge', 2], // Butt_Lift_Bridge
  ['Glute Bridge einbeinig', [], 'glute-bridge-einbeinig', 2], // Single_Leg_Glute_Bridge
  ['Dead Bug', [], 'dead-bug', 2], // Dead_Bug
  ['Beinpresse', [], 'beinpresse', 2], // Leg_Press
  ['Kurzhantel-Bankdrücken', [], 'bankdruecken-kurzhantel', 2], // Dumbbell_Bench_Press
  ['Schrägbankdrücken Kurzhanteln', [], 'schraegbankdruecken-kurzhantel', 2], // Incline_Dumbbell_Press
  ['Latzug', [], 'latzug', 2], // Wide-Grip_Lat_Pulldown
  ['Kabelrudern sitzend', [], 'kabelrudern-sitzend', 2], // Seated_Cable_Rows
  ['Seitheben', [], 'seitheben', 2], // Side_Lateral_Raise
  ['Rumänisches Kreuzheben Kurzhanteln', [], 'kreuzheben-kurzhantel', 2], // Stiff-Legged_Dumbbell_Deadlift
  ['Kreuzheben gestreckt', [], 'kreuzheben-kurzhantel', 2], // Stiff-Legged_Dumbbell_Deadlift
  ['Beinbeuger Maschine', [], 'beinbeuger-liegend', 2], // Lying_Leg_Curls
  ['Hängendes Knieheben', [], 'knieheben-haengend', 2], // Hanging_Leg_Raise
  ['Kniebeuge mit Band', [], 'kniebeuge-band', 2], // Squats_-_With_Bands
  ['Schulterdrücken mit Band', [], 'schulterdruecken-band', 2], // Shoulder_Press_-_With_Bands
  ['Rumänisches Kreuzheben mit Band', [], 'kreuzheben-band', 2], // Band_Good_Morning
  ['Pallof Press (Türanker)', [], 'pallof-press', 2], // Pallof_Press
  ['Ausfallschritt rückwärts', [], 'ausfallschritt-rueckwaerts', 2], // Dumbbell_Rear_Lunge
  ['Rudern Langhantel', [], 'rudern-langhantel', 2], // Bent_Over_Barbell_Row
  ['Laufband Aufwärmen', [], 'laufband-gehen', 2], // Walking_Treadmill
];

export const UEBUNGSBILDER = ZUORDNUNG.map(([name, aliase, datei, anzahl]) => ({
  name, aliase, bilder: Array.from({ length: anzahl }, (_, i) => `bilder/uebungen/${datei}-${i + 1}.webp`),
}));

/**
 * Trägt die mitgelieferten Fotos in die Übungsinfos ein (bei jedem Laden, beliebig oft wiederholbar).
 * Vorhandene Fotos, Tipps und Muskeln bleiben. Per Import geleerte Fotos (`ohne_bilder`) kommen nicht zurück.
 */
export function bilderEintragen(state) {
  const fuelle = (info, bilder) => { if (!info.bilder.length && !info.ohne_bilder) Object.assign(info, { bilder: [...bilder], quelle_bild: BILD_QUELLE }); };
  for (const { name, aliase, bilder } of UEBUNGSBILDER) {
    let info = infoMitNamen(state, name);
    if (!info && !uebungsinfo(state, name)) {
      info = { ...neueUebungsinfo(name), id: `bild-${bilder[0].slice('bilder/uebungen/'.length, -'-1.webp'.length)}-${name.length}` };
      state.uebungsinfos.push(info);
    }
    if (info) fuelle(info, bilder);
    for (const a of aliase) {
      const eigene = infoMitNamen(state, a);
      if (eigene) fuelle(eigene, bilder);
      else if (info && !uebungsinfo(state, a)) info.aliase.push(a);
    }
  }
}
