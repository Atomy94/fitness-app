// Modus pro Zeitraum: normal, minimal (Minimalversion) oder urlaub (Urlaubsmodus).
// Reine Logik ohne Bildschirm-Code (in Node testbar). Gespeichert in einstellungen.modi:
//   [{ art: 'minimal' | 'urlaub', von, bis, name, referenz_kg }]   (von/bis inklusive, bis = null: bis auf Weiteres)
// "normal" wird nicht gespeichert: Wo kein Zeitraum liegt, gilt normal. Zeiträume überschneiden sich nie.

import { plusTage, diffTage, de } from './datum.js';

export const MODUS_ARTEN = ['normal', 'minimal', 'urlaub'];
export const MODUS_NAMEN = { normal: 'Normal', minimal: 'Minimalversion', urlaub: 'Urlaubsmodus' };

/** Alle gespeicherten Zeiträume, nach Beginn sortiert. */
export function modusListe(einstellungen) {
  return [...((einstellungen && einstellungen.modi) || [])].sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : 0));
}

/** Zeitraum, der an diesem Tag gilt, oder null (= normal). */
export function modusAm(einstellungen, datum) {
  return modusListe(einstellungen).find((m) => m.von <= datum && (!m.bis || datum <= m.bis)) || null;
}

/** "normal" | "minimal" | "urlaub" */
export const modusArt = (einstellungen, datum) => (modusAm(einstellungen, datum) || { art: 'normal' }).art;

/** Anzeigename, z. B. "Urlaubsmodus Serbien" oder "Minimalversion". */
export const modusTitel = (m) => (m ? `${MODUS_NAMEN[m.art] || m.art}${m.name ? ` ${m.name}` : ''}` : MODUS_NAMEN.normal);

/** "31.12.2026 – 09.01.2027" bzw. "ab 07.12.2026" */
export const zeitraumText = (m) => (m.bis ? `${de(m.von)} – ${de(m.bis)}` : `ab ${de(m.von)}`);

/** Anzahl Tage eines Zeitraums (null bei offenem Ende). */
export const zeitraumTage = (m) => (m.bis ? diffTage(m.von, m.bis) + 1 : null);

const ueberlappt = (a, b) => a.von <= (b.bis || '9999-12-31') && b.von <= (a.bis || '9999-12-31');

/**
 * Trägt einen Modus ein. Wo er liegt, werden vorhandene Zeiträume ausgeschnitten (gekürzt, geteilt oder
 * entfernt), damit sich nichts überschneidet. art "normal" schneidet nur aus (beendet bzw. entfernt).
 * Ergebnis: { modi: neue Liste, betroffen: [{ alt, rest: [Zeiträume, die davon übrig bleiben] }] }
 */
export function modusEintragen(modi, neu) {
  const bereich = { von: neu.von, bis: neu.bis || null };
  const aus = [];
  const betroffen = [];
  for (const m of modi || []) {
    if (!ueberlappt(m, bereich)) { aus.push(m); continue; }
    const rest = [];
    if (m.von < bereich.von) rest.push({ ...m, bis: plusTage(bereich.von, -1) });
    if (bereich.bis && (!m.bis || m.bis > bereich.bis)) {
      const { referenz_kg, ...ohne } = m; // die Referenz gehört zum alten Beginn
      rest.push({ ...ohne, von: plusTage(bereich.bis, 1) });
    }
    aus.push(...rest);
    betroffen.push({ alt: m, rest });
  }
  if (neu.art && neu.art !== 'normal') {
    const eintrag = { art: neu.art, von: bereich.von, bis: bereich.bis };
    if (neu.name) eintrag.name = neu.name;
    aus.push(eintrag);
  }
  return { modi: aus.sort((a, b) => (a.von < b.von ? -1 : 1)), betroffen };
}

/** Beendet einen Zeitraum mit dem letzten Tag `letzterTag` (davor begonnen: entfernt). */
export function modusBeenden(modi, m, letzterTag) {
  return (modi || []).flatMap((x) => {
    if (x !== m) return [x];
    if (letzterTag < x.von) return [];
    return [{ ...x, bis: letzterTag }];
  });
}

/**
 * Möglichkeiten zum Beenden eines Zeitraums am Tag `heute`:
 *   [{ wahl: 'gestern' | 'heute' | 'entfernen', text, bis }]  (bis = neuer letzter Tag; null = Zeitraum entfernen)
 * Begonnen vor heute: gestern oder heute als letzter Tag. Beginnt heute: entfernen oder nur heute. Liegt in der Zukunft: entfernen.
 */
export function beendenOptionen(m, heute) {
  if (m.von > heute) return [{ wahl: 'entfernen', text: 'Zeitraum entfernen (hat noch nicht begonnen)', bis: null }];
  const aus = [];
  if (m.von < heute) aus.push({ wahl: 'gestern', text: 'Gestern war der letzte Tag', bis: plusTage(heute, -1) });
  else aus.push({ wahl: 'entfernen', text: 'Ganz entfernen (gilt auch heute nicht)', bis: null });
  if (m.bis !== heute) aus.push({ wahl: 'heute', text: 'Heute ist der letzte Tag', bis: heute });
  return aus;
}

/** Prüft einen Zeitraum; liefert eine Fehlermeldung oder null. */
export function modusFehler({ art, von, bis }) {
  if (!MODUS_ARTEN.includes(art)) return `Art muss einer von ${MODUS_ARTEN.join(', ')} sein.`;
  if (bis && bis < von) return `Das Ende (${de(bis)}) liegt vor dem Beginn (${de(von)}).`;
  if (art === 'urlaub' && !bis) return 'Ein Urlaubsmodus braucht ein Enddatum ("bis").';
  return null;
}

/** Zeiträume aus der früheren Minimalversion (einstellungen.minimal.zeitraeume) als Modi. */
export function modiAusMinimal(minimal) {
  return ((minimal && minimal.zeitraeume) || []).filter((z) => z && z.von).map((z) => ({ art: 'minimal', von: z.von, bis: z.bis || null }));
}
