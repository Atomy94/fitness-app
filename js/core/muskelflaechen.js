// Zeichnung der Muskelkarte (selbst entworfen): eine Körperhälfte je Ansicht, die andere wird gespiegelt.
// Koordinaten: x = 0 ist die Körpermitte, y läuft vom Scheitel (6) bis zur Sohle (398). Farben: css/app.css (.mk-…).

/** Umriss der rechten Bildhälfte, für beide Ansichten gleich. */
export const KOERPER = 'M0 6C13 6 19 16 18 30C18 42 13 51 9 56L10 68C14 74 25 77 36 80C49 83 55 92 56 106C60 120 62 134 63 146C68 158 72 176 72 196C75 204 77 216 74 226C71 233 64 231 63 222C61 213 62 205 63 198C57 184 52 168 50 153C47 141 44 130 41 118C39 134 34 146 32 157C31 167 36 177 39 190C43 212 42 240 37 268C35 280 34 290 34 298C38 313 36 334 31 351C28 364 26 374 26 382C31 389 33 397 26 398L12 398C8 397 9 389 11 382C11 366 9 350 8 336C7 322 8 308 9 298C9 276 6 240 3 213L0 209Z';

/** Flächen je Ansicht. Muskeln, die man von beiden Seiten sieht, stehen in beiden. */
export const ANSICHTEN = [
  { name: 'Vorne', muskeln: {
    Trapez: 'M10 69C14 75 24 79 34 82C26 84 17 84 11 83C9 79 9 73 10 69Z',
    'vordere Schulter': 'M36 84C42 85 46 91 46 99C46 107 44 112 41 115C41 105 40 96 35 90C33 87 34 84 36 84Z',
    'seitliche Schulter': 'M42 84C51 86 55 96 55 107C55 114 52 119 48 120C46 119 45 117 45 115C48 110 49 104 48 97C47 91 45 87 42 84Z',
    Brust: 'M1.5 91C11 86 25 86 32 90C38 98 39 109 35 116C27 124 10 125 1.5 119Z',
    Bizeps: 'M43 119C48 121 52 124 55 129C58 138 59 146 57 151C52 151 49 145 47 137C45 130 43 125 43 119Z',
    Unterarme: 'M52 154C57 153 62 154 65 159C69 171 71 184 70 194L64 195C59 183 54 169 52 154Z',
    'gerade Bauchmuskeln': 'M1.5 124C7 127 12 127 15 126C17 143 17 161 15 177C12 188 7 196 1.5 201Z',
    'seitliche Bauchmuskeln': 'M18 126C26 125 33 122 38 117C37 132 32 145 30 156C29 165 32 173 34 180C29 181 23 183 18 185C20 165 20 145 18 126Z',
    'Hüftbeuger': 'M16 189C22 186 29 184 35 183C35 195 28 207 17 216C13 211 9 206 5 203C10 199 13 195 16 189Z',
    Adduktoren: 'M4 208C9 211 13 216 15 220C13 238 12 256 12 275C9 253 6 230 4 208Z',
    Quadrizeps: 'M37 189C41 212 40 240 35 267C34 278 31 286 27 290C20 292 15 286 15 276C14 256 15 237 18 219C28 211 35 201 37 189Z',
    Waden: 'M32 303C35 316 34 332 30 346C28 340 29 316 32 303ZM11 303C14 316 14 334 13 346C10 334 9 316 11 303Z',
  } },
  { name: 'Hinten', muskeln: {
    Trapez: 'M1.5 58L8 60C8 71 18 78 34 82C25 88 16 96 11 109C7 121 4 132 1.5 139Z',
    'hintere Schulter': 'M36 84C46 85 52 91 53 101C50 106 45 107 41 104C36 100 32 95 29 90C31 87 33 85 36 84Z',
    'seitliche Schulter': 'M54 104C56 111 55 118 52 122C48 119 44 114 43 109C48 110 52 108 54 104Z',
    'oberer Rücken': 'M27 92C31 98 36 103 40 107C41 110 40 113 39 115C30 114 21 113 13 110C16 102 21 96 27 92Z',
    Latissimus: 'M12 113C21 116 30 117 39 118C38 132 33 146 30 157C21 156 12 149 5 138C8 130 11 122 12 113Z',
    'unterer Rücken': 'M1.5 144L5 142C12 152 20 159 29 160C28 164 29 168 30 171C20 172 9 175 1.5 181Z',
    Trizeps: 'M43 119C47 122 51 124 54 126C58 135 61 145 60 151C55 153 52 151 50 146C47 136 44 128 43 119Z',
    Unterarme: 'M52 155C57 155 62 154 65 159C69 171 71 184 70 194L64 195C59 183 54 169 52 155Z',
    Abduktoren: 'M32 174C37 181 39 189 40 200C33 193 24 186 14 180C20 177 26 175 32 174Z',
    'Gesäß': 'M1.5 185C7 181 13 182 19 186C30 192 39 200 40 210C40 219 32 224 22 225C12 226 5 221 1.5 213Z',
    'hintere Oberschenkel': 'M5 224C14 230 29 230 40 221C41 241 38 262 34 282C28 288 18 288 12 284C9 264 7 244 5 224Z',
    Waden: 'M12 298C18 293 28 293 33 299C36 314 35 332 30 348C25 355 17 353 13 346C9 330 9 314 12 298Z',
  } },
];

/** Feine Linien im Bauch: nur Zier, ohne Bedeutung. */
export const BAUCHLINIEN = 'M1.5 141L16 140M1.5 157L16 156M1.5 173L15 172';

/** Rolle eines Muskels in einer Übungsinfo: 'haupt' | 'hilf' | null */
export const muskelRolle = (info, muskel) => (info.muskeln_haupt.includes(muskel) ? 'haupt' : info.muskeln_hilf.includes(muskel) ? 'hilf' : null);

/** „Hauptmuskeln: … Hilfsmuskeln: …“ (Fehlendes fällt weg), ohne Muskeln ''. */
export const muskelBeschreibung = (info) => [['Hauptmuskeln', info.muskeln_haupt], ['Hilfsmuskeln', info.muskeln_hilf]]
  .filter(([, l]) => l.length).map(([t, l]) => `${t}: ${l.join(', ')}.`).join(' ');
