// Erzeugt die Vorschaubilder der Trainingsübersicht: bilder/uebungen/mini/ (192 × 192, WebP, gleicher Dateiname).
// Einmalig auf dem Computer, nicht in der App. Vorher: npm install --no-save --no-package-lock sharp   Dann: npm run mini
// Illustrationen: Figur der End-Pose (rechte Hälfte) als zusammenhängende Flächen suchen, alles andere
// (Beschriftung „Start“/„End“, Reste der Start-Pose) wird weiß. Fotos: fester Ausschnitt um die Person.

import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ORDNER = fileURLToPath(new URL('../bilder/uebungen/', import.meta.url));
const GROESSE = 192, SCHWELLE = 25, RAND = 0.04, LIEGEND = 1.8, TEXTZONE = 0.09;
// Liegende Übungen: Kantenlänge als Anteil der Figurbreite, Mitte des Ausschnitts (0 = linker Rand, 1 = rechter Rand der Figur)
const ENG = { kante: 0.66, mitte: null };
const AUSSCHNITT = {
  'glute-bridge': { kante: 0.86, mitte: 0.43 },
  'seitstuetz': { kante: 0.74, mitte: 1 },
  'seitstuetz-beinheben': { kante: 0.86, mitte: 1 },
  'unterarmstuetz': { mitte: 1 },
};
// Fotos (nur die End-Pose, Datei -2): [links, oben, Kante]
const FOTOS = {
  'kreuzheben-kurzhantel-2': [195, 90, 260],
  'laufband-gehen-2': [110, 0, 400],
  'rudern-langhantel-2': [140, 10, 380],
};

/** Zusammenhängende Flächen der Maske (Lücken bis 2 px gelten als verbunden). */
function flaechen(maske, b, h) {
  const nr = new Int32Array(b * h), liste = [];
  for (let s = 0; s < b * h; s++) {
    if (!maske[s] || nr[s]) continue;
    const f = { nr: liste.length + 1, n: 0, x0: b, x1: 0, y0: h, y1: 0, sx: 0 };
    const stapel = [s];
    nr[s] = f.nr;
    while (stapel.length) {
      const p = stapel.pop(), x = p % b, y = (p - x) / b;
      f.n++; f.sx += x;
      f.x0 = Math.min(f.x0, x); f.x1 = Math.max(f.x1, x); f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const u = x + dx, v = y + dy, q = v * b + u;
        if (u >= 0 && v >= 0 && u < b && v < h && maske[q] && !nr[q]) { nr[q] = f.nr; stapel.push(q); }
      }
    }
    liste.push(f);
  }
  return { nr, liste };
}

async function illustration(datei) {
  const name = datei.replace('.webp', '');
  const { data, info: { width: b, height: h } } = await sharp(`${ORDNER}eigene/${datei}`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const maske = new Uint8Array(b * h);
  for (let i = 0; i < b * h; i++) maske[i] = 255 - Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) > SCHWELLE ? 1 : 0;
  // Der unterste Streifen gehört der Beschriftung (sie beginnt bei 91 %; 12 % würden Füße und Hände treffen)
  const unten = Math.floor(h * (1 - TEXTZONE)) * b;
  maske.fill(0, unten);
  data.fill(255, unten * 3);
  const { nr, liste } = flaechen(maske, b, h);
  // Schrift: kleine, flache Fläche. Reste der Start-Pose: Schwerpunkt links der Mitte.
  const schrift = (f) => f.y1 - f.y0 < 24 && f.x1 - f.x0 < 60;
  const behalten = liste.filter((f) => !schrift(f) && f.n > 60 && f.sx / f.n > b / 2);
  const verbunden = behalten.filter((f) => f.x0 < b / 2 - 60);
  const ids = new Set(behalten.map((f) => f.nr));
  const x0 = Math.min(...behalten.map((f) => f.x0)), x1 = Math.max(...behalten.map((f) => f.x1));
  const y0 = Math.min(...behalten.map((f) => f.y0)), y1 = Math.max(...behalten.map((f) => f.y1));
  const fb = x1 - x0 + 1, fh = y1 - y0 + 1;
  // Start-Pose und alles unter der Figur samt weichem Rand weiß übermalen; kleine Flecken im Schatten bleiben
  const weg = liste.filter((f) => !ids.has(f.nr) && (f.sx / f.n <= b / 2 || f.y0 > y1));
  for (const f of weg) {
    for (let y = Math.max(0, f.y0 - 4); y <= Math.min(h - 1, f.y1 + 4); y++) for (let x = Math.max(0, f.x0 - 4); x <= Math.min(b - 1, f.x1 + 4); x++) {
      if (!ids.has(nr[y * b + x])) data.fill(255, (y * b + x) * 3, (y * b + x) * 3 + 3);
    }
  }
  let kante = Math.max(fb, fh) * (1 + 2 * RAND), mx = x0 + fb / 2;
  const my = y0 + fh / 2;
  const liegend = fb / fh > LIEGEND;
  if (liegend) {
    const a = { ...ENG, ...AUSSCHNITT[name] };
    // Ohne feste Angabe: Mitte der rot markierten Muskeln
    let rot = 0, sx = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * b + x) * 3; if (data[i] - data[i + 1] > 50) { rot++; sx += x; } }
    kante = Math.max(fb * a.kante, fh * (1 + 2 * RAND));
    mx = a.mitte != null ? x0 + fb * a.mitte : rot ? sx / rot : mx;
    mx = Math.min(x1 + fb * RAND - kante / 2, Math.max(x0 - fb * RAND + kante / 2, mx));
  }
  kante = Math.round(kante);
  const links = Math.round(mx - kante / 2), oben = Math.round(my - kante / 2);
  const rund = kante; // genug Weiß ringsum, damit der Ausschnitt nie aus dem Bild läuft
  const gross = await sharp(data, { raw: { width: b, height: h, channels: 3 } }).extend({ top: rund, bottom: rund, left: rund, right: rund, background: '#fff' }).png().toBuffer();
  return {
    bild: sharp(gross).extract({ left: links + rund, top: oben + rund, width: kante, height: kante }).linear(255 / 243, 0), // leicht grauer Grund wird weiß
    text: `${name}: Figur ${fb} × ${fh}${liegend ? ', enger Ausschnitt' : ''}, Ausschnitt ${kante}, entfernt ${weg.length}${verbunden.length ? ', ACHTUNG: reicht weit in die linke Hälfte' : ''}`,
  };
}

mkdirSync(`${ORDNER}mini`, { recursive: true });
const speichern = (bild, name) => bild.resize(GROESSE, GROESSE).webp({ quality: 82 }).toFile(`${ORDNER}mini/${name}.webp`);
await Promise.all(readdirSync(`${ORDNER}eigene`).filter((f) => f.endsWith('.webp')).map(async (datei) => {
  const { bild, text } = await illustration(datei);
  await speichern(bild, datei.replace('.webp', ''));
  console.log(text);
}));
for (const [name, [left, top, kante]] of Object.entries(FOTOS)) {
  await speichern(sharp(`${ORDNER}${name}.webp`).extract({ left, top, width: kante, height: kante }), name);
  console.log(`${name}: Foto`);
}
