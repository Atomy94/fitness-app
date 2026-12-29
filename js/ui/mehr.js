// Bildschirm "Mehr": Wochen-Check-in, Gesundheit, Einstellungen, Trainingsplan, Daten.

import { S, heuteIso, neu, speichern, setzeState, wechsleModus, demoZuruecksetzen, allesLoeschen, meldung } from '../store.js';
import { h, karte, zahlFeld, textFeld, datumFeld, diagramm, kopiere, marke } from './dom.js';
import { bestaetige, melde, plusKnopf, sheet } from './bausteine.js';
import { importiereHealthData, dateiKnopf } from './heute.js';
import { quelleKarte, vergleichScreen } from './vergleich.js';
import { VERSION } from '../version.js';
import { wochenWerte, checkinZeilen, checkinText } from '../core/checkin.js';
import { leseImport } from '../core/import.js';
import { vorschauKarte } from './vorschau.js';
import { ereignisKarte } from './ereignisse.js';
import { kraftIndexScreen } from './kraftindex.js';
import { exportText } from '../core/claude-dateien.js';
import { istVerbunden } from '../cloud.js';
import { ZIEL_INFO, zielWert, zielVerlauf, setzeZiel } from '../core/ziele.js';
import { MODUS_NAMEN, modusAm, modusListe, modusTitel, zeitraumText, modusEintragen, modusBeenden, modusFehler, beendenOptionen } from '../core/modus.js';
import { urlaubReferenz, URLAUB_EINHEITEN_START } from '../core/urlaub.js';
import { bandReihe } from '../core/band.js';
import { fotoIntervall, FOTO_INTERVALL_START } from '../core/fotos.js';
import { SAMMLUNGEN, neueId } from '../core/state.js';
import { fmt } from '../core/zahl.js';
import { de, deKurz, montag, plusTage, WT_LANG, istDatum } from '../core/datum.js';

const zurueck = 'mehr';
const blur = () => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };

// ---------- Modus (normal, Minimalversion, Urlaub) ----------

/** Neuer Modus: Formular-Zustand bleibt beim Neuzeichnen erhalten. */
const modusForm = { art: 'urlaub', von: '', bis: '', name: '' };
let beendenOffen = null; // Zeitraum, für den die Beenden-Auswahl offen ist

/** Karte "Modus": Zeiträume ansehen, eintragen, beenden, löschen. Von "Heute" aus über das Banner erreichbar. */
function modusKarte(e, d, sichere) {
  const st = S.state;
  const heute = modusAm(e, d);
  const liste = modusListe(e);
  const uebernehme = async (neuerModus) => {
    const f = modusFehler(neuerModus);
    if (f) { meldung(f); return; }
    const { modi, betroffen } = modusEintragen(e.modi, neuerModus);
    if (betroffen.length && !await bestaetige(`Dieser Zeitraum überschneidet sich mit: ${betroffen.map((x) => `${modusTitel(x.alt)} (${zeitraumText(x.alt)})`).join(', ')}. Dort wird der neue Modus eingesetzt und der andere unterbrochen bzw. gekürzt. Fortfahren?`, 'Fortfahren')) return;
    e.modi = modi;
    Object.assign(modusForm, { von: '', bis: '', name: '' });
    sichere();
  };
  const beenden = async (m, o) => {
    const frage = o.bis === null ? `${modusTitel(m)} (${zeitraumText(m)}) entfernen? Die Tage werden dann wie normale Tage bewertet.`
      : `${modusTitel(m)} beenden? Letzter Tag: ${de(o.bis)}. Ab ${de(plusTage(o.bis, 1))} gilt wieder „Normal“.`;
    if (!await bestaetige(frage, 'Bestätigen')) return;
    e.modi = o.bis === null ? e.modi.filter((x) => x !== m) : modusBeenden(e.modi, m, o.bis);
    beendenOffen = null;
    sichere();
  };
  const offen = (m) => beendenOffen && beendenOffen.von === m.von && beendenOffen.art === m.art;
  const artWahl = h('div', { class: 'knopfreihe' }, ['urlaub', 'minimal'].map((a) => h('button', { type: 'button', class: `knopf schmal${modusForm.art === a ? ' haupt' : ''}`, onclick: () => { modusForm.art = a; neu(); } }, MODUS_NAMEN[a])));
  return karte('Modus',
    h('p', null, h('b', null, `Heute: ${modusTitel(heute)}`), heute ? ` (${zeitraumText(heute)})` : ''),
    h('p', { class: 'klein' }, 'Normal gilt immer, wenn kein Zeitraum eingetragen ist. Nach dem letzten Tag eines Zeitraums gilt automatisch wieder „Normal“. Minimalversion: Minimalwerte für Schritte, Kalorien und Kraft. Urlaubsmodus: Urlaubsziele, kein Wochenplan, jede Krafteinheit zählt, Ziel ist halten.'),
    liste.length ? h('ul', { class: 'liste abstand' }, liste.map((m) => {
      const ref = m.art === 'urlaub' ? urlaubReferenz(st, m) : null;
      const laeuft = m === heute;
      return h('li', { class: 'umbruch' },
        h('span', { class: 'wachs' }, h('b', null, modusTitel(m)), laeuft ? h('span', { class: 'marke akzent abstand-l' }, 'aktiv') : null,
          h('div', { class: 'klein' }, zeitraumText(m)),
          m.art === 'urlaub' ? h('div', { class: 'klein' }, ref === null ? 'Referenzgewicht: noch keins (Ø der 7 Tage vor Beginn)' : `Referenzgewicht ${fmt(ref, 1, true)} kg (Ø der 7 Tage vor Beginn)`) : null),
        (laeuft || m.von > d) && !offen(m) ? h('button', { type: 'button', class: `knopf schmal${laeuft ? ' haupt' : ''}`, onclick: () => { beendenOffen = { von: m.von, art: m.art }; neu(); } }, laeuft ? 'Heute beenden' : 'Entfernen') : null,
        offen(m) ? h('div', { class: 'ganz' },
          beendenOptionen(m, d).map((o) => h('button', { type: 'button', class: `knopf breit abstand-u${o.wahl === 'gestern' ? ' haupt' : ''}`, onclick: () => beenden(m, o) }, o.text)),
          h('button', { type: 'button', class: 'knopf schmal breit', onclick: () => { beendenOffen = null; neu(); } }, 'Abbrechen')) : null,
        !laeuft && m.von <= d ? h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Zeitraum löschen', onclick: async () => { if (await bestaetige(`${modusTitel(m)} (${zeitraumText(m)}) löschen? Die Tage werden danach wie normale Tage bewertet.`, 'Löschen')) { e.modi = e.modi.filter((x) => x !== m); sichere(); } } }, '✕') : null,
      );
    })) : h('p', { class: 'klein abstand' }, 'Noch kein Zeitraum eingetragen.'),
    h('h3', { class: 'abstand' }, 'Zeitraum eintragen'),
    artWahl,
    h('div', { class: 'raster2 abstand' },
      datumFeld({ label: 'Von (inklusive)', wert: modusForm.von || null, onChange: (v) => { modusForm.von = v || ''; } }),
      (() => { const i = h('input', { type: 'date', value: modusForm.bis, onchange: () => { modusForm.bis = i.value || ''; } }); return h('label', { class: 'feld' }, h('span', null, modusForm.art === 'urlaub' ? 'Bis (inklusive)' : 'Bis (leer = bis auf Weiteres)'), i); })(),
    ),
    modusForm.art === 'urlaub' ? textFeld({ platzhalter: 'Name, optional (z. B. Italien)', wert: modusForm.name, onChange: (v) => { modusForm.name = v || ''; } }) : null,
    h('button', { type: 'button', class: 'knopf haupt breit abstand', onclick: () => {
      if (!modusForm.von) { meldung('Bitte das Datum „Von“ eintragen.'); return; }
      uebernehme({ art: modusForm.art, von: modusForm.von, bis: modusForm.bis || null, ...(modusForm.art === 'urlaub' && modusForm.name ? { name: modusForm.name.trim() } : {}) });
    } }, `${MODUS_NAMEN[modusForm.art]} eintragen`),
    h('h3', { class: 'abstand' }, 'Minimalversion: Kraft'),
    h('div', { class: 'raster2' },
      zahlFeld({ label: 'Kraft: Dauer', einheit: 'Min.', wert: e.minimalKraft.minuten, ganz: true, min: 5, max: 120, onChange: (v) => { if (v) { e.minimalKraft.minuten = v; speichern('einstellungen'); } } }),
      zahlFeld({ label: 'Kraft: erste … Übungen', wert: e.minimalKraft.uebungen, ganz: true, min: 1, max: 20, onChange: (v) => { if (v) { e.minimalKraft.uebungen = v; speichern('einstellungen'); } } }),
    ),
    h('h3', { class: 'abstand' }, 'Urlaub: Einheiten'),
    h('p', { class: 'klein' }, 'Diese Einheiten bietet das Training im Urlaub zuerst an. Die ersten beiden wechseln sich ab (vorgeschlagen wird die, die zuletzt nicht dran war). Durch Komma getrennt; die Übungen bearbeitest du unter Mehr → Trainingsplan.'),
    textFeld({ wert: (e.urlaubEinheiten || URLAUB_EINHEITEN_START).join(', '), onChange: (v) => { e.urlaubEinheiten = String(v || '').split(',').map((x) => x.trim()).filter(Boolean); speichern('einstellungen'); } }),
  );
}

// ---------- Info ----------

function infoScreen() {
  const e = S.state.einstellungen;
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
  return { titel: 'Info', zurueck: 'mehr', knoten: h('div', null,
    karte('App', h('p', null, `Version ${VERSION}`), h('p', { class: 'klein abstand-s' }, 'Deine Daten liegen auf diesem Gerät und, wenn verbunden, in deiner eigenen Dropbox.')),
    karte('Produktdaten',
      h('p', null, 'Produktdaten: Open Food Facts, Lizenz ODbL'),
      h('p', { class: 'abstand-s' }, link('https://de.openfoodfacts.org', 'Open Food Facts öffnen')),
      h('p', { class: 'abstand-s' }, link('https://opendatacommons.org/licenses/odbl/1-0/', 'Lizenz ODbL lesen')),
      h('p', { class: 'klein abstand' }, 'Abgefragt wird nur beim Scannen oder Nachschlagen eines neuen Barcodes. Übertragen werden die Barcode-Nummer und die Kennung der App, keine persönlichen Daten.'),
      textFeld({ label: 'Kontakt für Open Food Facts', platzhalter: 'freiwillig', wert: e.offKontakt || '', onChange: (v) => { e.offKontakt = v; speichern('einstellungen'); } }),
      h('p', { class: 'klein' }, 'Open Food Facts bittet Apps um eine Kontaktangabe. Was du hier einträgst, wird bei jeder Abfrage mitgeschickt. Leer lassen ist in Ordnung.')),
    karte('Barcode-Erkennung', h('p', { class: 'klein' }, 'barcode-detector und zxing-wasm (MIT-Lizenz), ZXing-C++ (Apache-Lizenz 2.0). Läuft vollständig auf dem Gerät; Kamerabilder werden nicht gespeichert und nicht übertragen.'),
      h('p', { class: 'abstand-s' }, link('js/fremd/LIZENZEN.txt', 'Lizenztexte'))),
  ) };
}

// ---------- Menü ----------

function menue() {
  const punkt = (ziel, name, text) => h('a', { href: ziel.startsWith('#') ? ziel : `#mehr/${ziel}` }, h('span', { class: 'wachs' }, h('b', null, name), h('div', { class: 'klein' }, text)), h('span', { class: 'pfeil' }, '›'));
  return { titel: 'Mehr', knoten: h('div', null,
    karte(null, h('div', { class: 'liste' },
      punkt('#lebensmittel', 'Lebensmittel', 'Nährwerte pro 100 g und Portionen, suchen und anlegen'),
      punkt('#rezepte', 'Rezepte', 'Frühstück, Mittagessen, Abendessen, Snacks mit Mengen und Nährwerten'),
      punkt('#fotos', 'Fortschrittsfotos', 'Fotos aufnehmen, Vorher/Nachher vergleichen'),
      punkt('checkin', 'Wochen-Check-in', 'Wochenwerte ansehen und für Claude kopieren'),
      punkt('#cloud', 'Claude-Verbindung (Dropbox)', istVerbunden() ? 'Verbunden – Claude kann lesen und Einträge ablegen' : 'Einrichten, damit Claude selbst lesen und ablegen kann'),
      punkt('import', 'Von Claude importieren', 'Datenblock „FITNESS-IMPORT v1“ einfügen'),
      punkt('vergleich', 'Yazio und App', 'Ernährungsquelle wählen, Werte vergleichen'),
      punkt('gesundheit', 'Gesundheit', 'Blutwerte und Supplements'),
      punkt('modus', 'Modus', (() => { const m = modusAm(S.state.einstellungen, heuteIso()); return m ? `Heute: ${modusTitel(m)} (${zeitraumText(m)}) – ändern oder beenden` : 'Heute: Normal – Urlaub oder Minimalversion eintragen'; })()),
      punkt('einstellungen', 'Einstellungen', 'Modus, Ereignisse, Ziele, Grenzwerte, Snacks'),
      punkt('plan', 'Trainingsplan', 'Wochenplan und Übungen bearbeiten'),
      punkt('daten', 'Daten', 'Sicherung, Wiederherstellung, Export, Testdaten'),
      punkt('info', 'Info', 'Version, Produktdaten, Lizenzen'),
    )),
    h('p', { class: 'klein mitte' }, `Version ${VERSION}${S.modus === 'demo' ? ' · Testdaten-Modus' : ''} · Alle Daten liegen nur auf diesem Gerät.`),
  ) };
}

// ---------- Wochen-Check-in ----------

let ciWoche = null;

function checkinScreen() {
  const d = heuteIso();
  if (!ciWoche) ciWoche = montag(d);
  const w = wochenWerte(S.state, ciWoche, d);
  const frei = S.state.checkins[ciWoche] || (S.state.checkins[ciWoche] = {});
  const merke = (feld) => (v) => { frei[feld] = v; speichern('checkins'); };
  const wt = w.wertung;
  const knoten = h('div', null,
    h('div', { class: 'zeile abstand-u' },
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': 'Vorwoche', onclick: () => { ciWoche = plusTage(ciWoche, -7); neu(); } }, '‹'),
      h('b', { class: 'wachs mitte' }, `KW ${w.kw} · ${deKurz(w.montag)}–${de(w.sonntag)}`),
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': 'Folgewoche', disabled: plusTage(ciWoche, 7) > d, onclick: () => { ciWoche = plusTage(ciWoche, 7); neu(); } }, '›'),
    ),
    w.minimal ? h('div', { class: 'hinweis ruhig' }, h('b', null, 'Minimalversion aktiv'), h('small', null, 'Erfolg in dieser Woche: Gewicht und Bauchumfang halten.')) : null,
    karte('Werte der Woche (Mo–So)',
      h('ul', { class: 'liste' }, checkinZeilen(w).map(([name, wert]) => h('li', null, h('span', { class: 'wachs' }, name), h('b', { class: 'rechtsb schmalwert' }, wert)))),
      h('p', { class: 'abstand' }, 'Kalorien-Wochenschnitt: ', wt.kcalSchnitt === null ? '–' : marke(wt.kcalSchnittStatus)),
    ),
    karte('Deine Angaben',
      textFeld({ label: 'Verdauung / Sättigung', wert: frei.verdauung, mehrzeilig: true, onChange: merke('verdauung') }),
      textFeld({ label: 'Besonderheiten', wert: frei.besonderheiten, mehrzeilig: true, onChange: merke('besonderheiten') }),
      h('button', { type: 'button', class: 'knopf haupt breit', onclick: async () => {
        blur();
        const ok = await kopiere(checkinText(wochenWerte(S.state, ciWoche, d), S.state.checkins[ciWoche]));
        meldung(ok ? 'Check-in kopiert – jetzt in Claude einfügen' : 'Kopieren nicht möglich');
      } }, 'Für Claude kopieren'),
    ),
  );
  return { titel: 'Wochen-Check-in', zurueck, knoten };
}

// ---------- Claude-Import ----------

const imp = { text: '', ergebnis: null, ersetzen: {} };

function importScreen() {
  const feld = h('textarea', { rows: 8, placeholder: 'FITNESS-IMPORT v1\n{ "eintraege": [ … ] }', class: 'code', oninput: () => { imp.text = feld.value; } });
  feld.value = imp.text;
  const pruefe = () => { blur(); imp.text = feld.value; imp.ersetzen = {}; imp.ergebnis = leseImport(imp.text); neu(); };
  const teile = [karte('Block von Claude einfügen',
    feld,
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf', onclick: async () => {
        try { feld.value = await navigator.clipboard.readText(); imp.text = feld.value; pruefe(); } catch { meldung('Bitte lange ins Feld tippen und „Einsetzen“ wählen.'); }
      } }, 'Aus Zwischenablage'),
      h('button', { type: 'button', class: 'knopf haupt', onclick: pruefe }, 'Prüfen'),
    ),
    h('p', { class: 'klein abstand' }, 'Es wird erst gespeichert, wenn du nach der Vorschau auf „Übernehmen“ tippst.'),
  )];

  if (imp.ergebnis) {
    teile.push(vorschauKarte({
      ergebnis: imp.ergebnis, ersetzen: imp.ersetzen, state: S.state,
      onWahl: neu,
      onAbbrechen: () => { imp.ergebnis = null; neu(); },
      onUebernehmen: async (neuerStand, anzahl) => {
        await setzeState(neuerStand);
        imp.text = ''; imp.ergebnis = null; imp.ersetzen = {};
        meldung(`${anzahl} ${anzahl === 1 ? 'Eintrag' : 'Einträge'} übernommen`);
        location.hash = '#heute';
      },
    }));
  }
  return { titel: 'Von Claude importieren', zurueck, knoten: h('div', null, teile) };
}

// ---------- Gesundheit ----------

function gesundheitScreen() {
  const st = S.state;
  const d = heuteIso();
  const gruppen = new Map();
  for (const b of st.blutwerte) { if (!gruppen.has(b.name)) gruppen.set(b.name, []); gruppen.get(b.name).push(b); }
  const lage = (b) => (typeof b.wert !== 'number' ? null : typeof b.norm_max === 'number' && b.wert > b.norm_max ? 'hoch' : typeof b.norm_min === 'number' && b.wert < b.norm_min ? 'niedrig' : typeof b.norm_min === 'number' || typeof b.norm_max === 'number' ? 'normal' : null);
  const norm = (b) => (typeof b.norm_min === 'number' && typeof b.norm_max === 'number' ? `Norm ${fmt(b.norm_min, 2)}–${fmt(b.norm_max, 2)}` : typeof b.norm_max === 'number' ? `Norm bis ${fmt(b.norm_max, 2)}` : typeof b.norm_min === 'number' ? `Norm ab ${fmt(b.norm_min, 2)}` : 'kein Normbereich hinterlegt');
  const namen = [...gruppen.keys()].sort((a, b) => {
    const la = lage(gruppen.get(a).sort((x, y) => (x.datum < y.datum ? 1 : -1))[0]);
    const lb = lage(gruppen.get(b).sort((x, y) => (x.datum < y.datum ? 1 : -1))[0]);
    const rang = (l) => (l === 'hoch' || l === 'niedrig' ? 0 : 1);
    return rang(la) - rang(lb) || a.localeCompare(b, 'de');
  });

  const neuB = { datum: d };
  const eingabe = plusKnopf('Blutwert eintragen', () => { const fenster = sheet({ titel: 'Blutwert eintragen', inhalt: [
    textFeld({ label: 'Name (z. B. Ferritin)', wert: '', onChange: (v) => { neuB.name = v; } }),
    datumFeld({ label: 'Datum', wert: d, onChange: (v) => { neuB.datum = v; } }),
    h('div', { class: 'raster2' },
      zahlFeld({ label: 'Wert', wert: null, onChange: (v) => { neuB.wert = v; } }),
      textFeld({ label: 'Einheit', wert: '', onChange: (v) => { neuB.einheit = v; } }),
      zahlFeld({ label: 'Norm ab', wert: null, onChange: (v) => { neuB.norm_min = v; } }),
      zahlFeld({ label: 'Norm bis', wert: null, onChange: (v) => { neuB.norm_max = v; } }),
    ),
    h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
      blur();
      if (!neuB.name || typeof neuB.wert !== 'number') { meldung('Bitte Name und Wert eintragen.'); return; }
      const b = { id: neueId(), datum: neuB.datum, name: neuB.name, wert: neuB.wert, einheit: neuB.einheit || '' };
      if (typeof neuB.norm_min === 'number') b.norm_min = neuB.norm_min;
      if (typeof neuB.norm_max === 'number') b.norm_max = neuB.norm_max;
      st.blutwerte.push(b); speichern('blutwerte'); meldung('Blutwert gespeichert'); fenster.zu(); neu();
    } }, 'Speichern'),
  ] }); });

  const wertKarte = (name) => {
    const liste = gruppen.get(name).sort((a, b) => (a.datum < b.datum ? 1 : -1));
    const b = liste[0];
    const l = lage(b);
    const mitZahl = liste.filter((x) => typeof x.wert === 'number');
    return h('section', { class: 'karte' },
      h('div', { class: 'zeile' },
        h('div', { class: 'wachs' }, h('b', null, name), h('div', { class: 'klein' }, `${de(b.datum)} · ${norm(b)}`)),
        h('div', { class: 'rechtsb' }, h('div', { class: 'kartenzahl' }, `${typeof b.wert === 'number' ? fmt(b.wert, 2) : b.wert_text || '–'} ${b.einheit || ''}`),
          l === 'hoch' ? h('span', { class: 'marke s-rot' }, '↑ über der Norm') : l === 'niedrig' ? h('span', { class: 'marke s-rot' }, '↓ unter der Norm') : l === 'normal' ? h('span', { class: 'marke s-gruen' }, 'in der Norm') : null),
      ),
      mitZahl.length > 1 ? h('div', { class: 'abstand' }, diagramm({ hoehe: 150, stellen: 1, ablesen: { einheit: b.einheit || '', stellen: 2 },
        baender: typeof b.norm_max === 'number' || typeof b.norm_min === 'number' ? [{ von: b.norm_min ?? null, bis: b.norm_max ?? null }] : [],
        hLinien: [typeof b.norm_max === 'number' ? { y: b.norm_max, text: 'Norm bis' } : null, typeof b.norm_min === 'number' ? { y: b.norm_min, text: 'Norm ab' } : null].filter(Boolean),
        serien: [{ klasse: 'c1', radius: 4, punkte: mitZahl.map((x) => ({ x: x.datum, y: x.wert })) }] })) : null,
      h('details', null, h('summary', { class: 'klein' }, `${liste.length} ${liste.length === 1 ? 'Messung' : 'Messungen'}`),
        h('ul', { class: 'liste' }, liste.map((x) => h('li', null,
          h('span', { class: 'wachs' }, `${de(x.datum)}: ${typeof x.wert === 'number' ? fmt(x.wert, 2) : x.wert_text || '–'} ${x.einheit || ''}`, lage(x) === 'hoch' || lage(x) === 'niedrig' ? ' ⚠' : ''),
          h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Löschen', onclick: async () => { if (await bestaetige('Diesen Blutwert löschen?', 'Löschen')) { st.blutwerte = st.blutwerte.filter((y) => y !== x); speichern('blutwerte'); neu(); } } }, '✕'))))),
    );
  };

  const sup = st.einstellungen.supplements || [];
  const neuS = {};
  const supplements = karte('Supplements',
    sup.length ? h('ul', { class: 'liste' }, sup.map((x) => h('li', null,
      h('span', { class: 'wachs' }, h('b', null, x.name), x.info ? h('div', { class: 'klein' }, x.info) : null),
      h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Löschen', onclick: async () => { if (await bestaetige(`„${x.name}“ entfernen?`, 'Entfernen')) { st.einstellungen.supplements = sup.filter((y) => y !== x); speichern('einstellungen'); neu(); } } }, '✕')))) : h('p', { class: 'leer' }, 'Keine Supplements eingetragen'),
    plusKnopf('Supplement hinzufügen', () => { const fenster = sheet({ titel: 'Supplement hinzufügen', inhalt: [
      textFeld({ label: 'Name', wert: '', onChange: (v) => { neuS.name = v; } }),
      textFeld({ label: 'Dosis / Hinweis', wert: '', onChange: (v) => { neuS.info = v; } }),
      h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => { blur(); if (!neuS.name) return; st.einstellungen.supplements = [...sup, { name: neuS.name, info: neuS.info || '' }]; speichern('einstellungen'); fenster.zu(); neu(); } }, 'Hinzufügen')] }); }),
  );

  return { titel: 'Gesundheit', zurueck, knoten: h('div', null,
    h('h2', { class: 'abschnitt' }, 'Blutwerte (auffällige zuerst)'),
    namen.length ? namen.map(wertKarte) : karte(null, h('p', { class: 'leer' }, 'Noch keine Blutwerte')),
    eingabe, supplements,
    h('p', { class: 'klein mitte' }, 'Die Anzeige ersetzt keine ärztliche Beurteilung.'),
  ) };
}

// ---------- Einstellungen ----------

let offenesZiel = null;

function zielZeile(schluessel, d) {
  const st = S.state;
  const info = ZIEL_INFO[schluessel];
  const verlauf = zielVerlauf(st.ziele, schluessel);
  const aktuell = zielWert(st.ziele, schluessel, d);
  const kommend = verlauf.filter((z) => z.gueltig_ab > d);
  const offen = offenesZiel === schluessel;
  const f = { wert: null, ab: d };
  return h('li', { class: 'umbruch' },
    h('span', { class: 'wachs' }, info.name, kommend.length ? h('div', { class: 'klein' }, kommend.map((z) => `ab ${de(z.gueltig_ab)}: ${fmt(z.wert, 1)}`).join(' · ')) : null),
    h('b', null, `${fmt(aktuell, 1)} ${info.einheit}`),
    h('button', { type: 'button', class: 'knopf schmal', onclick: () => { offenesZiel = offen ? null : schluessel; neu(); } }, offen ? 'Schließen' : 'Ändern'),
    offen ? h('div', { class: 'ganz' },
      h('div', { class: 'raster2' },
        zahlFeld({ label: 'Neuer Wert', einheit: info.einheit, wert: null, onChange: (v) => { f.wert = v; } }),
        datumFeld({ label: 'Gültig ab', wert: d, onChange: (v) => { f.ab = v; } }),
      ),
      h('button', { type: 'button', class: 'knopf haupt breit', onclick: () => {
        blur();
        if (typeof f.wert !== 'number') { meldung('Bitte einen Wert eintragen.'); return; }
        setzeZiel(st.ziele, schluessel, f.ab, f.wert); speichern('ziele'); meldung(`Gilt ab ${de(f.ab)}. Frühere Tage behalten das alte Ziel.`); neu();
      } }, 'Speichern'),
      h('p', { class: 'klein abstand' }, 'Bisherige Werte:'),
      h('ul', { class: 'liste' }, verlauf.map((z) => h('li', null, h('span', { class: 'wachs' }, `ab ${de(z.gueltig_ab)}`), h('b', null, `${fmt(z.wert, 1)} ${info.einheit}`),
        verlauf.length > 1 ? h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Eintrag löschen', onclick: async () => { if (await bestaetige('Diesen Eintrag löschen?', 'Löschen')) { st.ziele = st.ziele.filter((x) => x !== z); speichern('ziele'); neu(); } } }, '✕') : null))),
    ) : null,
  );
}

function einstellungenScreen() {
  const st = S.state;
  const e = st.einstellungen;
  const d = heuteIso();
  const gruppen = new Map();
  for (const [k, info] of Object.entries(ZIEL_INFO)) { if (!gruppen.has(info.gruppe)) gruppen.set(info.gruppe, []); gruppen.get(info.gruppe).push(k); }
  const sichere = () => { speichern('einstellungen'); neu(); };
  const minimal = modusKarte(e, d, sichere);

  const phasen = e.phasen && e.phasen.length ? karte('Phasen (aus dem Import)', h('ul', { class: 'liste' }, e.phasen.map((p) => h('li', null,
    h('span', { class: 'wachs' }, h('b', null, `${p.phase}. ${p.name}`), h('div', { class: 'klein' }, `${istDatum(p.from) ? de(p.from) : p.from || ''}${p.to ? ' – ' + (istDatum(p.to) ? de(p.to) : p.to) : ''}${p.expected ? ' · ' + p.expected : ''}`)))))) : null;

  const pfad = karte('Zielpfad Bauchumfang',
    h('div', { class: 'raster2' },
      datumFeld({ label: 'Beginn', wert: e.zielpfad.von, onChange: (v) => { e.zielpfad.von = v; speichern('einstellungen'); } }),
      datumFeld({ label: 'Ziel erreicht am', wert: e.zielpfad.bis, onChange: (v) => { e.zielpfad.bis = v; speichern('einstellungen'); } }),
    ),
    h('p', { class: 'klein' }, 'Start- und Zielwert stehen unten in der Gruppe „Bauchumfang“.'),
  );

  const snackListe = e.snacks || (e.snacks = []);
  const snackZeile = (s, i) => h('div', { class: 'gruppe' },
    h('div', { class: 'zeile' },
      h('div', { class: 'wachs' }, textFeld({ platzhalter: 'Snack (mit Menge)', wert: s.name, onChange: (v) => { s.name = v; speichern('einstellungen'); } })),
      h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Snack löschen', onclick: async () => { if (await bestaetige(`„${s.name || 'Snack'}“ aus der Liste entfernen?`, 'Entfernen')) { snackListe.splice(i, 1); sichere(); } } }, '✕'),
    ),
    h('div', { class: 'planfelder spalten3' },
      zahlFeld({ label: 'kcal', wert: s.kcal ?? null, min: 0, max: 5000, onChange: (v) => { s.kcal = v ?? 0; speichern('einstellungen'); } }),
      zahlFeld({ label: 'Eiweiß g', wert: s.eiweiss_g ?? null, min: 0, max: 500, onChange: (v) => { s.eiweiss_g = v ?? 0; speichern('einstellungen'); } }),
      zahlFeld({ label: 'Fett g', wert: s.fett_g ?? null, min: 0, max: 500, onChange: (v) => { s.fett_g = v ?? 0; speichern('einstellungen'); } }),
    ),
    textFeld({ platzhalter: 'Hinweis (z. B. Tagesgrenze), optional', wert: s.hinweis, onChange: (v) => { if (v) s.hinweis = v; else delete s.hinweis; speichern('einstellungen'); } }),
  );
  const snacks = karte('Snack-Liste für die Abend-Vorschläge',
    h('p', { class: 'klein' }, 'Ab der eingestellten Uhrzeit zeigt „Heute“, was noch fehlt, und schlägt 1–2 dieser Snacks vor. Kein Vorschlag führt über die Obergrenze des Kalorien-Korridors.'),
    zahlFeld({ label: 'Vorschläge ab', einheit: 'Uhr', wert: e.vorschlagAbStunde ?? 20, ganz: true, min: 0, max: 23, onChange: (v) => { e.vorschlagAbStunde = v ?? 20; speichern('einstellungen'); } }),
    snackListe.map(snackZeile),
    h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: () => { snackListe.push({ id: neueId(), name: '', kcal: 0, eiweiss_g: 0, fett_g: 0 }); sichere(); } }, '+ Snack'),
  );

  const kraftindex = karte('Kraft-Index',
    h('p', { class: 'klein' }, 'Welche Übung zu welcher Familie gehört und wie schwer die Varianten zählen. Der Index selbst steht unter Fortschritt → Trends.'),
    h('a', { class: 'knopf breit abstand', href: '#mehr/kraftindex' }, 'Zuordnung und Faktoren'));
  const baender = karte('Bänder (z. B. Klimmzüge mit Band)',
    h('p', { class: 'klein' }, 'Reihenfolge von der stärksten Hilfe zur schwächsten, durch Komma getrennt. Der letzte Eintrag ist das Ziel. Sind beim letzten Mal alle Sätze oben, schlägt das Training das nächste Band vor.'),
    textFeld({ wert: bandReihe(e).join(', '), onChange: (v) => { const l = String(v || '').split(',').map((x) => x.trim()).filter(Boolean); if (l.length >= 2) { e.baender = l; speichern('einstellungen'); } else meldung('Bitte mindestens zwei Bänder angeben.'); } }),
  );

  const fotoKarte = karte('Fortschrittsfotos',
    h('p', { class: 'klein' }, 'Erinnerung auf „Heute“, wenn so viele Tage keine Fotos gemacht wurden.'),
    zahlFeld({ label: 'Erinnern nach', einheit: 'Tagen', wert: fotoIntervall(e), ganz: true, min: 1, max: 365, onChange: (v) => { e.fotoIntervallTage = v ?? FOTO_INTERVALL_START; speichern('einstellungen'); } }),
  );

  return { titel: 'Einstellungen', zurueck, knoten: h('div', null,
    minimal, ereignisKarte(), quelleKarte(), phasen, pfad, snacks, baender, kraftindex, fotoKarte,
    h('p', { class: 'abschnitt' }, 'Ziele und Grenzwerte – Änderungen gelten ab dem gewählten Datum. Vergangene Tage werden weiter mit dem alten Wert bewertet.'),
    [...gruppen].map(([name, keys]) => karte(name, h('ul', { class: 'liste' }, keys.map((k) => zielZeile(k, d))),
      name === 'Schritte' ? h('p', { class: 'klein abstand' }, 'Die Phasen (5.000 → 7.000 → 8.000) sind mehrere Einträge beim „Tagesziel (Phase)“ mit unterschiedlichem Datum.') : null)),
  ) };
}

// ---------- Trainingsplan ----------

const planEdit = { ab: null, gesichert: false };
const TYPEN = [['kraft', 'Kraft (Pflicht)'], ['laufband', 'Laufband'], ['bonus', 'Kraft (Bonus)'], ['fussball', 'Fußball'], ['frei', 'Kein Trainingsziel']];

function planScreen() {
  const e = S.state.einstellungen;
  const plan = e.plan;
  const d = heuteIso();
  if (!planEdit.ab) planEdit.ab = d;
  const einheiten = Object.keys(plan.einheiten);
  const sichere = (neuZeichnen = true) => { speichern('einstellungen'); if (neuZeichnen) neu(); };

  // Vor der ersten Änderung den bisherigen Wochenplan für vergangene Tage aufbewahren.
  const bewahreAltenPlan = () => {
    if (planEdit.gesichert) return;
    planEdit.gesichert = true;
    const bis = plusTage(planEdit.ab, -1);
    if (bis < e.start) return;
    plan.wochenplanAlt = plan.wochenplanAlt || [];
    if (!plan.wochenplanAlt.some((a) => a.bis >= bis)) plan.wochenplanAlt.push({ bis, wochenplan: structuredClone(plan.wochenplan) });
  };

  const wochenZeile = (wt) => {
    const eintrag = plan.wochenplan[wt] || (plan.wochenplan[wt] = { typ: 'frei', text: '' });
    const typ = h('select', { onchange: () => {
      bewahreAltenPlan();
      eintrag.typ = typ.value;
      delete eintrag.kurz; // gehörte zur bisherigen Art
      if (typ.value === 'kraft' || typ.value === 'bonus') eintrag.einheit = eintrag.einheit || einheiten[0]; else { delete eintrag.einheit; delete eintrag.wahl; }
      if (typ.value === 'laufband') eintrag.minuten = eintrag.minuten || 30;
      eintrag.text = typ.value === 'kraft' ? eintrag.einheit : typ.value === 'bonus' ? `${eintrag.einheit} (Bonus)` : typ.value === 'laufband' ? 'Laufband 30 Min.' : typ.value === 'fussball' ? 'Hallenfußball' : 'Kein Trainingsziel';
      sichere();
    } }, TYPEN.map(([v, t]) => h('option', { value: v }, t)));
    typ.value = eintrag.typ || 'frei';
    let einheit = null;
    if (eintrag.typ === 'kraft' || eintrag.typ === 'bonus') {
      einheit = h('select', { onchange: () => { bewahreAltenPlan(); eintrag.einheit = einheit.value; if (eintrag.wahl) eintrag.wahl[0].einheit = einheit.value; sichere(); } }, einheiten.map((n) => h('option', { value: n }, n)));
      einheit.value = eintrag.einheit;
    }
    // Zweite Einheit zur Auswahl: Die App fragt dann beim Start, welche es heute wird.
    let auswahl = null;
    if (einheit) {
      const zweite = h('select', { onchange: () => {
        bewahreAltenPlan();
        if (!zweite.value) delete eintrag.wahl;
        else eintrag.wahl = [{ text: (eintrag.wahl && eintrag.wahl[0].text) || 'Variante 1', einheit: eintrag.einheit }, { text: (eintrag.wahl && eintrag.wahl[1] && eintrag.wahl[1].text) || 'Variante 2', einheit: zweite.value }];
        sichere();
      } }, h('option', { value: '' }, 'keine zweite Einheit'), einheiten.filter((n) => n !== eintrag.einheit).map((n) => h('option', { value: n }, `oder: ${n}`)));
      zweite.value = eintrag.wahl && eintrag.wahl[1] ? eintrag.wahl[1].einheit : '';
      auswahl = h('div', { class: 'abstand' }, zweite,
        eintrag.wahl ? h('div', { class: 'raster2 abstand' }, eintrag.wahl.slice(0, 2).map((w) => textFeld({ platzhalter: `Knopf für ${w.einheit}`, wert: w.text, onChange: (v) => { w.text = v || w.einheit; sichere(false); } }))) : null);
    }
    return h('div', { class: 'gruppe' },
      h('b', null, WT_LANG[wt - 1]),
      h('div', { class: einheit ? 'raster2 abstand-s' : 'abstand-s' }, typ, einheit),
      auswahl,
      h('div', { class: 'abstand' }, textFeld({ platzhalter: 'Anzeigetext', wert: eintrag.text, onChange: (v) => { eintrag.text = v; sichere(false); } })),
      eintrag.typ === 'frei' ? null : h('div', { class: 'abstand-s' }, textFeld({ platzhalter: 'Kurzname auf „Heute“ (optional)', wert: eintrag.kurz, onChange: (v) => { if (v) eintrag.kurz = v; else delete eintrag.kurz; sichere(false); } })),
    );
  };

  const uebungZeile = (name, liste, u, i) => h('div', { class: 'gruppe' },
    h('div', { class: 'zeile' },
      h('div', { class: 'wachs' }, textFeld({ platzhalter: 'Übung', wert: u.name, onChange: (v) => { u.name = v || u.name; sichere(false); } })),
      h('button', { type: 'button', class: 'knopf schmal', 'aria-label': 'Nach oben', disabled: i === 0, onclick: () => { [liste[i - 1], liste[i]] = [liste[i], liste[i - 1]]; sichere(); } }, '↑'),
      h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Übung löschen', onclick: async () => { if (await bestaetige(`„${u.name}“ aus ${name} entfernen?`, 'Entfernen')) { liste.splice(i, 1); sichere(); } } }, '✕'),
    ),
    h('div', { class: 'planfelder' },
      zahlFeld({ label: 'Sätze', wert: u.saetze, ganz: true, min: 1, max: 20, onChange: (v) => { if (v) { u.saetze = v; sichere(false); } } }),
      textFeld({ label: 'Wdh.', wert: u.wdh, platzhalter: '10-12', onChange: (v) => { u.wdh = v; sichere(false); } }),
      zahlFeld({ label: 'kg', wert: u.kg, min: 0, max: 1000, onChange: (v) => { u.kg = v; delete u.kg_text; sichere(false); } }),
      zahlFeld({ label: 'Sek.', wert: u.sek ?? null, ganz: true, min: 0, max: 3600, onChange: (v) => { if (v) u.sek = v; else delete u.sek; sichere(false); } }),
      zahlFeld({ label: 'Pause', wert: u.pause_sek ?? null, platzhalter: String(e.pauseSek), ganz: true, min: 0, max: 600, onChange: (v) => { if (v === null) delete u.pause_sek; else u.pause_sek = v; sichere(false); } }),
    ),
    textFeld({ platzhalter: 'Hinweis (Tempo, Technik …)', wert: u.notiz, onChange: (v) => { if (v) u.notiz = v; else delete u.notiz; sichere(false); } }),
    textFeld({ platzhalter: 'Band (optional, z. B. schwarz)', wert: u.band, onChange: (v) => { if (v) u.band = v; else delete u.band; sichere(false); } }),
    // Anspruchsvollere Version: beim Training per Knopf wählbar. Leere Felder übernimmt sie von der einfachen.
    u.schwer
      ? h('div', { class: 'variante' },
        h('div', { class: 'zeile' },
          h('b', { class: 'wachs klein' }, '↑ Anspruchsvollere Version'),
          h('button', { type: 'button', class: 'knopf schmal gefahr', 'aria-label': 'Anspruchsvollere Version entfernen', onclick: async () => { if (await bestaetige('Anspruchsvollere Version entfernen?', 'Entfernen')) { delete u.schwer; sichere(); } } }, '✕'),
        ),
        textFeld({ platzhalter: 'Name der anspruchsvolleren Übung', wert: u.schwer.name, onChange: (v) => { u.schwer.name = v; sichere(false); } }),
        h('div', { class: 'planfelder spalten3' },
          textFeld({ label: 'Wdh.', wert: u.schwer.wdh, platzhalter: u.wdh || '', onChange: (v) => { if (v) u.schwer.wdh = v; else delete u.schwer.wdh; sichere(false); } }),
          zahlFeld({ label: 'kg', wert: u.schwer.kg ?? null, platzhalter: u.kg ? String(u.kg) : '', min: 0, max: 1000, onChange: (v) => { if (v === null) delete u.schwer.kg; else u.schwer.kg = v; sichere(false); } }),
          zahlFeld({ label: 'Sek.', wert: u.schwer.sek ?? null, ganz: true, min: 0, max: 3600, onChange: (v) => { if (v) u.schwer.sek = v; else delete u.schwer.sek; sichere(false); } }),
        ),
        textFeld({ platzhalter: 'Hinweis zur anspruchsvolleren Version', wert: u.schwer.notiz, onChange: (v) => { if (v) u.schwer.notiz = v; else delete u.schwer.notiz; sichere(false); } }),
      )
      : h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: () => { u.schwer = { name: '' }; sichere(); } }, '+ Anspruchsvollere Version'),
  );

  return { titel: 'Trainingsplan', zurueck, knoten: h('div', null,
    karte('Wochenplan',
      datumFeld({ label: 'Änderungen am Wochenplan gelten ab', wert: planEdit.ab, onChange: (v) => { planEdit.ab = v; planEdit.gesichert = false; } }),
      h('p', { class: 'klein' }, 'Tage davor werden weiter nach dem bisherigen Plan bewertet.'),
      [1, 2, 3, 4, 5, 6, 7].map(wochenZeile),
    ),
    einheiten.map((name) => karte(name,
      plan.einheiten[name].map((u, i) => uebungZeile(name, plan.einheiten[name], u, i)),
      h('button', { type: 'button', class: 'knopf schmal breit abstand', onclick: () => { plan.einheiten[name].push({ name: 'Neue Übung', saetze: 3, wdh: '10', kg: null }); sichere(); } }, '+ Übung'),
    )),
    karte('Zeiten',
      h('div', { class: 'raster2' },
        zahlFeld({ label: 'Einheit höchstens', einheit: 'Min.', wert: plan.maxMinuten, ganz: true, min: 5, max: 240, onChange: (v) => { if (v) { plan.maxMinuten = v; sichere(false); } } }),
        zahlFeld({ label: 'Standard-Pause', einheit: 'Sek.', wert: e.pauseSek, ganz: true, min: 5, max: 600, onChange: (v) => { if (v) { e.pauseSek = v; sichere(false); } } }),
      ),
    ),
  ) };
}

// ---------- Daten ----------

async function sicherungErstellen() {
  const d = heuteIso();
  const daten = {};
  for (const s of SAMMLUNGEN) daten[s] = S.state[s];
  const inhalt = JSON.stringify({ format: 'fitness-sicherung', version: 1, erstellt: new Date().toISOString(), daten }, null, 1);
  const name = `fitness-sicherung-${d}.json`;
  const fertig = () => { S.state.einstellungen.letzteSicherung = d; speichern('einstellungen'); meldung('Sicherung erstellt'); neu(); };
  const herunterladen = () => {
    const url = URL.createObjectURL(new Blob([inhalt], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    fertig();
  };
  try {
    const datei = new File([inhalt], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) {
      await navigator.share({ files: [datei], title: name });
      fertig();
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') { meldung('Sicherung abgebrochen'); return; }
  }
  herunterladen();
}

async function wiederherstellen(datei) {
  let s;
  try { s = JSON.parse(await datei.text()); } catch { await melde('Die Datei ist kein gültiges JSON.'); return; }
  if (!s || s.format !== 'fitness-sicherung' || !s.daten || typeof s.daten.tage !== 'object') { await melde('Das ist keine Sicherungsdatei dieser App.'); return; }
  const tage = Object.keys(s.daten.tage || {}).length;
  if (!await bestaetige(`Sicherung vom ${de(String(s.erstellt).slice(0, 10))} mit ${tage} Tagen und ${(s.daten.trainings || []).length} Einheiten wiederherstellen?\n\nAlle aktuellen Daten in der App werden dadurch ersetzt.`, 'Wiederherstellen')) return;
  await setzeState(s.daten);
  meldung('Sicherung wiederhergestellt');
  neu();
}

function datenScreen() {
  const st = S.state;
  const d = heuteIso();
  const ls = st.einstellungen.letzteSicherung;
  const demo = S.modus === 'demo';
  const kopiereExport = async (tage) => { const ok = await kopiere(exportText(S.state, heuteIso(), tage)); meldung(ok ? 'Export kopiert – jetzt in Claude einfügen' : 'Kopieren nicht möglich'); };
  return { titel: 'Daten', zurueck, knoten: h('div', null,
    demo ? h('div', { class: 'hinweis info' }, 'Testdaten-Modus', h('small', null, 'Alles auf dieser Seite betrifft gerade nur die Testdaten.')) : null,
    karte('Claude',
      h('a', { class: 'knopf haupt breit', href: '#mehr/import' }, 'Von Claude importieren'),
      h('div', { class: 'knopfreihe abstand' },
        h('button', { type: 'button', class: 'knopf', onclick: () => kopiereExport(28) }, 'Export: 4 Wochen'),
        h('button', { type: 'button', class: 'knopf', onclick: () => kopiereExport(0) }, 'Export: alles'),
      ),
      h('p', { class: 'klein abstand' }, 'Der Export landet in der Zwischenablage. Füge ihn im Claude-Chat ein.'),
    ),
    karte('Sicherung',
      h('p', null, ls ? `Letzte Sicherung: ${de(ls)}` : 'Noch keine Sicherung erstellt.'),
      h('button', { type: 'button', class: 'knopf haupt breit abstand', onclick: sicherungErstellen }, 'Sicherung erstellen'),
      h('p', { class: 'klein abstand' }, 'Im Teilen-Menü „In Dateien sichern“ wählen und in iCloud Drive ablegen.'),
      h('div', { class: 'abstand' }, dateiKnopf('Wiederherstellen …', wiederherstellen, 'knopf breit')),
    ),
    karte('Erstbefüllung',
      h('p', { class: 'klein' }, 'Übernimmt Profil, Ziele, Plan, Tageslog, Trainings, Messwerte und Blutwerte aus health-data.json. Ersetzt alle vorhandenen Daten.'),
      h('div', { class: 'abstand' }, dateiKnopf('health-data.json importieren …', async (datei) => {
        if (Object.keys(st.tage).length && !await bestaetige('Alle vorhandenen Daten werden durch den Inhalt der Datei ersetzt. Fortfahren?', 'Ersetzen')) return;
        if (await importiereHealthData(datei)) location.hash = '#heute';
      }, 'knopf breit')),
    ),
    karte('Testdaten',
      h('p', { class: 'klein' }, 'Drei Wochen erfundene Werte, um alle Ansichten zu prüfen. Sie liegen getrennt von deinen echten Daten.'),
      h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => { await wechsleModus(demo ? 'echt' : 'demo'); location.hash = '#heute'; neu(); } }, demo ? 'Zurück zu meinen echten Daten' : 'Testdaten anzeigen'),
      demo ? h('button', { type: 'button', class: 'knopf breit abstand', onclick: async () => { await demoZuruecksetzen(); meldung('Testdaten neu erzeugt'); neu(); } }, 'Testdaten neu erzeugen') : null,
    ),
    karte('Gefahrenbereich',
      h('button', { type: 'button', class: 'knopf gefahr breit', onclick: async () => {
        if (!await bestaetige(demo ? 'Alle Testdaten löschen?' : 'Wirklich ALLE deine Daten in der App löschen? Das lässt sich nur mit einer Sicherung rückgängig machen.', 'Löschen')) return;
        if (!demo && !await bestaetige('Letzte Rückfrage: Alle Daten endgültig löschen?', 'Endgültig löschen')) return;
        await allesLoeschen(); meldung('Daten gelöscht'); location.hash = '#heute'; neu();
      } }, demo ? 'Testdaten löschen' : 'Alle Daten löschen'),
    ),
  ) };
}

export function mehrScreen([sub, von]) {
  if (sub === 'checkin') return checkinScreen();
  if (sub === 'vergleich') return vergleichScreen();
  if (sub === 'kraftindex') return kraftIndexScreen();
  if (sub === 'info') return infoScreen();
  if (sub === 'import') return importScreen();
  if (sub === 'gesundheit') return gesundheitScreen();
  if (sub === 'einstellungen') return einstellungenScreen();
  if (sub === 'modus') return { titel: 'Modus', zurueck: von === 'heute' ? 'heute' : 'mehr', knoten: modusKarte(S.state.einstellungen, heuteIso(), () => { speichern('einstellungen'); neu(); }) };
  if (sub === 'plan') return planScreen();
  if (sub === 'daten') return datenScreen();
  return menue();
}
