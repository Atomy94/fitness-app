// Service Worker: macht die App offline nutzbar.
// Alle Dateien werden beim ersten Öffnen auf dem Gerät gespeichert und danach von dort geladen.
// UPDATE: VERSION erhöhen (gleich wie in js/version.js). Dann holt sich das iPhone beim
// nächsten Öffnen alle Dateien neu. Neue Dateien müssen in DATEIEN stehen (ein Test prüft das).

const VERSION = '1.50';
const CACHE = `fitness-${VERSION}`;
const DATEIEN = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/cloud.js',
  './js/db.js',
  './js/store.js',
  './js/version.js',
  './js/scanner.js',
  './js/fremd/barcode-detector.js',
  './js/fremd/zxing-exported.js',
  './js/fremd/zxing_reader.wasm',
  './js/fremd/LIZENZEN.txt',
  './js/core/ablesen.js',
  './js/core/barcode.js',
  './js/core/bewertung.js',
  './js/core/check.js',
  './js/core/checkin.js',
  './js/core/tagestext.js',
  './js/core/claude-dateien.js',
  './js/core/datum.js',
  './js/core/demo.js',
  './js/core/dropbox.js',
  './js/core/eingang.js',
  './js/core/ereignisse.js',
  './js/core/erstimport.js',
  './js/core/essen.js',
  './js/core/gewicht.js',
  './js/core/halten.js',
  './js/core/import.js',
  './js/core/lage.js',
  './js/core/navigation.js',
  './js/core/kraft.js',
  './js/core/lebensmittel.js',
  './js/core/rezepte.js',
  './js/core/schlaf.js',
  './js/core/trends.js',
  './js/core/tempo.js',
  './js/core/kraftfamilien.js',
  './js/core/kraftindex.js',
  './js/core/monate.js',
  './js/core/signal.js',
  './js/core/state.js',
  './js/core/vergleich.js',
  './js/core/vorschlag.js',
  './js/core/wach.js',
  './js/core/wertung.js',
  './js/core/zahl.js',
  './js/core/ziele.js',
  './js/ui/ablesen.js',
  './js/ui/bausteine.js',
  './js/ui/ereignisse.js',
  './js/ui/essen.js',
  './js/ui/cloud.js',
  './js/ui/dom.js',
  './js/ui/fortschritt.js',
  './js/ui/heute.js',
  './js/ui/kalender.js',
  './js/ui/lebensmittel.js',
  './js/ui/mehr.js',
  './js/ui/checkin.js',
  './js/thema.js',
  './js/ui/darstellung.js',
  './js/ui/schicken.js',
  './js/ui/bildschirme.js',
  './js/ui/bearbeiten.js',
  './js/ui/rezepte.js',
  './js/ui/scannen.js',
  './js/ui/schlaf.js',
  './js/ui/trends.js',
  './js/ui/tempo.js',
  './js/ui/kraftindex.js',
  './js/ui/monate.js',
  './js/core/fotos.js',
  './js/core/satzzeit.js',
  './js/core/modus.js',
  './js/core/uebungsbilder.js',
  './js/core/uebungsinfo.js',
  './js/core/urlaub.js',
  './js/core/cardio.js',
  './js/core/band.js',
  './js/core/bearbeiten.js',
  './js/fotos.js',
  './js/ui/fotos.js',
  './js/ui/symbole.js',
  './js/ui/tag.js',
  './js/ui/training.js',
  './js/ui/vergleich.js',
  './js/ui/vorschau.js',
  './js/ui/wertung.js',
];

// Übungsfotos (js/core/uebungsbilder.js) liegen in einem eigenen Speicher: Ein App-Update lädt nur neue Fotos.
// Wird ein vorhandenes Foto ausgetauscht, bekommt es einen neuen Dateinamen.
const BILD_CACHE = 'uebungsbilder';
const BILDER = [
  './bilder/uebungen/ausfallschritt-rueckwaerts-1.webp',
  './bilder/uebungen/ausfallschritt-rueckwaerts-2.webp',
  './bilder/uebungen/bankdruecken-kurzhantel-1.webp',
  './bilder/uebungen/bankdruecken-kurzhantel-2.webp',
  './bilder/uebungen/beinbeuger-liegend-1.webp',
  './bilder/uebungen/beinbeuger-liegend-2.webp',
  './bilder/uebungen/beinpresse-1.webp',
  './bilder/uebungen/beinpresse-2.webp',
  './bilder/uebungen/bulgarian-split-squat-1.webp',
  './bilder/uebungen/bulgarian-split-squat-2.webp',
  './bilder/uebungen/dead-bug-1.webp',
  './bilder/uebungen/dead-bug-2.webp',
  './bilder/uebungen/dips-1.webp',
  './bilder/uebungen/dips-2.webp',
  './bilder/uebungen/glute-bridge-1.webp',
  './bilder/uebungen/glute-bridge-2.webp',
  './bilder/uebungen/glute-bridge-einbeinig-1.webp',
  './bilder/uebungen/glute-bridge-einbeinig-2.webp',
  './bilder/uebungen/goblet-squat-1.webp',
  './bilder/uebungen/goblet-squat-2.webp',
  './bilder/uebungen/hueftbeuger-dehnung-1.webp',
  './bilder/uebungen/hueftbeuger-dehnung-2.webp',
  './bilder/uebungen/kabelrudern-sitzend-1.webp',
  './bilder/uebungen/kabelrudern-sitzend-2.webp',
  './bilder/uebungen/kettlebell-swing-1.webp',
  './bilder/uebungen/kettlebell-swing-2.webp',
  './bilder/uebungen/klimmzuege-band-1.webp',
  './bilder/uebungen/klimmzuege-band-2.webp',
  './bilder/uebungen/kniebeuge-band-1.webp',
  './bilder/uebungen/kniebeuge-band-2.webp',
  './bilder/uebungen/knieheben-haengend-1.webp',
  './bilder/uebungen/knieheben-haengend-2.webp',
  './bilder/uebungen/kreuzheben-band-1.webp',
  './bilder/uebungen/kreuzheben-band-2.webp',
  './bilder/uebungen/kreuzheben-einbeinig-1.webp',
  './bilder/uebungen/kreuzheben-einbeinig-2.webp',
  './bilder/uebungen/kreuzheben-kurzhantel-1.webp',
  './bilder/uebungen/kreuzheben-kurzhantel-2.webp',
  './bilder/uebungen/latzug-1.webp',
  './bilder/uebungen/latzug-2.webp',
  './bilder/uebungen/laufband-gehen-1.webp',
  './bilder/uebungen/laufband-gehen-2.webp',
  './bilder/uebungen/liegestuetze-1.webp',
  './bilder/uebungen/liegestuetze-2.webp',
  './bilder/uebungen/liegestuetze-fuesse-erhoeht-1.webp',
  './bilder/uebungen/liegestuetze-fuesse-erhoeht-2.webp',
  './bilder/uebungen/pallof-press-1.webp',
  './bilder/uebungen/pallof-press-2.webp',
  './bilder/uebungen/rudern-kettlebell-1.webp',
  './bilder/uebungen/rudern-kettlebell-2.webp',
  './bilder/uebungen/rudern-kurzhantel-1.webp',
  './bilder/uebungen/rudern-kurzhantel-2.webp',
  './bilder/uebungen/rudern-langhantel-1.webp',
  './bilder/uebungen/rudern-langhantel-2.webp',
  './bilder/uebungen/schraegbankdruecken-kurzhantel-1.webp',
  './bilder/uebungen/schraegbankdruecken-kurzhantel-2.webp',
  './bilder/uebungen/schulterdruecken-band-1.webp',
  './bilder/uebungen/schulterdruecken-band-2.webp',
  './bilder/uebungen/schulterdruecken-einarmig-1.webp',
  './bilder/uebungen/schulterdruecken-einarmig-2.webp',
  './bilder/uebungen/schulterdruecken-sitzend-1.webp',
  './bilder/uebungen/schulterdruecken-sitzend-2.webp',
  './bilder/uebungen/schulterdruecken-stehend-1.webp',
  './bilder/uebungen/schulterdruecken-stehend-2.webp',
  './bilder/uebungen/seitheben-1.webp',
  './bilder/uebungen/seitheben-2.webp',
  './bilder/uebungen/seitstuetz-1.webp',
  './bilder/uebungen/seitstuetz-2.webp',
  './bilder/uebungen/unterarmstuetz-1.webp',
];

async function speichereBilder() {
  const c = await caches.open(BILD_CACHE);
  const da = new Set((await c.keys()).map((r) => r.url));
  await c.addAll(BILDER.filter((b) => !da.has(new URL(b, self.location.href).href)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' }))))
      .then(speichereBilder)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith('fitness-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((treffer) => treffer || fetch(e.request)),
  );
});
