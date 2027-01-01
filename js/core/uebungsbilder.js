// Mitgelieferte Übungsbilder (Zuordnung Übung → Dateien) und ihr Eintrag in die Übungsinfos.
// Eigene Illustrationen (seit 1.51, Eigentum des Nutzers): EIN Bild, Start und Ende nebeneinander, Beschriftung im Bild.
// Ausnahme `einzeln`: nur eine Figur in der Mitte, ohne Beschriftung.
// Neues Bild: Datei in bilder/uebungen/eigene/, hier eintragen, npm run mini (Vorschaubild), beide Dateien in sw.js (BILDER).

import { infoMitNamen, uebungsinfo, neueUebungsinfo } from './uebungsinfo.js';

export const QUELLE_EIGEN = 'eigene Illustration';
const ORDNER = 'bilder/uebungen/';
const EIGENE = `${ORDNER}eigene/`;

// [Übung, andere Namen mit demselben Bild, Dateiname, 'einzeln' (nur eine Figur)]
const ILLUSTRATIONEN = [
  ['Bulgarian Split Squat', [], 'bulgarian-split-squat'],
  ['Einarmiges Kurzhantelrudern', ['Einarmiges Kurzhantelrudern mit Halten', 'Einarmiges Rudern'], 'kurzhantelrudern-einarmig'],
  ['Einarmiges Rudern Kettlebell', ['Einarmiges Rudern Kettlebell mit Halten'], 'rudern-kettlebell-einarmig'],
  ['Liegestütze Füße erhöht', ['Liegestütze Füße erhöht mit Pause'], 'liegestuetze-fuesse-erhoeht'],
  ['Liegestütze', ['Liegestütze (Studio)'], 'liegestuetze'],
  ['Schulterdrücken Kurzhanteln', ['Schulterdrücken'], 'schulterdruecken-kurzhanteln'],
  ['Einarmiges Schulterdrücken', [], 'schulterdruecken-einarmig'],
  ['Goblet Squat', ['Anderthalb-Goblet-Squat'], 'goblet-squat'],
  ['Hollow Hold', [], 'hollow-hold'],
  ['Russian kettlebell swings', [], 'kettlebell-swings'],
  ['Einbeiniges Kreuzheben Kettlebell', ['Einbeiniges Kreuzheben Kettlebell mit Pause', 'Einbeiniges Kreuzheben'], 'kreuzheben-einbeinig-kettlebell'],
  ['Seitstütz mit Beinheben', [], 'seitstuetz-beinheben'],
  ['Unterarmstütz', ['Unterarmstütz mit Armheben'], 'unterarmstuetz'],
  ['Hüftbeuger-Dehnung im Halbkniestand', [], 'hueftbeuger-dehnung'],
  ['Glute Bridge', ['Glute Bridge einbeinig'], 'glute-bridge'],
  ['Dead Bug', [], 'dead-bug'],
  ['Kniebeuge mit Band', [], 'kniebeuge-band'],
  ['Rudern mit Band (Türanker)', [], 'rudern-band'],
  ['Schulterdrücken mit Band', [], 'schulterdruecken-band'],
  ['Rumänisches Kreuzheben mit Band', [], 'rdl-band'],
  ['Pallof Press (Türanker)', [], 'pallof-press'],
  ['Beinpresse', [], 'beinpresse'],
  ['Kurzhantel-Bankdrücken', [], 'bankdruecken-kurzhanteln'],
  ['Latzug', [], 'latzug'],
  ['Kurzhantel-Schulterdrücken sitzend', [], 'schulterdruecken-sitzend'],
  ['Rumänisches Kreuzheben Kurzhanteln', [], 'rdl-kurzhanteln'],
  ['Seitheben', [], 'seitheben'],
  ['Klimmzüge mit Band', [], 'klimmzuege-band'],
  ['Schrägbankdrücken Kurzhanteln', [], 'schraegbankdruecken'],
  ['Kabelrudern sitzend', [], 'kabelrudern'],
  ['Beinbeuger Maschine', [], 'beinbeuger-maschine'],
  ['Dips', ['Dips ohne Band'], 'dips'],
  ['Hängendes Knieheben', [], 'haengendes-knieheben'],
  ['Ausfallschritt rückwärts', [], 'ausfallschritt-rueckwaerts'],
  ['Seitstütz', [], 'seitstuetz'],
  ['Kreuzheben gestreckt', [], 'kreuzheben-gestreckt'],
  ['Rudern Langhantel', ['Rudern vorgebeugt'], 'rudern-langhantel'],
  ['Laufband Aufwärmen', [], 'laufband-gehen', 'einzeln'],
  ['Hampelmänner', [], 'hampelmaenner'],
];

export const UEBUNGSBILDER = ILLUSTRATIONEN.map(([name, aliase, datei, art]) => ({ name, aliase, datei, einzeln: art === 'einzeln', bilder: [`${EIGENE}${datei}.webp`] }));
const VORHANDEN = new Set(UEBUNGSBILDER.flatMap((x) => x.bilder));

/** Vorschaubild der End-Pose zu einem mitgelieferten Bild (erzeugt von tools/make-mini.mjs). */
const miniPfad = (pfad) => `${ORDNER}mini/${pfad.split('/').pop()}`;
export const VORSCHAUBILDER = UEBUNGSBILDER.map((x) => miniPfad(x.bilder.at(-1)));

/** Vorschaubild einer Übung für die Trainingsübersicht oder null (dann zeigt die App das Symbol). */
export function vorschaubild(state, name) {
  const pfad = (uebungsinfo(state, name)?.bilder || []).at(-1);
  const mini = pfad && VORHANDEN.has(pfad) ? miniPfad(pfad) : null;
  return VORSCHAUBILDER.includes(mini) ? mini : null;
}

/** Zeigt dieses Bild Start und Ende schon nebeneinander? */
export const zeigtStartUndEnde = (pfad) => UEBUNGSBILDER.some((x) => !x.einzeln && x.bilder.includes(pfad));

/** Nur automatisch angelegt, noch ohne Texte oder eigene Angaben: darf in die Hauptübung übergehen. */
const unberuehrt = (i) => String(i.id).startsWith('bild-') && !i.ohne_bilder && !i.aliase.length && !i.muskeln_haupt.length && !i.muskeln_hilf.length && !i.tipps.length && !i.fehler;

/**
 * Trägt die mitgelieferten Bilder in die Übungsinfos ein (bei jedem Laden, beliebig oft wiederholbar).
 * Bilder, die es in der App nicht mehr gibt (z. B. die Fotos bis 1.65), fallen weg und werden durch die Illustration ersetzt.
 * Tipps und Muskeln bleiben. Per Import geleerte Bilder (`ohne_bilder`) kommen nicht zurück.
 */
export function bilderEintragen(state) {
  for (const i of state.uebungsinfos) {
    const da = i.bilder.filter((b) => !b.startsWith(ORDNER) || VORHANDEN.has(b));
    if (da.length !== i.bilder.length) Object.assign(i, { bilder: da, ...(da.length ? {} : { quelle_bild: '' }) });
  }
  for (const { name, aliase, datei, bilder } of UEBUNGSBILDER) {
    const fuelle = (info) => {
      if (!info.bilder.length && !info.ohne_bilder) Object.assign(info, { bilder: [...bilder], quelle_bild: QUELLE_EIGEN });
    };
    let info = infoMitNamen(state, name);
    if (!info && !uebungsinfo(state, name)) {
      info = { ...neueUebungsinfo(name), id: `bild-${datei}-${name.length}` };
      state.uebungsinfos.push(info);
    }
    if (info) fuelle(info);
    for (const a of aliase) {
      const eigene = infoMitNamen(state, a);
      if (eigene && !(info && unberuehrt(eigene))) { fuelle(eigene); continue; }
      if (eigene) state.uebungsinfos.splice(state.uebungsinfos.indexOf(eigene), 1);
      if (info && !uebungsinfo(state, a)) info.aliase.push(a);
    }
  }
}
