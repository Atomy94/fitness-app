// Bildschirm „Darstellung“ (#mehr/darstellung): Dunkel, Hell oder wie das iPhone. Die Logik steht in js/thema.js.

import { neu } from '../store.js';
import { h, karte } from './dom.js';

const WAHL = [['dunkel', 'Dunkel'], ['hell', 'Hell'], ['iphone', 'Wie iPhone']];
export const darstellungName = () => WAHL.find(([w]) => w === globalThis.thema.lese())[1];

export function darstellungScreen() {
  const { thema } = globalThis;
  const wahl = thema.lese();
  return { titel: 'Darstellung', zurueck: 'mehr', knoten: karte('Farben der App',
    h('div', { class: 'wahl spalten3', role: 'group', 'aria-label': 'Darstellung' }, WAHL.map(([w, name]) => h('button', {
      type: 'button', class: w === wahl ? 'an' : '', 'aria-pressed': w === wahl ? 'true' : 'false', onclick: () => { thema.setze(w); neu(); },
    }, name))),
    h('p', { class: 'klein abstand' }, wahl === 'iphone'
      ? `Die App richtet sich nach der Einstellung deines iPhones, gerade: ${thema.aktuell() === 'hell' ? 'hell' : 'dunkel'}.`
      : '„Wie iPhone“ wechselt zusammen mit der Einstellung deines iPhones zwischen hell und dunkel.'),
    h('p', { class: 'klein abstand-s' }, 'Gilt nur auf diesem Gerät. Das Startbild beim Öffnen bleibt dunkel.')) };
}
