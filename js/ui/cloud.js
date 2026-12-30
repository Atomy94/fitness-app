// Bildschirm "Abgleich mit Dropbox" (#cloud): Dropbox einrichten, abgleichen, Eingang von Claude bestätigen.

import { S, neu, setzeState, speichern, meldung } from '../store.js';
import { h, karte, textFeld, kopiere } from './dom.js';
import { bestaetige, melde } from './bausteine.js';
import { vorschauKarte, wertText, geschuetztZeile, auffaelligZeile } from './vorschau.js';
import { FELD_NAMEN } from '../core/import.js';
import { istAutoDatei } from '../core/eingang.js';
import { de, deKurz } from '../core/datum.js';
import { istVerbunden, anmeldungVorbereiten, anmeldungAbschliessen, anmeldungVerwerfen, offeneAnmeldung, trennen, abgleichen, erledige, erledigeNachSicherung, standHolen, standBehalten, fruehereSicherungen } from '../cloud.js';

const form = { appKey: '', code: '', url: '', beschaeftigt: false, fruehere: null };
const blur = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
const zeit = (iso) => (iso ? new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '–');

const SATZ_FUER_CLAUDE = 'Lies in meiner Dropbox die Datei „LIESMICH-fuer-Claude.md“ im Ordner „Apps“ → Ordner meiner Fitness-App und arbeite ab jetzt danach.';

function einrichten() {
  const c = S.cloud || {};
  if (!form.appKey && c.appKey) form.appKey = c.appKey;
  // Begonnene Anmeldung fortsetzen (z. B. nach Neuladen): gleicher Link, damit ein geholter Code noch passt.
  if (!form.url && offeneAnmeldung() && c.appKey === form.appKey) form.url = offeneAnmeldung();
  const schritt = (nr, titel, ...inhalt) => h('section', { class: 'karte' }, h('h2', null, `Schritt ${nr}: ${titel}`), ...inhalt);
  return [
    h('div', { class: 'hinweis ruhig' }, h('b', null, 'So funktioniert es'),
      h('small', null, 'Die App legt deinen aktuellen Stand in einen eigenen Ordner deiner Dropbox. Claude liest ihn dort und legt neue Einträge ab. Die App holt sie ab und zeigt dir vor dem Speichern eine Vorschau.'),
      h('small', null, 'Deine Daten liegen dann zusätzlich in deiner Dropbox. Die App sieht dort nur ihren eigenen Ordner.')),
    schritt(1, 'Dropbox-App anlegen (einmalig, am Computer)',
      h('ol', { class: 'aufzaehlung' },
        h('li', null, 'dropbox.com/developers/apps öffnen und „Create app“ wählen.'),
        h('li', null, '„Scoped access“ und „App folder“ auswählen, einen Namen vergeben (z. B. FitnessApp-DeinName) und anlegen.'),
        h('li', null, 'Reiter „Permissions“: files.metadata.read, files.content.read und files.content.write ankreuzen, unten „Submit“.'),
        h('li', null, 'Reiter „Settings“: den „App key“ kopieren.'),
      )),
    schritt(2, 'App key eintragen',
      textFeld({ platzhalter: 'App key (ca. 15 Zeichen)', wert: form.appKey, onChange: async (v) => {
        if (v === form.appKey) return;
        form.appKey = v; form.url = ''; form.code = '';
        await anmeldungVerwerfen(); // anderer Schlüssel: alter Link gilt nicht mehr
        neu();
      } }),
      h('button', { type: 'button', class: 'knopf haupt breit abstand', disabled: !form.appKey, onclick: async () => {
        blur();
        try { form.url = await anmeldungVorbereiten(form.appKey); neu(); } catch (e) { meldung(e.message || String(e)); }
      } }, 'Weiter'),
    ),
    form.url ? schritt(3, 'Bei Dropbox anmelden und Code einfügen',
      h('p', { class: 'klein' }, 'Tippe auf den Knopf, erlaube den Zugriff und kopiere den angezeigten Code. Komm dann hierher zurück und füge ihn gleich ein: Ein Code gilt nur wenige Minuten und nur ein einziges Mal.'),
      h('a', { class: 'knopf breit abstand', href: form.url, target: '_blank', rel: 'noopener' }, 'Bei Dropbox anmelden ↗'),
      h('div', { class: 'abstand' }, textFeld({ platzhalter: 'Code von Dropbox einfügen', wert: form.code, onChange: (v) => { form.code = v; } })),
      h('button', { type: 'button', class: 'knopf haupt breit abstand', disabled: form.beschaeftigt, onclick: async () => {
        blur();
        if (form.beschaeftigt) return; // doppeltes Tippen würde den Code zweimal einlösen
        if (!form.code) { meldung('Bitte den Code von Dropbox einfügen.'); return; }
        form.beschaeftigt = true;
        let fehler = null;
        try {
          await anmeldungAbschliessen(form.code);
          form.url = '';
          meldung('Mit Dropbox verbunden');
          await abgleichen({ stumm: false });
        } catch (e) { fehler = e.message || String(e); }
        form.code = ''; // ein Code ist nach einem Versuch verbraucht
        form.beschaeftigt = false;
        neu();
        if (fehler) melde(fehler);
      } }, 'Verbinden'),
      h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: async () => {
        await anmeldungVerwerfen(); form.url = ''; form.code = '';
        try { form.url = await anmeldungVorbereiten(form.appKey); } catch (e) { meldung(e.message || String(e)); }
        neu();
      } }, 'Neuen Anmeldelink erzeugen'),
    ) : null,
  ];
}

function eingangKarten() {
  if (!S.eingang.length) return [karte('Eingang von Claude', h('p', { class: 'leer' }, 'Keine neuen Einträge'))];
  return S.eingang.map((e) => {
    const weg = async (text) => {
      try { await erledige(e); meldung(text); } catch (f) { meldung(f.message || String(f)); }
      neu();
    };
    return vorschauKarte({
      ergebnis: e.ergebnis, ersetzen: e.ersetzen, state: S.state, auto: istAutoDatei(e.name), titel: e.name,
      abbrechenText: 'Verwerfen',
      onWahl: neu,
      onAbbrechen: async () => { if (await bestaetige(`„${e.name}“ verwerfen? Die Datei wird in den Ordner „erledigt“ verschoben, nichts wird gespeichert.`, 'Verwerfen')) weg('Verworfen'); },
      onUebernehmen: async (neuerStand, anzahl) => {
        await setzeState(neuerStand);
        await erledigeNachSicherung(e); // in der Dropbox verschoben wird erst, wenn die Werte gesichert sind
        meldung(`${anzahl} ${anzahl === 1 ? 'Eintrag' : 'Einträge'} übernommen`);
        neu();
      },
    });
  });
}

/** Auto-Importe des Kurzbefehls: Einstellung und Protokoll (was übersprungen, was übernommen wurde). */
function autoKarte() {
  const e = S.state.einstellungen;
  const haken = h('input', { type: 'checkbox', onchange: () => {
    e.autoImportOhneVorschau = haken.checked;
    speichern('einstellungen');
    meldung(haken.checked ? 'Auto-Importe werden ab jetzt direkt übernommen' : 'Auto-Importe brauchen wieder deine Bestätigung');
  } });
  haken.checked = !!e.autoImportOhneVorschau;
  const protokoll = (S.cloud.protokoll || []).filter((p) => p.art !== 'unveraendert').slice(0, 12);
  const zeile = (p) => {
    if (p.art === 'uebersprungen') {
      return h('li', null, h('span', { class: 'wachs' }, `${p.anzahl} ${p.anzahl === 1 ? 'älterer Auto-Import' : 'ältere Auto-Importe'} für ${deKurz(p.datum)} übersprungen`, h('div', { class: 'klein' }, zeit(p.zeit))));
    }
    return h('li', null, h('span', { class: 'wachs' }, h('b', null, `Auto-Import für ${deKurz(p.datum)} übernommen`),
      (p.felder || []).map((x) => h('div', { class: 'diff' }, `${FELD_NAMEN[x.feld] || x.feld}: `, x.alt === null || x.alt === undefined ? null : [h('s', null, wertText(x.alt, x.feld)), ' → '], h('b', null, wertText(x.neu, x.feld)))),
      (p.geschuetzt || []).map(geschuetztZeile),
      (p.auffaellig || []).map(auffaelligZeile),
      h('div', { class: 'klein' }, zeit(p.zeit))));
  };
  return karte('Auto-Import aus dem Kurzbefehl',
    h('p', { class: 'klein' }, 'Dateien, deren Name mit „import-auto-“ beginnt. Pro Tag zählt nur die neueste; ältere wandern von selbst in den Ordner „erledigt“. Werte, die du selbst eingetragen hast, bleiben stehen. Leerst du ein Feld, darf der Import es wieder füllen.'),
    h('label', { class: 'hakenzeile abstand' }, haken, h('span', { class: 'wachs' }, h('b', null, 'Auto-Importe ohne Vorschau übernehmen'), h('div', { class: 'klein' }, 'Gilt nur für Tageswerte aus diesen Dateien. Alles andere bestätigst du weiterhin selbst.'))),
    protokoll.length ? h('ul', { class: 'liste abstand' }, protokoll.map(zeile)) : h('p', { class: 'klein abstand' }, 'Noch nichts übersprungen oder automatisch übernommen.'),
  );
}

// ---------- Schutz der Sicherung: Rückfrage und ältere Sicherungen (Logik: core/schutz.js, ../cloud.js) ----------

const mz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const umfangText = (u) => (u ? `${mz(u.tage, 'Tag', 'Tage')}, ${mz(u.trainings, 'Training', 'Trainings')}, ${mz(u.essen, 'Essens-Eintrag', 'Essens-Einträge')}, ${mz(u.gesamt, 'Eintrag', 'Einträge')} insgesamt` : 'Umfang nicht lesbar');

async function ausfuehren(fn, text) {
  if (form.beschaeftigt) return;
  form.beschaeftigt = true; neu();
  let fehler = null;
  try { const r = await fn(); form.fruehere = null; meldung(text(r)); } catch (e) { fehler = e.message || String(e); }
  form.beschaeftigt = false; neu();
  if (fehler) melde(fehler);
}

const FRAGE = {
  neu: ['In deiner Dropbox liegt schon eine Sicherung', 'Dieses Gerät ist neu verbunden. Bis du entscheidest, lädt die App nichts hoch und überschreibt nichts.'],
  anderes: ['Ein anderes Gerät hat zuletzt hochgeladen', 'Bis du entscheidest, wird nichts überschrieben. Der nicht gewählte Stand bleibt als ältere Sicherung in der Dropbox.'],
  kleiner: ['Auf diesem Gerät fehlen Daten', 'Dieser Stand ist leer oder deutlich kleiner als die Sicherung in der Dropbox. Er wird nicht von selbst hochgeladen.'],
};

function sperreKarte(s) {
  const [titel, text] = FRAGE[s.art];
  const leer = !s.lokal.gesamt;
  const holen = s.lesbar ? h('button', { type: 'button', class: 'knopf haupt breit abstand', disabled: form.beschaeftigt, onclick: async () => {
    if (!leer && !await bestaetige('Stand aus der Dropbox holen? Er ersetzt die Daten auf diesem Gerät. Der bisherige Stand wird vorher als ältere Sicherung in der Dropbox abgelegt.', 'Stand ersetzen', true)) return;
    ausfuehren(() => standHolen(), (r) => `Wiederhergestellt: ${umfangText(r.umfang)}`);
  } }, leer ? 'Wiederherstellen' : 'Stand aus der Dropbox holen') : null;
  const behalten = h('button', { type: 'button', class: 'knopf breit abstand', disabled: form.beschaeftigt, onclick: async () => {
    if (!await bestaetige(`${leer ? 'Leeren Stand hochladen?' : 'Stand dieses Geräts behalten?'} Er ersetzt die Sicherung in der Dropbox. Die bisherige bleibt dort als ältere Sicherung erhalten.`, leer ? 'Leer hochladen' : 'Behalten', leer)) return;
    ausfuehren(standBehalten, (r) => (r.nachgetragen ? `Behalten, Auto-Importe für ${mz(r.nachgetragen, 'Tag', 'Tage')} nachgetragen` : 'Stand dieses Geräts behalten'));
  } }, leer ? 'Leeren Stand hochladen' : 'Stand dieses Geräts behalten');
  return h('section', { class: 'karte' },
    h('div', { class: 'hinweis info' }, titel, h('small', null, text)),
    h('ul', { class: 'liste' },
      h('li', null, h('span', { class: 'wachs' }, h('b', null, 'In der Dropbox'), h('div', { class: 'klein' }, s.zeit ? `${zeit(s.zeit)}${s.geraet ? `, ${s.geraet}` : ''}` : 'keine aktuelle Sicherung'), h('div', { class: 'klein' }, umfangText(s.umfang)))),
      h('li', null, h('span', { class: 'wachs' }, h('b', null, 'Auf diesem Gerät'), h('div', { class: 'klein' }, leer ? 'keine Daten' : umfangText(s.lokal)))),
    ),
    s.lesbar ? null : h('p', { class: 'klein abstand' }, s.fruehereDa ? 'Die aktuelle Sicherung fehlt oder ist nicht lesbar. Wähle unten eine ältere.' : 'Die Sicherung fehlt oder ist nicht lesbar.'),
    holen, behalten,
    form.beschaeftigt ? h('p', { class: 'klein abstand' }, 'Einen Moment …') : null,
  );
}

function fruehereKarte() {
  const zeile = (d) => {
    const titel = d.art === 'tag' ? de(d.datum) : `${de(d.datum)}, ${d.uhrzeit} Uhr`;
    return h('li', null,
      h('span', { class: 'wachs' }, h('b', null, titel), h('div', { class: 'klein' }, d.art === 'tag' ? 'Stand am Ende des Tages' : 'Ersetzter Stand')),
      h('button', { type: 'button', class: 'knopf schmal', disabled: form.beschaeftigt, 'aria-label': `Sicherung vom ${titel} wiederherstellen`, onclick: async () => {
        if (!await bestaetige(`Sicherung vom ${titel} wiederherstellen? Sie ersetzt alle Daten auf diesem Gerät. Der bisherige Stand wird vorher in der Dropbox abgelegt.`, 'Wiederherstellen')) return;
        ausfuehren(() => standHolen(d.name), (r) => `Wiederhergestellt: ${umfangText(r.umfang)}`);
      } }, 'Holen'));
  };
  return karte('Ältere Sicherungen',
    h('p', { class: 'klein' }, 'Die App hebt den Stand der letzten 14 Tage mit Abgleich auf, dazu die letzten 14 ersetzten Stände.'),
    !form.fruehere ? h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => {
      try { form.fruehere = await fruehereSicherungen(); neu(); } catch (e) { meldung(e.message || String(e)); }
    } }, 'Ältere Sicherungen anzeigen')
      : form.fruehere.length ? h('ul', { class: 'liste abstand' }, form.fruehere.map(zeile))
        : h('p', { class: 'klein abstand' }, 'Noch keine. Die erste entsteht beim ersten Abgleich am nächsten Tag.'),
  );
}

function verbunden() {
  const c = S.cloud;
  const demo = S.modus === 'demo';
  return [
    demo ? h('div', { class: 'hinweis info' }, 'Testdaten-Modus', h('small', null, 'Der Abgleich ist ausgeschaltet, solange du Testdaten ansiehst.')) : null,
    c.fehler ? h('div', { class: 'hinweis warn' }, 'Letzter Abgleich fehlgeschlagen', h('small', null, c.fehler)) : null,
    !demo && c.sperre ? sperreKarte(c.sperre) : null,
    karte('Verbindung',
      h('ul', { class: 'liste' },
        h('li', null, h('span', { class: 'wachs' }, 'Dropbox-Konto'), h('b', null, (c.konto && (c.konto.email || c.konto.name)) || 'verbunden')),
        h('li', null, h('span', { class: 'wachs' }, 'Letzter Abgleich'), h('b', null, zeit(c.letzterAbgleich))),
      ),
      h('button', { type: 'button', class: 'knopf haupt breit abstand', disabled: demo || form.beschaeftigt, onclick: async () => {
        form.beschaeftigt = true; neu();
        await abgleichen({ stumm: false });
        form.beschaeftigt = false; form.fruehere = null; neu();
      } }, form.beschaeftigt ? 'Gleiche ab …' : 'Jetzt abgleichen'),
      h('p', { class: 'klein abstand' }, 'Automatisch beim Öffnen der App und kurz nach jeder Änderung. Die Sicherung in der Dropbox zählt als Sicherung.'),
    ),
    ...(demo ? [] : [fruehereKarte(), ...(c.sperre ? [] : eingangKarten())]),
    autoKarte(),
    karte('So sagst du es Claude',
      h('p', { class: 'klein' }, 'In Claude muss der Dropbox-Connector aktiviert sein. Schreibe einmal zu Beginn eines Chats (oder dauerhaft in die Projekt-Anweisungen):'),
      h('pre', { class: 'block abstand' }, SATZ_FUER_CLAUDE),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => meldung((await kopiere(SATZ_FUER_CLAUDE)) ? 'Kopiert' : 'Kopieren nicht möglich') }, 'Satz kopieren'),
    ),
    h('button', { type: 'button', class: 'knopf gefahr breit', onclick: async () => {
      if (!await bestaetige('Verbindung zur Dropbox trennen? Die Dateien in der Dropbox bleiben erhalten, deine Daten in der App auch.', 'Trennen')) return;
      form.fruehere = null;
      await trennen(); meldung('Verbindung getrennt'); neu();
    } }, 'Verbindung trennen'),
  ];
}

export function cloudScreen() {
  return { titel: 'Abgleich mit Dropbox', zurueck: 'mehr', knoten: h('div', null, istVerbunden() ? verbunden() : einrichten()) };
}
