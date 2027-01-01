// Einstieg: lädt die Daten, verbindet Navigation und Bildschirme, registriert den Service Worker.
// Adressen: #heute, #essen, #training/…, #trends, #fortschritt, #fotos, #checkin, #kalender, #schlaf, #mehr/…, #tag/JJJJ-MM-TT

import { S, laden, verbinde, raeumeAuf, formularOffen, allesGeschrieben } from './store.js';
import { h, toast } from './ui/dom.js';
import { setzeSchein, umschalter, zeigeAktiven } from './ui/bausteine.js';
import { navigation, teileVon, EINSTIEGE, UMGEZOGEN } from './core/navigation.js';
import { SCREENS } from './ui/bildschirme.js';
import { essenEintragen } from './ui/essen.js';
import { starteAutomatik } from './cloud.js';

const inhalt = document.getElementById('inhalt');
const titel = document.getElementById('titel');
const ueber = document.getElementById('ueber');
const zurueck = document.getElementById('zurueck');
let letzteRoute = null;
let zurueckZiel = null;
let herkunft = null; // zuletzt besuchte Einstiegsseite
let updateBereit = false;

/** Nach einem Update neu laden, aber erst, wenn keine Eingabe offen und alles gespeichert ist. */
function ladeNeu() {
  const frei = () => !formularOffen() && !document.querySelector('dialog[open], input:focus, textarea:focus, select:focus');
  if (updateBereit && frei()) allesGeschrieben().finally(() => { if (frei()) location.reload(); });
}

const plusEssen = document.getElementById('plus-essen');

function zeichne() {
  const adresse = location.hash.slice(1) || 'heute';
  const route = UMGEZOGEN[adresse] || adresse;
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
  const teile = zurueckZiel ? null : teileVon(bekannt);
  const leiste = teile && umschalter(teile, bekannt);
  inhalt.replaceChildren(...(leiste ? [leiste] : []), ergebnis.knoten);
  if (leiste) zeigeAktiven(leiste);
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
  ladeNeu();
}

zurueck.addEventListener('click', () => { if (zurueckZiel) location.hash = zurueckZiel; });
plusEssen.addEventListener('click', () => { if (S.state) essenEintragen(); });
window.addEventListener('hashchange', zeichne);
// Kommt die App aus dem Hintergrund zurück, kann ein neuer Tag begonnen haben. Offene Formulare bleiben stehen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.state && !formularOffen()) zeichne();
});

verbinde({ zeichne, meldung: toast });

laden().then(() => { zeichne(); starteAutomatik(); }).catch((e) => {
  console.error(e);
  inhalt.replaceChildren(h('div', { class: 'hinweis warn' }, 'Die Daten konnten nicht geladen werden.', h('small', null, `${e && e.message ? e.message : e} – In Safari darf „Privates Surfen“ nicht aktiv sein.`)));
});

// Offline-Fähigkeit. Nach einem Update lädt die App einmal neu, damit alle Dateien zusammenpassen (bei offenen Eingaben erst beim nächsten Bildschirmwechsel).
// Auf dem eigenen Rechner (localhost) bleibt er aus, damit Änderungen sofort sichtbar sind;
// zum Testen der Offline-Funktion dort "?offline=1" an die Adresse hängen.
const lokal = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('offline=1');
if ('serviceWorker' in navigator && !lokal) {
  const hatteSteuerung = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service Worker:', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteSteuerung) return;
    updateBereit = true;
    ladeNeu();
  });
}
