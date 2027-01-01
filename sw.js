// Service Worker: macht die App offline nutzbar.
// Alle Dateien werden beim ersten Öffnen auf dem Gerät gespeichert und danach von dort geladen.
// UPDATE: VERSION erhöhen (gleich wie in js/version.js). Dann holt sich das iPhone beim
// nächsten Öffnen alle Dateien neu. Neue Dateien müssen in DATEIEN stehen (ein Test prüft das).

const VERSION = '1.65';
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
  './js/core/schutz.js',
  './js/core/tastatur.js',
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
  './js/ui/uebungsbild.js',
  './js/ui/muskelkarte.js',
  './js/ui/ausfuehrung.js',
  './js/ui/bildschirme.js',
  './js/ui/bearbeiten.js',
  './js/ui/rezepte.js',
  './js/ui/scannen.js',
  './js/ui/online.js',
  './js/ui/schlaf.js',
  './js/ui/trends.js',
  './js/ui/tempo.js',
  './js/ui/kraftindex.js',
  './js/ui/monate.js',
  './js/core/fotos.js',
  './js/core/satzzeit.js',
  './js/core/modus.js',
  './js/core/uebungsbilder.js',
  './js/core/muskelflaechen.js',
  './js/core/uebungsinfo.js',
  './js/core/urlaub.js',
  './js/core/cardio.js',
  './js/core/volumen.js',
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
  './bilder/uebungen/eigene/ausfallschritt-rueckwaerts.webp',
  './bilder/uebungen/eigene/bankdruecken-kurzhanteln.webp',
  './bilder/uebungen/eigene/beinbeuger-maschine.webp',
  './bilder/uebungen/eigene/beinpresse.webp',
  './bilder/uebungen/eigene/bulgarian-split-squat.webp',
  './bilder/uebungen/eigene/dead-bug.webp',
  './bilder/uebungen/eigene/dips.webp',
  './bilder/uebungen/eigene/glute-bridge.webp',
  './bilder/uebungen/eigene/goblet-squat.webp',
  './bilder/uebungen/eigene/haengendes-knieheben.webp',
  './bilder/uebungen/eigene/hollow-hold.webp',
  './bilder/uebungen/eigene/hueftbeuger-dehnung.webp',
  './bilder/uebungen/eigene/kabelrudern.webp',
  './bilder/uebungen/eigene/kettlebell-swings.webp',
  './bilder/uebungen/eigene/klimmzuege-band.webp',
  './bilder/uebungen/eigene/kniebeuge-band.webp',
  './bilder/uebungen/eigene/kreuzheben-einbeinig-kettlebell.webp',
  './bilder/uebungen/eigene/kurzhantelrudern-einarmig.webp',
  './bilder/uebungen/eigene/latzug.webp',
  './bilder/uebungen/eigene/liegestuetze-fuesse-erhoeht.webp',
  './bilder/uebungen/eigene/liegestuetze.webp',
  './bilder/uebungen/eigene/pallof-press.webp',
  './bilder/uebungen/eigene/rdl-band.webp',
  './bilder/uebungen/eigene/rdl-kurzhanteln.webp',
  './bilder/uebungen/eigene/rudern-band.webp',
  './bilder/uebungen/eigene/rudern-kettlebell-einarmig.webp',
  './bilder/uebungen/eigene/schraegbankdruecken.webp',
  './bilder/uebungen/eigene/schulterdruecken-band.webp',
  './bilder/uebungen/eigene/schulterdruecken-einarmig.webp',
  './bilder/uebungen/eigene/schulterdruecken-kurzhanteln.webp',
  './bilder/uebungen/eigene/schulterdruecken-sitzend.webp',
  './bilder/uebungen/eigene/seitheben.webp',
  './bilder/uebungen/eigene/seitstuetz-beinheben.webp',
  './bilder/uebungen/eigene/seitstuetz.webp',
  './bilder/uebungen/eigene/unterarmstuetz.webp',
  './bilder/uebungen/kreuzheben-kurzhantel-1.webp',
  './bilder/uebungen/kreuzheben-kurzhantel-2.webp',
  './bilder/uebungen/laufband-gehen-1.webp',
  './bilder/uebungen/laufband-gehen-2.webp',
  './bilder/uebungen/rudern-langhantel-1.webp',
  './bilder/uebungen/rudern-langhantel-2.webp',
  './bilder/uebungen/mini/ausfallschritt-rueckwaerts.webp',
  './bilder/uebungen/mini/bankdruecken-kurzhanteln.webp',
  './bilder/uebungen/mini/beinbeuger-maschine.webp',
  './bilder/uebungen/mini/beinpresse.webp',
  './bilder/uebungen/mini/bulgarian-split-squat.webp',
  './bilder/uebungen/mini/dead-bug.webp',
  './bilder/uebungen/mini/dips.webp',
  './bilder/uebungen/mini/glute-bridge.webp',
  './bilder/uebungen/mini/goblet-squat.webp',
  './bilder/uebungen/mini/haengendes-knieheben.webp',
  './bilder/uebungen/mini/hollow-hold.webp',
  './bilder/uebungen/mini/hueftbeuger-dehnung.webp',
  './bilder/uebungen/mini/kabelrudern.webp',
  './bilder/uebungen/mini/kettlebell-swings.webp',
  './bilder/uebungen/mini/klimmzuege-band.webp',
  './bilder/uebungen/mini/kniebeuge-band.webp',
  './bilder/uebungen/mini/kreuzheben-einbeinig-kettlebell.webp',
  './bilder/uebungen/mini/kreuzheben-kurzhantel-2.webp',
  './bilder/uebungen/mini/kurzhantelrudern-einarmig.webp',
  './bilder/uebungen/mini/latzug.webp',
  './bilder/uebungen/mini/laufband-gehen-2.webp',
  './bilder/uebungen/mini/liegestuetze-fuesse-erhoeht.webp',
  './bilder/uebungen/mini/liegestuetze.webp',
  './bilder/uebungen/mini/pallof-press.webp',
  './bilder/uebungen/mini/rdl-band.webp',
  './bilder/uebungen/mini/rdl-kurzhanteln.webp',
  './bilder/uebungen/mini/rudern-band.webp',
  './bilder/uebungen/mini/rudern-kettlebell-einarmig.webp',
  './bilder/uebungen/mini/rudern-langhantel-2.webp',
  './bilder/uebungen/mini/schraegbankdruecken.webp',
  './bilder/uebungen/mini/schulterdruecken-band.webp',
  './bilder/uebungen/mini/schulterdruecken-einarmig.webp',
  './bilder/uebungen/mini/schulterdruecken-kurzhanteln.webp',
  './bilder/uebungen/mini/schulterdruecken-sitzend.webp',
  './bilder/uebungen/mini/seitheben.webp',
  './bilder/uebungen/mini/seitstuetz-beinheben.webp',
  './bilder/uebungen/mini/seitstuetz.webp',
  './bilder/uebungen/mini/unterarmstuetz.webp',
];

async function speichereBilder() {
  const c = await caches.open(BILD_CACHE);
  const da = new Set((await c.keys()).map((r) => r.url));
  await c.addAll(BILDER.filter((b) => !da.has(new URL(b, self.location.href).href)));
}

/** Bilder, die nicht mehr zur App gehören, vom Gerät entfernen. */
async function raeumeBilder() {
  const c = await caches.open(BILD_CACHE);
  const soll = new Set(BILDER.map((b) => new URL(b, self.location.href).href));
  await Promise.all((await c.keys()).filter((r) => !soll.has(r.url)).map((r) => c.delete(r)));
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
      .then(raeumeBilder)
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((treffer) => treffer || fetch(e.request)),
  );
});
