// Kamera und Barcode-Erkennung. Das Paket barcode-detector (ZXing als WebAssembly) liegt in js/fremd/ und wird erst beim
// Scannen geladen: Safari hat keine eigene Barcode-Erkennung.

import { FORMATE, barcodeNorm } from './core/barcode.js';

let laden = null;
/** Lädt die Erkennung einmal; nach einem Fehler beim nächsten Aufruf erneut. */
export function erkennung() {
  laden ||= import('./fremd/barcode-detector.js').then(async ({ BarcodeDetector, prepareZXingModule }) => {
    await prepareZXingModule({ overrides: { locateFile: () => new URL('./fremd/zxing_reader.wasm', import.meta.url).href }, fireImmediately: true });
    return new BarcodeDetector({ formats: FORMATE });
  }).catch((e) => { laden = null; throw e; });
  return laden;
}

const fehler = (name) => Object.assign(new Error(name), { name });

/**
 * Startet die Rückkamera im <video> und sucht nach Barcodes. onCode(code) kommt genau einmal, die Kamera ist dann schon aus.
 * onFehler(name) meldet Fehler nach dem Start. Rückgabe: { stop, licht } – licht(an) oder null ohne Taschenlampe.
 * abbruch.aborted: Fenster wurde geschlossen, während iOS noch nach der Erlaubnis fragte.
 */
export async function starteScanner(video, { onCode, onFehler, abbruch }) {
  if (!navigator.mediaDevices?.getUserMedia) throw fehler('NichtUnterstuetzt');
  const strom = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  let aus = false;
  const stop = () => {
    aus = true;
    strom.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  abbruch.addEventListener('abort', stop, { once: true });
  if (abbruch.aborted) { stop(); throw fehler('Abgebrochen'); }
  try {
    video.srcObject = strom;
    video.play().catch(() => {}); // startet durch autoplay notfalls selbst; bleibt das Bild aus, meldet es die Prüfung unten
    const detektor = await erkennung().catch(() => { throw fehler('ErkennungFehlt'); });
    if (aus) throw fehler('Abgebrochen');
    const start = Date.now();
    let letzter = null;
    const suche = async () => {
      if (aus) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const treffer = await detektor.detect(video).catch(() => []);
        if (aus) return;
        const code = treffer.map((t) => barcodeNorm(t.rawValue, t.format)).find(Boolean) || null;
        // Erst zwei gleiche Lesungen zählen: schützt vor Lesefehlern
        if (code && code === letzter) { stop(); onCode(code); return; }
        if (code) letzter = code;
      } else if (Date.now() - start > 6000) { stop(); onFehler('KeinBild'); return; }
      setTimeout(suche, 100);
    };
    suche();
  } catch (e) { stop(); throw e; }
  const spur = strom.getVideoTracks()[0];
  const kannLicht = !!(spur.getCapabilities && spur.getCapabilities().torch);
  return { stop, licht: kannLicht ? (an) => spur.applyConstraints({ advanced: [{ torch: an }] }) : null };
}

/** Verständliche Meldung zu einem Kamera-Fehler. */
export function kameraFehler(name) {
  return {
    NotAllowedError: 'Die Kamera ist für diese App nicht freigegeben. Auf dem iPhone: Einstellungen → Apps → Safari → Kamera → „Fragen“ oder „Erlauben“ wählen, dann die Fitness-App ganz schließen und neu öffnen.',
    NotFoundError: 'An diesem Gerät wurde keine Kamera gefunden.',
    NotReadableError: 'Die Kamera wird gerade von einer anderen App benutzt. Schließe die andere App und versuche es erneut.',
    NichtUnterstuetzt: 'Dieser Browser gibt der App keinen Zugriff auf die Kamera.',
    ErkennungFehlt: 'Die Barcode-Erkennung konnte nicht geladen werden. Öffne die App einmal mit Internet und versuche es erneut.',
    KeinBild: 'Die Kamera liefert kein Bild. Das kommt bei Homescreen-Apps auf dem iPhone manchmal vor. Schließe die Fitness-App ganz und öffne sie neu.',
  }[name] || 'Die Kamera konnte nicht gestartet werden.';
}
