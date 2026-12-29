// Darstellung: Dunkel (Standard), Hell oder wie das iPhone. Läuft als normales Skript im <head>, damit die Farben
// vor dem ersten Bild stimmen (kein Aufblitzen). Die Farben selbst stehen in css/app.css (:root und :root[data-thema="hell"]).
// Die Wahl liegt nur auf diesem Gerät (localStorage), nicht im Datenstand und nicht in der Sicherung.
(() => {
  const SCHLUESSEL = 'fitness-darstellung';
  const WAHL = ['dunkel', 'hell', 'iphone'];
  const GRUND = { dunkel: '#0B0D10', hell: '#EEF1F5' }; // wie --bg, für die Browserleiste
  const system = globalThis.matchMedia ? globalThis.matchMedia('(prefers-color-scheme: light)') : null;
  let gewaehlt = null; // falls localStorage nicht geht, gilt die Wahl bis zum Schließen

  const lese = () => {
    let w = gewaehlt;
    try { w = localStorage.getItem(SCHLUESSEL) || w; } catch { /* privates Fenster */ }
    return WAHL.includes(w) ? w : 'dunkel';
  };
  /** Was gerade zu sehen ist: 'dunkel' oder 'hell' */
  const aktuell = () => { const w = lese(); return w === 'iphone' ? (system && system.matches ? 'hell' : 'dunkel') : w; };
  const wende = () => {
    const t = aktuell();
    document.documentElement.setAttribute('data-thema', t);
    const meta = (name, wert) => { const m = document.querySelector(`meta[name="${name}"]`); if (m) m.setAttribute('content', wert); };
    meta('theme-color', GRUND[t]);
    meta('color-scheme', t === 'hell' ? 'light' : 'dark');
  };
  const setze = (w) => {
    gewaehlt = WAHL.includes(w) ? w : 'dunkel';
    try { localStorage.setItem(SCHLUESSEL, gewaehlt); } catch { /* privates Fenster */ }
    wende();
  };
  globalThis.thema = { lese, setze, aktuell, wende };
  wende();
  if (system && system.addEventListener) system.addEventListener('change', wende);
  // Umgeschaltet, während die App im Hintergrund lag
  document.addEventListener('visibilitychange', wende);
})();
