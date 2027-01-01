// Zahlen im deutschen Format lesen und ausgeben.

/**
 * Liest eine Eingabe wie "93,4", "93.4", "2.100" oder "2.100,5".
 * Gibt null zurück, wenn das Feld leer oder keine Zahl ist.
 */
export function parseZahl(eingabe) {
  if (typeof eingabe === 'number') return Number.isFinite(eingabe) ? eingabe : null;
  if (typeof eingabe !== 'string') return null;
  let s = eingabe.trim().replace(/\s/g, '');
  if (s === '') return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.'); // Punkt = Tausender, Komma = Dezimal
  } else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ''); // "2.100" = zweitausendeinhundert, aber "0.125" bleibt ein Achtel
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

/** Zahl mit festen/maximalen Nachkommastellen im deutschen Format, "–" bei fehlendem Wert. */
export function fmt(n, stellen = 0, fest = false) {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: fest ? stellen : 0,
    maximumFractionDigits: stellen,
  }).format(n);
}

/** Für Eingabefelder: Komma als Dezimaltrenner, kein Tausenderpunkt, leer bei fehlendem Wert. */
export function fmtEingabe(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  return String(n).replace('.', ',');
}

/** Sekunden als "28:30" bzw. ab einer Stunde "1:02:05"; '' ohne Wert. */
export function zeitText(sek) {
  if (typeof sek !== 'number' || !Number.isFinite(sek)) return '';
  const s = Math.round(sek), zwei = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${zwei(Math.floor(s / 60) % 60)}:${zwei(s % 60)}` : `${Math.floor(s / 60)}:${zwei(s % 60)}`;
}

/** "28:30" oder "1:02:05" → Sekunden, sonst null. */
export function leseZeit(text) {
  const m = String(text).trim().match(/^(?:(\d{1,2}):(?=\d\d:))?(\d{1,2}):([0-5]\d)$/);
  if (!m || (m[1] && Number(m[2]) > 59)) return null;
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** Getippte Ziffern füllen die Zeit von rechts ("2830" → "28:30"): Die Zahlentastatur des iPhones hat keinen Doppelpunkt. */
export function zeitEingabe(text) {
  const z = String(text).replace(/\D/g, '').replace(/^0+/, '').slice(0, 6);
  if (!z) return '';
  const p = z.padStart(3, '0'), vorn = p.slice(0, -2);
  return `${vorn.length > 2 ? `${vorn.slice(0, -2)}:${vorn.slice(-2)}` : vorn}:${p.slice(-2)}`;
}

export function runde(n, stellen = 1) {
  if (n === null || n === undefined) return null;
  const f = 10 ** stellen;
  return Math.round(n * f) / f;
}
