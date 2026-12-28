// Erzeugt App-Symbole und iPhone-Startbilder (PNG) ohne fremde Bibliotheken: dunkler Grund (#0B0D10),
// grüner Halbkreis wie auf der Hauptkarte, darunter eine helle Hantel. Aufruf: npm run icons
// Die Startbilder brauchen in index.html je einen passenden <link rel="apple-touch-startup-image">.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTabelle = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTabelle[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(typ, daten) {
  const kopf = Buffer.alloc(4); kopf.writeUInt32BE(daten.length);
  const inhalt = Buffer.concat([Buffer.from(typ), daten]);
  const summe = Buffer.alloc(4); summe.writeUInt32BE(crc(inhalt));
  return Buffer.concat([kopf, inhalt, summe]);
}

const GRUND = [11, 13, 16], GRUEN = [52, 211, 153], HELL = [245, 245, 247], BAHN = [38, 43, 48];
const mische = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Abstand zu Formen in Einheiten des Symbols (0…1); negativ = innerhalb
const rechteck = (x, y, cx, cy, hb, hh, r) => {
  const dx = Math.abs(x - cx) - hb + r, dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const MX = 0.5, MY = 0.63, R = 0.3, DICKE = 0.085;
/** Halbkreis von links bis zum Anteil (0…1) mit runden Enden */
const bogen = (x, y, anteil) => {
  const w = Math.atan2(y - MY, x - MX) + Math.PI; // 0 = links, PI = rechts (oben herum)
  const ende = Math.PI * anteil;
  if (y <= MY && w <= ende) return Math.abs(Math.hypot(x - MX, y - MY) - R) - DICKE / 2;
  return Math.min(Math.hypot(x - MX + R, y - MY), Math.hypot(x - MX + Math.cos(ende) * R, y - MY + Math.sin(ende) * R)) - DICKE / 2;
};
const hantel = (x, y) => Math.min(rechteck(x, y, MX, 0.6, 0.15, 0.017, 0.012),
  ...[-1, 1].flatMap((s) => [rechteck(x, y, MX + s * 0.092, 0.6, 0.021, 0.078, 0.016), rechteck(x, y, MX + s * 0.14, 0.6, 0.017, 0.052, 0.014)]));

/** Farbe des Symbols an der Stelle x, y; px = Größe eines Bildpunkts in Symbol-Einheiten (für glatte Kanten) */
function symbolFarbe(x, y, px, grund) {
  let f = grund;
  for (const [d, farbe] of [[bogen(x, y, 1), BAHN], [bogen(x, y, 0.7), GRUEN], [hantel(x, y), HELL]]) {
    const deckung = Math.min(1, Math.max(0, 0.5 - d / px));
    if (deckung) f = mische(f, farbe, deckung);
  }
  return f;
}

/** Bild b × h; das Symbol steht mittig mit der Kantenlänge groesse. schein: weicher grüner Lichtschein von oben */
function png(b, h, groesse, schein) {
  const zeile = b * 3 + 1;
  const roh = Buffer.alloc(h * zeile);
  const x0 = (b - groesse) / 2, y0 = (h - groesse) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    const sx = (x + 0.5 - x0) / groesse, sy = (y + 0.5 - y0) / groesse;
    let f = GRUND;
    if (schein) f = mische(f, GRUEN, 0.16 * Math.max(0, 1 - Math.hypot(sx - 0.5, sy) / 0.9) ** 2);
    if (sx > 0 && sx < 1 && sy > 0 && sy < 1) f = symbolFarbe(sx, sy, 1 / groesse, f);
    const p = y * zeile + 1 + x * 3;
    for (let i = 0; i < 3; i++) roh[p + i] = Math.round(f[i]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(b, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 Bit, RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(roh, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// iPhone-Größen: Breite, Höhe (CSS-Punkte), Pixeldichte
export const STARTBILDER = [[375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];

mkdirSync('icons/start', { recursive: true });
const schreibe = (name, bild) => { writeFileSync(name, bild); console.log(name, bild.length); };
for (const n of [180, 192, 512]) schreibe(`icons/icon-${n}.png`, png(n, n, n, true));
for (const [b, h, d] of STARTBILDER) schreibe(`icons/start/${b * d}x${h * d}.png`, png(b * d, h * d, 200 * d, false));
