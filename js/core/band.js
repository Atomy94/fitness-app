// Widerstandsbänder (z. B. Klimmzüge mit Band). Reine Logik (in Node testbar).
// Die Reihenfolge steht in den Daten (einstellungen.baender), von der stärksten Hilfe zur schwächsten;
// der letzte Eintrag ("ohne") ist das Ziel. Steigern heißt hier: nächstes, schwächeres Band.

export const BAENDER_START = ['grün', 'blau', 'schwarz', 'rot', 'ohne'];

/** Band-Reihenfolge aus den Einstellungen (stärkste Hilfe zuerst). */
export const bandReihe = (einstellungen) => (einstellungen && Array.isArray(einstellungen.baender) && einstellungen.baender.length ? einstellungen.baender : BAENDER_START);

const gleich = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Stufe eines Bandes (0 = stärkste Hilfe, höher = weniger Hilfe = besser), -1 wenn unbekannt. */
export const bandStufe = (reihe, band) => reihe.findIndex((b) => gleich(b, band));

/** Nächstes, schwächeres Band oder null (schon am Ziel oder unbekannt). */
export function naechstesBand(reihe, band) {
  const i = bandStufe(reihe, band);
  return i < 0 || i >= reihe.length - 1 ? null : reihe[i + 1];
}

/** Hat eine Übung Bänder? (Plan-Feld band oder Sätze mit band) */
export const istBandUebung = (planUebung, saetze = []) => !!(planUebung && planUebung.band) || saetze.some((s) => s.band);

/** Wiederholungsbereich aus "6-10" (sonst null). */
const bereich = (wdh) => { const m = String(wdh || '').match(/(\d+)(?:\s*[-–]\s*(\d+))?/); return m ? { min: +m[1], max: +(m[2] || m[1]) } : null; };

/**
 * Steigerung mit Band: Haben beim letzten Mal alle Sätze mit demselben Band die obere Wiederholungszahl erreicht,
 * wird das nächste, schwächere Band vorgeschlagen. Liefert { text, band } oder null.
 */
export function bandSteigerung(planUebung, saetze, reihe) {
  const b = bereich(planUebung && planUebung.wdh);
  if (!b || !saetze || !saetze.length) return null;
  const band = saetze[0].band;
  if (!band || !saetze.every((s) => gleich(s.band, band) && (s.wdh || 0) >= b.max)) return null;
  const naechstes = naechstesBand(reihe, band);
  if (!naechstes) return gleich(band, reihe.at(-1)) ? { text: 'Alle Sätze oben – ohne Band geschafft. Ziel erreicht.', band } : null;
  return { text: gleich(naechstes, reihe.at(-1)) ? 'Alle Sätze oben → heute ohne Band versuchen (Ziel).' : `Alle Sätze oben → heute das nächste Band: ${naechstes}.`, band: naechstes };
}

/** Band je Satz für eine neue Einheit: aus der letzten Einheit (gleicher Satz, sonst letzter Satz), sonst aus dem Plan. */
export function bandVorbelegung(planUebung, letzteSaetze, i) {
  const l = letzteSaetze && letzteSaetze.length ? letzteSaetze[Math.min(i, letzteSaetze.length - 1)] : null;
  return (l && l.band) || (planUebung && planUebung.band) || '';
}

/**
 * Verlauf für das Diagramm: je Einheit die beste Stufe (am wenigsten Hilfe) und die Wiederholungen der Sätze mit diesem Band.
 * eintraege: aus uebungsVerlaeufe(). → [{ datum, stufe, band, wdh: [..] }] (nur Einheiten mit bekanntem Band)
 */
export function bandVerlauf(eintraege, reihe) {
  const aus = [];
  for (const e of eintraege) {
    const mit = (e.saetze || []).filter((s) => bandStufe(reihe, s.band) >= 0);
    if (!mit.length) continue;
    const stufe = Math.max(...mit.map((s) => bandStufe(reihe, s.band)));
    const besten = mit.filter((s) => bandStufe(reihe, s.band) === stufe);
    aus.push({ datum: e.datum, stufe, band: reihe[stufe], wdh: besten.map((s) => s.wdh ?? 0) });
  }
  return aus;
}
