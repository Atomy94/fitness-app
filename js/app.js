// Einstieg: lädt die Daten, verbindet Navigation und Bildschirme, registriert den Service Worker.
// Adressen: #heute, #essen, #training/…, #fortschritt, #kalender, #schlaf, #mehr/…, #tag/JJJJ-MM-TT

import { S, laden, verbinde, raeumeAuf } from './store.js';
import { h, toast } from './ui/dom.js';
import { setzeSchein, umschalter } from './ui/bausteine.js';
import { navigation, EINSTIEGE, FORTSCHRITT_TEILE } from './core/navigation.js';
import { essenScreen, essenEintragen } from './ui/essen.js';
import { heuteScreen } from './ui/heute.js';
import { kalenderScreen } from './ui/kalender.js';
import { tagScreen } from './ui/tag.js';
import { trainingScreen } from './ui/training.js';
import { fortschrittScreen } from './ui/fortschritt.js';
import { schlafScreen } from './ui/schlaf.js';
import { trendsScreen } from './ui/trends.js';
import { fotosScreen } from './ui/fotos.js';
import { mehrScreen } from './ui/mehr.js';
import { rezepteScreen } from './ui/rezepte.js';
import { lebensmittelScreen } from './ui/lebensmittel.js';
import { cloudScreen } from './ui/cloud.js';
import { starteAutomatik } from './cloud.js';

// Neuer Bildschirm (z. B. Rezeptrechner)? Modul in js/ui/ anlegen, hier und in js/core/navigation.js eintragen.
const SCREENS = {
  heute: heuteScreen,
  essen: essenScreen,
  kalender: kalenderScreen,
  tag: tagScreen,
  training: trainingScreen,
  schlaf: schlafScreen,
  trends: trendsScreen,
  fortschritt: fortschrittScreen,
  mehr: mehrScreen,
  rezepte: rezepteScreen,
  lebensmittel: lebensmittelScreen,
  cloud: cloudScreen,
  fotos: fotosScreen,
};

const inhalt = document.getElementById('inhalt');
const titel = document.getElementById('titel');
const ueber = document.getElementById('ueber');
const zurueck = document.getElementById('zurueck');
let letzteRoute = null;
let zurueckZiel = null;
let herkunft = null; // zuletzt besuchte Einstiegsseite
const plusEssen = document.getElementById('plus-essen');

function zeichne() {
  const route = location.hash.slice(1) || 'heute';
  const [name, ...arg] = route.split('/').map((teil) => { try { return decodeURIComponent(teil); } catch { return teil; } });
  const screen = SCREENS[name] || SCREENS.heute;
  raeumeAuf();
  setzeSchein(null); // „Heute“ setzt seine Farbe selbst
  let ergebnis;
  try {
    ergebnis = screen(arg);
  } catch (e) {
    console.error(e);
    ergebnis = { titel: 'Fehler', knoten: h('div', { class: 'hinweis warn' }, 'Dieser Bildschirm konnte nicht angezeigt werden.', h('small', null, String(e.message || e))) };
  }
  titel.textContent = ergebnis.titel;
  ueber.textContent = ergebnis.ueber || ''; // kleine Zeile über dem Titel (z. B. Datum)
  ueber.hidden = !ergebnis.ueber;
  document.getElementById('kopf-rechts').replaceChildren(...(ergebnis.rechts ? [ergebnis.rechts] : [])); // z. B. Status-Pille
  const bekannt = SCREENS[name] ? name : 'heute';
  const nav = navigation([bekannt, ...arg], ergebnis.zurueck, herkunft);
  zurueckZiel = nav.zurueck;
  if (EINSTIEGE.includes(bekannt) && !arg.length) herkunft = bekannt;
  zurueck.hidden = !zurueckZiel;
  document.getElementById('kopf').classList.toggle('unterseite', !!zurueckZiel);
  const y = route === letzteRoute ? window.scrollY : 0;
  inhalt.replaceChildren(...(FORTSCHRITT_TEILE.some(([x]) => x === bekannt) ? [umschalter(FORTSCHRITT_TEILE, bekannt)] : []), ergebnis.knoten);
  // „+ Essen“ nur auf Heute; dort braucht der Inhalt unten mehr Platz
  plusEssen.hidden = bekannt !== 'heute';
  inhalt.classList.toggle('mit-plus', bekannt === 'heute');
  window.scrollTo(0, y);
  // Bildschirmwechsel kurz einblenden (nicht beim Neuzeichnen desselben Bildschirms)
  if (route !== letzteRoute) { inhalt.classList.remove('wechsel'); void inhalt.offsetWidth; inhalt.classList.add('wechsel'); }
  letzteRoute = route;
  document.querySelectorAll('#nav a').forEach((a) => {
    const an = a.dataset.nav === nav.reiter;
    a.classList.toggle('aktiv', an);
    if (an) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

zurueck.addEventListener('click', () => { if (zurueckZiel) location.hash = zurueckZiel; });
plusEssen.addEventListener('click', () => { if (S.state) essenEintragen(); });
window.addEventListener('hashchange', zeichne);
// Kommt die App aus dem Hintergrund zurück, kann ein neuer Tag begonnen haben.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.state && !document.querySelector('[data-laeuft]')) zeichne();
});

verbinde({ zeichne, meldung: toast });

laden().then(() => { zeichne(); starteAutomatik(); }).catch((e) => {
  console.error(e);
  inhalt.replaceChildren(h('div', { class: 'hinweis warn' }, 'Die Daten konnten nicht geladen werden.', h('small', null, `${e && e.message ? e.message : e} – In Safari darf „Privates Surfen“ nicht aktiv sein.`)));
});

// Offline-Fähigkeit. Nach einem Update lädt die App einmal neu, damit alle Dateien zusammenpassen.
// Auf dem eigenen Rechner (localhost) bleibt er aus, damit Änderungen sofort sichtbar sind;
// zum Testen der Offline-Funktion dort "?offline=1" an die Adresse hängen.
const lokal = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('offline=1');
if ('serviceWorker' in navigator && !lokal) {
  const hatteSteuerung = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service Worker:', e));
  let neuGeladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteSteuerung || neuGeladen) return;
    neuGeladen = true;
    location.reload();
  });
}
