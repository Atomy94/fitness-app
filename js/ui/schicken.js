// „An Claude schicken“: Text kopieren und das Teilen-Menü des iPhones öffnen. Die App selbst sendet nichts;
// wohin der Text geht, entscheidet der Nutzer im Teilen-Menü.

import { h, kopiere } from './dom.js';
import { symbol } from './symbole.js';
import { meldung } from '../store.js';

const KOPIERT = 'Kopiert – in Claude einfügen';

export async function anClaude(text) {
  // Beides startet direkt im Antippen, ohne aufeinander zu warten: iOS erlaubt es nur unmittelbar nach einer Berührung.
  const kopie = kopiere(text);
  let geteilt = false;
  if (navigator.share) {
    try { await navigator.share({ text }); geteilt = true; } catch { /* abgebrochen oder nicht erlaubt: Text ist kopiert */ }
  }
  const kopiert = await kopie;
  if (!geteilt) meldung(kopiert ? KOPIERT : 'Teilen und Kopieren nicht möglich');
}

/** text: Funktion, damit immer der aktuelle Stand verschickt wird. */
export const schickenKnopf = (text) => h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // laufende Eingabe übernehmen
  return anClaude(text());
} }, symbol('teilen'), 'An Claude schicken');
