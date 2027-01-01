// Navigation im Ganzen: startet in der unteren Leiste, folgt allen Links wie ein Nutzer
// und ruft jede Funktion, die bis 1.44 unter „Mehr“ lag, einmal an ihrem neuen Platz auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dom-nachbau.mjs';

// ---------- Browser-Ersatz: Fenster, Zwischenablage, Speicher (nur im Arbeitsspeicher) ----------
const K = Object.getPrototypeOf(document.createElement('i'));
Object.assign(K, {
  showModal() { this.open = true; }, close() { this.open = false; if (this.hoerer.close) this.hoerer.close(); },
  blur() {}, focus() {}, select() {}, click() { if (this.hoerer.click) this.hoerer.click({}); }, querySelector() { return null; }, querySelectorAll() { return []; },
});
Object.defineProperty(K, 'classList', { get() { return { add() {}, remove() {}, toggle() {} }; } });
Object.defineProperty(K, 'dataset', { get() { return (this.daten ||= {}); } });
window.matchMedia = () => ({ matches: true });
window.scrollTo = () => {};
globalThis.requestAnimationFrame = () => 0;
globalThis.location = { hash: '', hostname: 'localhost', search: '' };
const ablage = { localStorage: {}, text: '', geteilt: null };
globalThis.localStorage = { getItem: (k) => ablage.localStorage[k] ?? null, setItem: (k, v) => { ablage.localStorage[k] = String(v); }, removeItem: (k) => { delete ablage.localStorage[k]; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
  clipboard: { writeText: async (t) => { ablage.text = t; }, readText: async () => ablage.text },
  canShare: () => true, share: async ({ files }) => { ablage.geteilt = files[0]; } } });
const banken = {};
globalThis.indexedDB = { open(name) {
  const m = (banken[name] ||= new Map());
  const anfrage = { result: { createObjectStore() {}, transaction() {
    const tx = { objectStore: () => ({
      get: (k) => { const a = {}; queueMicrotask(() => { a.result = structuredClone(m.get(k)); a.onsuccess(); }); return a; },
      put: (v, k) => m.set(k, structuredClone(v)), delete: (k) => m.delete(k), clear: () => m.clear() }) };
    setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
    return tx;
  } } };
  queueMicrotask(() => anfrage.onsuccess());
  return anfrage;
} };

document.documentElement = document.createElement('html');
document.querySelector ||= () => null;
document.addEventListener ||= () => {};
await import('../js/thema.js'); // läuft im Browser schon im <head>
const { heute } = await import('../js/core/datum.js');
const { S, laden, wechsleModus, verbinde, raeumeAuf } = await import('../js/store.js');
const { uebungsSchluessel } = await import('../js/core/state.js');
const { SCREENS } = await import('../js/ui/bildschirme.js');
const { teileVon, UMGEZOGEN } = await import('../js/core/navigation.js');
const { umschalter } = await import('../js/ui/bausteine.js');

const meldungen = [];
verbinde({ zeichne: () => {}, meldung: (t) => meldungen.push(t) });
const warte = () => new Promise((ok) => { setTimeout(ok, 15); });
const text = (k) => (k.tag === null ? k.text : k.kinder.map(text).join(' '));

async function zeige(adresse) {
  const [name, ...arg] = adresse.split('/').map(decodeURIComponent);
  const r = SCREENS[name](arg);
  await warte();
  const teile = r.zurueck ? null : teileVon(name);
  return { ...r, knoten: teile ? { links: links(umschalter(teile, name)).concat(links(r.knoten)), el: r.knoten } : { links: links(r.knoten), el: r.knoten } };
}
const links = (el) => [el, ...el.alle(() => true)].filter((k) => k.tag === 'a' && (k.attrs.href || '').startsWith('#')).map((k) => k.attrs.href.slice(1));
const leiste = [...readFileSync('index.html', 'utf8').match(/<nav id="nav"[\s\S]*?<\/nav>/)[0].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);

// Einträge gleicher Art (Tage, Einheiten, Übungen …) reicht je einer
const art = (a) => a.replace(/^(tag|essen|rezepte|lebensmittel)\/(?!neu$)[^/]+/, '$1/*').replace(/^(training\/\w+)\/.*/, '$1/*');

async function erkunde() {
  const gesehen = new Map();
  const offen = leiste.map((a) => [a, 'Leiste']);
  while (offen.length) {
    const [a, von] = offen.shift();
    if (gesehen.has(art(a))) continue;
    assert.ok(SCREENS[a.split('/')[0]], `${von} verlinkt auf unbekannten Bildschirm ${a}`);
    const r = await zeige(a);
    gesehen.set(art(a), { a, von, r });
    offen.push(...r.knoten.links.map((l) => [l, a]));
  }
  return gesehen;
}

const knopf = (el, name) => {
  const k = el.alle((x) => (x.tag === 'button') && x.hoerer.click && (text(x).includes(name) || x.attrs['aria-label'] === name))[0];
  assert.ok(k, `Knopf „${name}“ fehlt`);
  return k;
};
const tippe = async (el, name) => { knopf(el, name).hoerer.click({}); await warte(); };
const fensterAuf = () => document.body.klasse('sheet').at(-1);
/** Tippt auf einen Knopf, erwartet ein Fenster mit diesem Titel und schließt es wieder. */
const oeffnetFenster = (name, titel = name) => async (el) => {
  await tippe(el, name);
  const f = fensterAuf();
  assert.ok(f, `„${name}“ öffnet kein Fenster`);
  assert.equal(f.attrs['aria-label'], titel);
  f.close();
};
const zeigt = (...worte) => async (el) => { for (const w of worte) assert.ok(text(el).includes(w), `„${w}“ fehlt`); };
const feld = (label) => { return (el) => { const l = el.alle((k) => k.tag === 'label' && text(k).includes(label))[0]; assert.ok(l, `Feld „${label}“ fehlt`); return l.alle((k) => k.tag === 'input')[0]; }; };
const aendert = (label, wert, lese) => async (el) => { const i = feld(label)(el); i.value = wert; i.hoerer.change({}); assert.equal(lese(), Number(wert)); };

// [Funktion, neuer Platz, Aufruf]
const FUNKTIONEN = [
  ['Lebensmittel', 'lebensmittel', zeigt('+ Neues Lebensmittel')],
  ['Lebensmittel anlegen', 'lebensmittel/neu', zeigt('Name')],
  ['Rezepte', 'rezepte', zeigt('Frühstück', 'Mittag', 'Abend')],
  ['Rezept anlegen', 'rezepte', async (el) => { const n = S.state.rezepte.length; await tippe(el, '+ Neues Rezept'); assert.equal(S.state.rezepte.length, n + 1); assert.match(location.hash, /^#rezepte\/.+\/bearbeiten$/); }],
  ['Essens-Vorlagen', 'essen', oeffnetFenster('Vorlagen')],
  ['Tageswerte eintragen', 'essen', oeffnetFenster('Tageswerte eintragen')],
  ['Fotos aufnehmen und vergleichen', 'fotos', zeigt('Vorne', 'Seite', 'Hinten', 'Vorher / Nachher', 'Alle Termine', 'Wo liegen die Fotos?')],
  ['Foto-Erinnerung', 'fotos', aendert('Erinnern nach', '21', () => S.state.einstellungen.fotoIntervallTage)],
  ['Check-in ansehen', 'checkin', zeigt('Werte der Woche', 'Verdauung / Sättigung', 'Besonderheiten')],
  ['Check-in kopieren', 'checkin', async (el) => { ablage.text = ''; await tippe(el, 'Für Claude kopieren'); assert.match(ablage.text, /KW|Woche/); }],
  ['Check-in an Claude schicken', 'checkin', async (el) => { ablage.text = ''; await tippe(el, 'An Claude schicken'); assert.match(ablage.text, /WOCHEN-CHECK-IN/); }],
  ['Tagesstand an Claude schicken', 'heute', async (el) => { ablage.text = ''; await tippe(el, 'An Claude schicken'); assert.match(ablage.text, /^TAGESSTAND/); }],
  ['Messungen', 'fortschritt', oeffnetFenster('Messung eintragen')],
  ['Trends', 'trends', zeigt('Alles auf einer Zeitachse')],
  ['Kalender', 'kalender', zeigt('Diese Woche')],
  ['Schlaf', 'schlaf', zeigt('Ruhepuls')],
  ['Ziel ändern', 'mehr/ziele', async (el) => { await tippe(el, 'Ändern'); assert.match(text((await zeige('mehr/ziele')).knoten.el), /Gültig ab/); }],
  ['Zielpfad Bauchumfang', 'mehr/ziele', zeigt('Zielpfad Bauchumfang', 'Ziel erreicht am')],
  ['Snack-Liste', 'mehr/ziele', async (el) => { const n = S.state.einstellungen.snacks.length; await tippe(el, '+ Snack'); assert.equal(S.state.einstellungen.snacks.length, n + 1); }],
  ['Snack-Uhrzeit', 'mehr/ziele', aendert('Vorschläge ab', '19', () => S.state.einstellungen.vorschlagAbStunde)],
  ['Ereignisse', 'mehr/ereignisse', oeffnetFenster('Ereignis anlegen')],
  ['Modus eintragen', 'mehr/modus', async (el) => { meldungen.length = 0; await tippe(el, 'eintragen'); assert.match(meldungen[0], /„Von“/); }],
  ['Minimalversion: Kraft', 'mehr/modus', aendert('Kraft: Dauer', '25', () => S.state.einstellungen.minimalKraft.minuten)],
  ['Urlaub: Einheiten', 'mehr/modus', zeigt('Urlaub: Einheiten')],
  ['Wochenplan', 'mehr/plan', zeigt('Wochenplan', 'Montag', 'Sonntag')],
  ['Übung hinzufügen', 'mehr/plan', async (el) => { const l = Object.values(S.state.einstellungen.plan.einheiten)[0], n = l.length; await tippe(el, '+ Übung'); assert.equal(l.length, n + 1); }],
  ['Standard-Pause', 'mehr/plan', aendert('Standard-Pause', '75', () => S.state.einstellungen.pauseSek)],
  ['Bänder', 'mehr/plan', zeigt('Bänder (z. B. Klimmzüge mit Band)')],
  ['Kraft-Index: Zuordnung', 'mehr/kraftindex', zeigt('Bandfaktoren', 'Zählt nicht')],
  ['Import', 'mehr/import', async (el) => { await tippe(el, 'Prüfen'); assert.match(text((await zeige('mehr/import')).knoten.el), /Block von Claude einfügen/); }],
  ['Abgleich mit Dropbox', 'cloud', zeigt('App key')],
  ['Export: 4 Wochen', 'mehr/export', async (el) => { ablage.text = ''; await tippe(el, 'Export: 4 Wochen'); assert.match(ablage.text, /^FITNESS-EXPORT v1/); }],
  ['Export: alles', 'mehr/export', async (el) => { ablage.text = ''; await tippe(el, 'Export: alles'); assert.match(ablage.text, /^FITNESS-EXPORT v1/); }],
  ['Sicherung erstellen', 'mehr/sicherung', async (el) => { await tippe(el, 'Sicherung erstellen'); ablage.sicherung = await ablage.geteilt.text(); assert.equal(JSON.parse(ablage.sicherung).format, 'fitness-sicherung'); }],
  ['Wiederherstellen', 'mehr/sicherung', async (el) => {
    const i = feld('Wiederherstellen …')(el);
    i.files = [{ text: async () => ablage.sicherung }];
    S.state.rezepte = [];
    i.hoerer.change({}); await warte();
    const f = fensterAuf();
    f.alle((k) => k.tag === 'button' && text(k) === 'Wiederherstellen')[0].hoerer.click({}); await warte();
    assert.ok(S.state.rezepte.length > 0);
  }],
  ['Erstbefüllung', 'mehr/sicherung', async (el) => assert.equal(feld('health-data.json importieren')(el).attrs.type, 'file')],
  ['Testdaten', 'mehr/sicherung', zeigt('Zurück zu meinen echten Daten', 'Testdaten neu erzeugen')],
  ['Alle Daten löschen (nur mit Rückfrage)', 'mehr/sicherung', oeffnetFenster('Testdaten löschen', 'Alle Testdaten löschen?')],
  ['Ernährungsquelle', 'mehr/vergleich', zeigt('Ernährungsquelle', 'Automatisch', 'Yazio')],
  ['Blutwerte', 'mehr/blutwerte', oeffnetFenster('Blutwert eintragen')],
  ['Supplements', 'mehr/supplements', oeffnetFenster('Supplement hinzufügen')],
  ['Darstellung hell/dunkel', 'mehr/darstellung', async (el) => { await tippe(el, 'Hell'); assert.equal(globalThis.thema.lese(), 'hell'); await tippe(el, 'Dunkel'); assert.equal(globalThis.thema.lese(), 'dunkel'); }],
  ['Info', 'mehr/info', zeigt('Version', 'Open Food Facts', 'Kontakt für Open Food Facts', 'Lizenztexte')],
];

test('Jede Funktion ist über die Leiste erreichbar und lässt sich aufrufen', async () => {
  await laden();
  await wechsleModus('demo');
  const gesehen = await erkunde();
  const fehler = [];
  for (const [name, platz, rufeAuf] of FUNKTIONEN) {
    if (!gesehen.has(platz)) { fehler.push(`${name}: ${platz} ist von keinem Bildschirm aus verlinkt`); continue; }
    try { await rufeAuf((await zeige(platz)).knoten.el); } catch (e) { fehler.push(`${name}: ${e.message}`); }
    document.body.klasse('sheet').forEach((f) => f.close());
  }
  assert.deepEqual(fehler, []);
  // kein Bildschirm, der nur noch über seine Adresse erreichbar ist
  assert.deepEqual(Object.keys(SCREENS).filter((s) => ![...gesehen.keys()].some((a) => a.split('/')[0] === s)), []);
  for (const { a, r } of gesehen.values()) assert.doesNotMatch(r.knoten.el.outerHTML, /undefined|NaN|\[object/, a);
});

test('Laufen eintragen: Zeit, Tempo, Schmerz-Check', async () => {
  const { el } = (await zeige(`training/cardio/Laufen/${heute()}`)).knoten;
  el.alle((k) => k.tag === 'div').forEach((k) => { k.querySelector = () => null; });
  const setze = (label, wert) => { const i = feld(label)(el); i.value = wert; if (i.hoerer.input) i.hoerer.input({}); i.hoerer.change({}); };
  setze('Strecke', '5'); setze('Zeit', '3600'); setze('Ø-Puls', '140');
  assert.match(text(el), /7:12 min\/km · 8,3 km\/h/);
  await tippe(el, 'Nein');
  await tippe(el, 'Speichern');
  const t = S.state.trainings.at(-1);
  assert.deepEqual([t.art, t.km, t.zeit_sek, t.dauer_min, t.puls_schnitt, t.schmerz], ['Laufen', 5, 2160, 36, 140, 'nein']);
});

test('„Mehr“ hat genau drei Gruppen mit der bestätigten Zuordnung', async () => {
  const { el } = (await zeige('mehr')).knoten;
  const gruppen = el.klasse('karte').map((k) => [text(k.kinder[0]), links(k)]);
  assert.deepEqual(gruppen, [
    ['Einstellungen', ['mehr/ziele', 'mehr/ereignisse', 'mehr/modus', 'mehr/plan', 'mehr/darstellung']],
    ['Daten', ['mehr/import', 'cloud', 'mehr/export', 'mehr/sicherung', 'mehr/vergleich']],
    ['Gesundheit', ['mehr/blutwerte', 'mehr/supplements']]]);
  assert.doesNotMatch(text(el), /Entwickler/);
});

test('Alte Adressen führen auf einen eigenen Bildschirm, nicht aufs Menü', async () => {
  for (const [alt, neu] of Object.entries(UMGEZOGEN)) {
    const r = await zeige(neu);
    assert.notEqual(r.titel, 'Mehr', alt);
  }
});

test('Knopf „ⓘ“: vor dem Start, im Live-Training, in der gespeicherten Einheit und im Übungsverlauf', async () => {
  await wechsleModus('demo');
  const einheit = Object.keys(S.state.einstellungen.plan.einheiten)[0];
  const t = S.state.trainings.find((x) => x.typ === 'kraft' && (x.uebungen || []).length);
  const pruefe = async (adresse, anzahl) => {
    const { el } = (await zeige(adresse)).knoten;
    const k = el.klasse('infoknopf');
    assert.equal(k.length, anzahl, adresse);
    k[0].hoerer.click({});
    const f = fensterAuf();
    assert.equal(`Ausführung: ${f.attrs['aria-label']}`, k[0].attrs['aria-label']);
    assert.equal(f.klasse('ausfuehrung').length, 1);
    f.close();
    return el;
  };
  const start = `training/start/${encodeURIComponent(einheit)}`;
  const el = await pruefe(start, S.state.einstellungen.plan.einheiten[einheit].length);
  await pruefe(`training/einheit/${t.id}`, t.uebungen.length);
  await pruefe(`training/uebung/${encodeURIComponent(uebungsSchluessel(t.uebungen[0].name))}`, 1);
  await tippe(el, 'Training starten');
  S.entwurf.pauseBis = Date.now() + 60000;
  const vorher = structuredClone(S.entwurf);
  await pruefe(start, S.entwurf.uebungen.length);
  assert.deepEqual(S.entwurf, vorher, 'Trainingszeit und Satzpause laufen unverändert weiter');
  S.entwurf = null;
  raeumeAuf();
});

test('„mind.“: nicht in den drei Kacheln auf „Heute“ (gleiche Höhe), aber weiter unter „Essen“ und in der Tagesansicht', async () => {
  await wechsleModus('demo');
  const d = heute();
  S.state.essen[d] = [{ id: 'mind', mahlzeit: 'Snacks', art: 'lebensmittel', ref: 'x', name: 'Test', menge: 100, einheit: 'g', gramm: 100, werte: { kcal: 100, eiweiss_g: 5, fett_g: 2 }, erstellt: `${d}T10:00:00` },
    { id: 'voll', mahlzeit: 'Snacks', art: 'lebensmittel', ref: 'y', name: 'Test 2', menge: 100, einheit: 'g', gramm: 100, werte: { kcal: 100, eiweiss_g: 5, fett_g: 2, ballaststoffe_g: 3 }, erstellt: `${d}T10:00:00` }];
  const kacheln = async (adresse) => (await zeige(adresse)).knoten.el.klasse('kennzahlen')[0];
  const k = await kacheln('heute');
  assert.match(text(k), /Ballaststoffe/);
  assert.equal(k.klasse('mind').length, 0);
  assert.ok((await kacheln('essen')).klasse('mind').length > 0);
  assert.match(text((await zeige(`tag/${d}`)).knoten.el), /mind\. 3/);
});

test('Trainingsübersicht: Vorschaubilder je Übung, höchstens 6 Kacheln, „+N“ für den Rest, Symbol ohne Bild', async () => {
  await wechsleModus('demo');
  const u = (name) => ({ name, saetze: 3, wdh: '10' });
  const reihe = async (namen) => {
    S.state.einstellungen.plan.einheiten = { Test: namen.map(u) };
    return (await zeige('training')).knoten.el.klasse('evorschau')[0].kinder;
  };
  const sechs = ['Liegestütze', 'Latzug', 'Dips', 'Goblet Squat', 'Fantasieübung', 'Rudern Langhantel'];
  const a = await reihe(sechs);
  assert.equal(a.length, 6);
  assert.equal(a[0].attrs.src, 'bilder/uebungen/mini/liegestuetze.webp');
  assert.equal(a[5].attrs.src, 'bilder/uebungen/mini/rudern-langhantel.webp');
  assert.match(a[4].attrs.class, /^kachel /, 'ohne Bild das bisherige Symbol');
  const b = await reihe([...sechs, 'Seitheben', 'Seitstütz']);
  assert.equal(b.length, 6);
  assert.equal(text(b[5]), '+3');
});

test('„Steigerung je Übung“: kleines Vorschaubild, ohne Bild das Symbol; auf „Training“ und „Fortschritt“', async () => {
  await wechsleModus('demo');
  const u = (name) => ({ name, saetze: [{ wdh: 10, kg: 10 }] });
  S.state.trainings = [{ id: 't', typ: 'kraft', datum: '2026-12-10', einheit: 'Test', uebungen: [u('Latzug'), u('Fantasieübung')] }];
  for (const adresse of ['training', 'fortschritt']) {
    const el = (await zeige(adresse)).knoten.el;
    const zeile = (name) => el.alle((k) => String(k.attrs.href || '').startsWith('#training/uebung/') && text(k).includes(name))[0].kinder[0];
    assert.equal(zeile('Latzug').attrs.src, 'bilder/uebungen/mini/latzug.webp', adresse);
    assert.equal(zeile('Latzug').attrs.class, 'vkachel klein');
    assert.match(zeile('Fantasieübung').attrs.class, /^kachel .*klein$/, adresse);
  }
  const cardio = (await zeige('training')).knoten.el.klasse('ckachel');
  assert.ok(cardio.length && cardio.every((k) => /^kachel /.test(k.kinder[0].attrs.class)), 'Cardio-Knöpfe behalten Symbole');
});

test('Formulare mit „Speichern“ sind gekennzeichnet, damit Rückkehr, Abgleich und Update sie nicht leeren', async () => {
  const gekennzeichnet = async (adresse) => (await zeige(adresse)).knoten.el.alle((k) => 'data-formular' in k.attrs).length + ('data-formular' in (await zeige(adresse)).knoten.el.attrs ? 1 : 0);
  for (const a of ['training/cardio/Spaziergang', 'lebensmittel/neu']) assert.ok(await gekennzeichnet(a), a);
  for (const a of ['heute', 'training', 'lebensmittel']) assert.equal(await gekennzeichnet(a), 0, a); // dort wird sofort gespeichert
});

/** Uhr verstellen: globale Zeit = jetzt + versatz (ms). */
const EchtDate = Date;
const stelleUhr = (versatz) => { globalThis.Date = versatz ? class extends EchtDate { constructor(...a) { if (a.length) super(...a); else super(EchtDate.now() + versatz); } static now() { return EchtDate.now() + versatz; } } : EchtDate; };

test('Training über Mitternacht behält Dauer und Zeiten; vergessenes Training und Nachtrag nicht', async () => {
  const einheit = Object.keys(S.state.einstellungen.plan.einheiten)[0];
  const halbZwoelf = EchtDate.parse('2027-02-01T23:30:00+01:00') - EchtDate.now(), MIN = 60000;
  try {
    for (const [name, minuten, live] of [['über Mitternacht', 40, true], ['vergessen', 13 * 60, false]]) {
      S.state.trainings = S.state.trainings.filter((t) => t.datum < '2027-02-01');
      S.entwurf = null;
      stelleUhr(halbZwoelf);
      await tippe((await zeige(`training/start/${encodeURIComponent(einheit)}/2027-02-01`)).knoten.el, 'Training starten');
      const satz = S.entwurf.uebungen[0].saetze[0];
      Object.assign(satz, { fertig: true, wdh: 10 });
      stelleUhr(halbZwoelf + minuten * MIN);
      const el = (await zeige(`training/start/${encodeURIComponent(einheit)}/2027-02-01`)).knoten.el;
      assert.equal(text(el).includes('Nachtrag für'), !live, name);
      await tippe(el, 'Training beenden und speichern');
      knopf(fensterAuf(), 'Beenden').hoerer.click({});
      await warte();
      const t = S.state.trainings.find((x) => x.datum === '2027-02-01' && x.typ === 'kraft');
      assert.ok(t, `${name}: gespeichert`);
      assert.deepEqual([t.dauer_min, (t.start || '').slice(0, 16), (t.ende || '').slice(0, 16)], live ? [40, '2027-02-01T23:30', '2027-02-02T00:10'] : [null, '', ''], name);
    }
    // Nachtrag: der Tag ist beim Anlegen schon vorbei
    S.entwurf = null;
    await tippe((await zeige(`training/start/${encodeURIComponent(einheit)}/2027-01-31`)).knoten.el, 'Sätze eintragen');
    assert.equal(S.entwurf.live, false);
  } finally { stelleUhr(0); S.entwurf = null; raeumeAuf(); }
});

test('Wochenplan an zwei Tagen geändert, ohne die App zu schließen: Tage dazwischen behalten ihren Plan', async () => {
  const { planTag } = await import('../js/core/ziele.js');
  const { plusTage, wochentag } = await import('../js/core/datum.js');
  const e = S.state.einstellungen, sicher = structuredClone(e.plan), d = heute(), TAG = 86400000;
  const gestern = plusTage(d, -1), wt = wochentag(d);
  const aendere = async (typ) => {
    const { el } = (await zeige('mehr/plan')).knoten;
    const s = el.alle((k) => k.tag === 'select' && text(k).includes('Kein Trainingsziel'))[wt - 1];
    s.value = typ; s.hoerer.change({ target: s }); await warte();
  };
  const art = (datum) => (planTag({ ...e, modi: [] }, datum) || { typ: 'frei' }).typ;
  try {
    e.start = '2026-01-01'; e.plan.wochenplanAlt = [];
    const vorher = art(plusTage(d, -7));
    await aendere('laufband');
    await aendere('kraft'); // zweite Änderung am selben Tag: kein zweiter Eintrag
    assert.deepEqual(e.plan.wochenplanAlt.map((a) => a.bis), [gestern]);
    stelleUhr(5 * TAG);
    await aendere('frei');
    assert.deepEqual(e.plan.wochenplanAlt.map((a) => a.bis), [gestern, plusTage(d, 4)]);
    assert.deepEqual([art(plusTage(d, -7)), art(d), art(plusTage(d, 7))], [vorher, 'kraft', 'frei']);
  } finally { stelleUhr(0); e.plan = sicher; }
});
