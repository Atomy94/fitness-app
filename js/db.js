// Kleine Hülle um IndexedDB. Pro Datenbank gibt es einen Speicher "daten",
// in dem jede Sammlung (tage, trainings, …) unter ihrem Namen liegt.
// Echte Daten und Testdaten liegen in zwei getrennten Datenbanken.

const offen = {};

function oeffne(name) {
  if (!offen[name]) {
    offen[name] = new Promise((ok, fehler) => {
      const anfrage = indexedDB.open(name, 1);
      anfrage.onupgradeneeded = () => anfrage.result.createObjectStore('daten');
      anfrage.onsuccess = () => ok(anfrage.result);
      anfrage.onerror = () => fehler(anfrage.error);
    });
  }
  return offen[name];
}

/** Ein Vorgang, ganz oder gar nicht. arbeit(speicher) stellt die Anfragen und gibt das spätere Ergebnis zurück. */
async function vorgang(name, art, arbeit) {
  const versuch = async (verbindung) => {
    const db = await verbindung;
    return new Promise((ok, fehler) => {
      const tx = db.transaction('daten', art);
      const aus = arbeit(tx.objectStore('daten'));
      tx.oncomplete = () => ok(aus);
      tx.onerror = tx.onabort = () => fehler(tx.error || new Error('Vorgang abgebrochen'));
    });
  };
  const verbindung = oeffne(name);
  try {
    return await versuch(verbindung);
  } catch (e) {
    // iOS trennt die Verbindung manchmal im Hintergrund: einmal neu öffnen und wiederholen.
    console.warn('Datenbank wird neu geöffnet:', e);
    if (offen[name] === verbindung) delete offen[name];
    return versuch(oeffne(name));
  }
}

/** Liest mehrere Schlüssel; fehlende sind undefined. */
export function lies(name, schluessel) {
  return vorgang(name, 'readonly', (speicher) => {
    const aus = {};
    for (const k of schluessel) {
      const a = speicher.get(k);
      a.onsuccess = () => { aus[k] = a.result; };
    }
    return aus;
  });
}

/** Schreibt alle übergebenen Schlüssel in EINEM Schritt (ganz oder gar nicht). */
export function schreibe(name, werte) {
  return vorgang(name, 'readwrite', (speicher) => {
    for (const [k, v] of Object.entries(werte)) {
      if (v === undefined) speicher.delete(k);
      else speicher.put(v, k);
    }
  });
}

export function leere(name) {
  return vorgang(name, 'readwrite', (speicher) => { speicher.clear(); });
}
