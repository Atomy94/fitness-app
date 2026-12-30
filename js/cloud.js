// Abgleich mit dem Dropbox-Ordner (Schnittstelle zu Claude).
// Hochladen: stand.md, rezepte.md, lebensmittel.md, uebungen.md, Sicherung, Anleitung. Abholen: Dateien aus "eingang/".
// Der Nutzer bestätigt jede Datei nach der Vorschau. Einzige Ausnahme: Auto-Importe des Kurzbefehls,
// wenn er die Einstellung "Auto-Importe ohne Vorschau übernehmen" eingeschaltet hat (siehe core/eingang.js).
// Schutz der Sicherung in der Dropbox (seit 1.61): siehe core/schutz.js und pruefe() unten.

import { S, heuteIso, speichernStill, speichereCloud, setzeState, beiAenderung, meldung, neu } from './store.js';
import { pkce, anmeldeUrl, tauscheCode, erneuereToken, dropbox, istKonflikt, DropboxFehler } from './core/dropbox.js';
import { DATEI, LIESMICH_VERSION, standDatei, rezepteDatei, lebensmittelDatei, uebungenDatei, liesmichDatei, sicherungText } from './core/claude-dateien.js';
import { verarbeiteEingang, verschiebeNachErledigt, erledigtNamen, ORDNER_EINGANG } from './core/eingang.js';
import { ORDNER_SICHERUNG, HAUPT, umfang, deutlichKleiner, leseSicherung, ersetztName, fruehere, ueberzaehlig, tagesKopie, istEigene, hindernis, autoNachtragen } from './core/schutz.js';
import { neueId } from './core/state.js';
import { verarbeite } from './core/import.js';
import { deKurz } from './core/datum.js';
import { VERSION } from './version.js';
import { fotosAbgleichen } from './fotos.js';

const f = (...a) => fetch(...a);

export const istVerbunden = () => !!(S.cloud && S.cloud.refreshToken && S.cloud.appKey);
export const aktiv = () => istVerbunden() && S.modus === 'echt';

async function holeToken() {
  const c = S.cloud;
  if (c.accessToken && c.ablauf && c.ablauf - Date.now() > 60000) return c.accessToken;
  const t = await erneuereToken(f, { appKey: c.appKey, refreshToken: c.refreshToken });
  Object.assign(c, t);
  await speichereCloud();
  return c.accessToken;
}
/** Bleibt auch beim Trennen erhalten: Daran erkennt sich dieses Gerät nach dem erneuten Verbinden wieder. */
const kennung = () => (S.cloud && S.cloud.geraet ? { geraet: S.cloud.geraet, versuch: S.cloud.versuch } : {});
const box = () => dropbox(f, holeToken);

/** Schritt 1: liefert die Adresse der Dropbox-Anmeldeseite und merkt sich das Geheimnis. */
export async function anmeldungVorbereiten(appKey) {
  const key = appKey.trim();
  // Eine begonnene Anmeldung wird fortgesetzt (z. B. nach einem Neuladen der App). Würde hier ein
  // neues Geheimnis erzeugt, passte ein schon geholter Code nicht mehr dazu.
  const offen = offeneAnmeldung();
  if (offen && S.cloud.appKey === key) return offen;
  const { verifier, challenge } = await pkce();
  S.cloud = { ...kennung(), appKey: key, verifier, anmeldeUrl: anmeldeUrl(key, challenge), refreshToken: null, accessToken: null };
  await speichereCloud();
  return S.cloud.anmeldeUrl;
}

/** Adresse einer begonnenen, noch nicht abgeschlossenen Anmeldung (oder null). */
export function offeneAnmeldung() {
  const c = S.cloud;
  return c && !c.refreshToken && c.verifier && c.anmeldeUrl ? c.anmeldeUrl : null;
}

/** Verwirft eine begonnene Anmeldung (neuer Link, neues Geheimnis). */
export async function anmeldungVerwerfen() {
  if (S.cloud) { S.cloud = { ...kennung(), appKey: S.cloud.appKey }; await speichereCloud(); }
}

/** Schritt 2: Code von der Dropbox-Seite einlösen. */
export async function anmeldungAbschliessen(code) {
  if (!S.cloud || !S.cloud.verifier) throw new DropboxFehler('Bitte zuerst „Bei Dropbox anmelden“ antippen.');
  const t = await tauscheCode(f, { appKey: S.cloud.appKey, code, verifier: S.cloud.verifier });
  S.cloud = { ...kennung(), appKey: S.cloud.appKey, ...t, verbundenAm: new Date().toISOString(), letzterAbgleich: null, liesmichVersion: 0, konto: null, fehler: null };
  await speichereCloud();
  try { S.cloud.konto = await box().konto(); await speichereCloud(); } catch { /* nur Anzeige */ }
}

export async function trennen() {
  try { if (istVerbunden()) await box().widerrufe(); } catch { /* Verbindung lokal trotzdem entfernen */ }
  S.cloud = S.cloud && S.cloud.appKey ? { ...kennung(), appKey: S.cloud.appKey } : null;
  S.eingang = [];
  await speichereCloud();
}

let laeuft = null;
let geaendert = false;

/** Immer nur ein Vorgang mit der Dropbox: Entscheidungen des Nutzers warten auf einen laufenden Abgleich. */
async function exklusiv(fn) {
  while (laeuft) await laeuft.catch(() => {});
  laeuft = fn().finally(() => { laeuft = null; });
  return laeuft;
}

/** Bricht den Abgleich ohne Fehlermeldung ab (Wechsel auf Testdaten, Verbindung getrennt). */
class Abbruch extends Error {}
function nurEcht(c) {
  if (S.modus !== 'echt' || S.cloud !== c) throw new Abbruch('Abgleich unterbrochen');
}

function geraetName() {
  const ua = (globalThis.navigator && navigator.userAgent) || '';
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android-Gerät' : /Windows|Macintosh|Linux/.test(ua) ? 'Computer' : 'Gerät';
}

/**
 * Vergleicht dieses Gerät mit der Sicherung in der Dropbox. Lädt nichts hoch.
 * Ergebnis: { dateien, haupt, basis, sperre } – sperre ist null, wenn nichts gegen das Hochladen spricht.
 */
async function pruefe(d, c) {
  const dateien = await d.liste(ORDNER_SICHERUNG);
  const haupt = dateien.find((x) => x.name === HAUPT) || null;
  let sicherung = null;
  if (haupt && (haupt.rev !== c.rev || !c.umfang)) sicherung = leseSicherung(await d.herunterladen(DATEI.sicherung));
  nurEcht(c);
  const eigen = !!haupt && istEigene(c, haupt, sicherung, S.state);
  if (eigen && (c.rev !== haupt.rev || !c.umfang)) {
    c.rev = haupt.rev;
    c.umfang = sicherung ? umfang(sicherung.daten) : null;
  }
  const basis = eigen || !haupt ? c.umfang || null : sicherung ? umfang(sicherung.daten) : null;
  const lokal = umfang(S.state);
  const alte = fruehere(dateien);
  const art = hindernis({ c, haupt, eigen, fruehereDa: alte.length > 0, basis, lokal });
  if (!art) return { dateien, haupt, basis, sperre: null };
  const lesbar = haupt ? eigen || !!sicherung : false;
  return { dateien, haupt, basis, sperre: {
    art, lesbar, rev: haupt ? haupt.rev : null, zeit: haupt ? haupt.geaendert : null, geraet: (sicherung && sicherung.geraet_name) || null, umfang: basis, lokal, fruehereDa: alte.length > 0,
  } };
}

/** Hält den Abgleich an, bis der Nutzer entschieden hat. Hochgeladen und verschoben wird bis dahin nichts. */
async function haltAn(c, sperre, stumm) {
  const neueSperre = !c.sperre || c.sperre.art !== sperre.art || c.sperre.rev !== sperre.rev;
  c.sperre = sperre;
  c.fehler = null;
  await speichereCloud();
  if (!stumm || neueSperre) meldung('Dropbox-Abgleich angehalten – bitte entscheiden');
  return { ok: false, neu: 0, sperre, neueSperre, fehler: null };
}

/**
 * Dropbox-Zugriff für den Eingang: Verschieben nach "erledigt/" wird nur vorgemerkt und erst nachgeholt, wenn die
 * Sicherung mit den übernommenen Werten in der Dropbox liegt. Dateien, die der Nutzer schon übernommen hat und die
 * nur noch darauf warten (c.erledigen), sind im Eingang nicht mehr zu sehen.
 */
function vorgemerkt(d, c) {
  const spaeter = [];
  const wartend = new Set((c.erledigen || []).flatMap((e) => [e, ...(e.mit || [])]).map((e) => `${e.pfad}|${e.geaendert}`));
  return {
    ...d,
    async liste(ordner) {
      const alle = await d.liste(ordner);
      return ordner === ORDNER_EINGANG ? alle.filter((x) => !wartend.has(`${x.pfad}|${x.geaendert}`)) : alle;
    },
    async verschiebe(von, nach) { spaeter.push([von, nach]); },
    async nachholen() { for (const [von, nach] of spaeter.splice(0)) await d.verschiebe(von, nach); },
  };
}

function abgleichFehler(e, c, stumm) {
  if (e instanceof Abbruch) return { ok: false, neu: 0, abgebrochen: true, fehler: null };
  const text = e instanceof DropboxFehler ? e.message : `Abgleich fehlgeschlagen: ${e && e.message ? e.message : e}`;
  if (!(e instanceof DropboxFehler && e.offline)) c.fehler = text;
  if (e instanceof DropboxFehler && e.status === 401) { c.refreshToken = null; c.accessToken = null; }
  if (!stumm) meldung(text);
  return { ok: false, neu: 0, fehler: text };
}

/**
 * Gleicht den Ordner ab. stumm = keine Meldungen (automatischer Abgleich).
 * Ergebnis: { ok, neu: Anzahl neuer Dateien im Eingang, sperre: wartet auf eine Entscheidung, fehler }.
 */
export function abgleichen({ stumm = true } = {}) {
  if (!aktiv()) return Promise.resolve({ ok: false, neu: 0, fehler: 'nicht verbunden' });
  if (laeuft) return laeuft;
  return exklusiv(async () => {
    const c = S.cloud;
    try {
      geaendert = false;
      if (!c.geraet) { c.geraet = neueId(); await speichereCloud(); }
      const d = box();
      const jetzt = new Date();

      // Zuerst der Schutz: Baut dieses Gerät auf der Sicherung in der Dropbox auf, und ist sein Stand vollständig?
      const p = await pruefe(d, c);
      if (p.sperre) return await haltAn(c, p.sperre, stumm);
      c.sperre = null;

      // Dann der Eingang: Auto-Importe aufräumen (und, wenn eingestellt, übernehmen),
      // damit die anschließend hochgeladenen Dateien schon den neuen Stand zeigen.
      const v = vorgemerkt(d, c);
      const e = await verarbeiteEingang({ box: v, state: S.state, bekannt: S.eingang, autoOhneVorschau: !!S.state.einstellungen.autoImportOhneVorschau, jetzt });
      nurEcht(c);
      const uebernommen = e.protokoll.filter((x) => x.art === 'uebernommen');
      if (e.geaendert) {
        // Auf den JETZT aktuellen Stand anwenden: Eingaben während des Abgleichs bleiben erhalten.
        let stand = S.state;
        for (const x of uebernommen) stand = verarbeite(stand, x.eintraege, { auto: true }).state;
        S.state = stand;
        await speichernStill();
        nurEcht(c);
      }
      S.eingang = e.eingang;
      const neue = e.neue;
      if (e.protokoll.length) c.protokoll = [...e.protokoll.map(({ eintraege, ...x }) => ({ ...x, zeit: jetzt.toISOString() })).reverse(), ...(c.protokoll || [])].slice(0, 30);

      // Alle Inhalte in einem Zug aus demselben Stand erzeugen: Was danach passiert (Löschen, Testdaten), betrifft sie nicht mehr.
      const stand = S.state;
      const groesse = umfang(stand);
      if (deutlichKleiner(p.basis, groesse)) { // während des Abgleichs gelöscht
        const s = (await pruefe(d, c)).sperre;
        if (s) return await haltAn(c, s, stumm);
        throw new Abbruch('Stand hat sich geändert');
      }
      const wartend = c.erledigen || [];
      // Eine leere App legt keine Sicherung an (außer der Nutzer hat sich ausdrücklich für den leeren Stand entschieden).
      const sichern = groesse.gesamt > 0 || !!p.haupt;
      if (sichern) {
        const zeit = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(jetzt);
        const sicherung = sicherungText(stand, jetzt.toISOString(), { geraet: c.geraet, geraet_name: geraetName() });
        const texte = [
          [DATEI.stand, standDatei(stand, heuteIso(), zeit, VERSION)],
          [DATEI.rezepte, rezepteDatei(stand, heuteIso())],
          [DATEI.lebensmittel, lebensmittelDatei(stand, heuteIso())],
          [DATEI.uebungen, uebungenDatei(stand, heuteIso())],
        ];

        // Vor dem Ersetzen: die bisherige Sicherung unter ihrem Datum ablegen bzw. einen verworfenen Stand aufheben.
        if (p.haupt) {
          const kopie = tagesKopie(p.dateien, heuteIso());
          if (kopie) await d.kopiere(DATEI.sicherung, `${ORDNER_SICHERUNG}/${kopie}`);
          if (c.aufheben) await d.kopiere(DATEI.sicherung, `${ORDNER_SICHERUNG}/${ersetztName(jetzt.getTime())}`);
        }
        c.versuch = jetzt.toISOString();
        await speichereCloud();
        try {
          // Nur, wenn dort noch genau die geprüfte Fassung liegt. War ein anderes Gerät schneller, wird neu gefragt.
          c.rev = await d.hochladen(DATEI.sicherung, sicherung, p.haupt ? p.haupt.rev : null);
        } catch (f) {
          const s = istKonflikt(f) ? (await pruefe(d, c)).sperre : null;
          if (s) return await haltAn(c, s, stumm);
          throw f;
        }
        c.umfang = groesse;
        c.aufheben = false;
        await speichereCloud();

        // Ab hier sind die übernommenen Werte sicher: Eingangsdateien dürfen nach "erledigt/".
        await v.nachholen();
        if (wartend.length) {
          const namen = await erledigtNamen(d);
          for (const x of wartend) {
            try { await verschiebeNachErledigt(d, x, namen, jetzt); } catch (f) { if (!(f instanceof DropboxFehler && /not_found/.test(f.code))) throw f; }
            c.erledigen = c.erledigen.filter((y) => y !== x);
          }
          await speichereCloud();
        }
        for (const [pfad, text] of texte) await d.hochladen(pfad, text);
        const danach = fruehere(await d.liste(ORDNER_SICHERUNG));
        for (const n of ueberzaehlig(danach)) await d.loesche(`${ORDNER_SICHERUNG}/${n}`);
      }
      if (c.liesmichVersion !== `${VERSION}/${LIESMICH_VERSION}`) {
        await d.hochladen(DATEI.liesmich, liesmichDatei());
        c.liesmichVersion = `${VERSION}/${LIESMICH_VERSION}`;
      }

      // Fortschrittsfotos (eigener Ordner fotos/, nicht Teil der Sicherungsdatei)
      const fo = await fotosAbgleichen(d);

      c.letzterAbgleich = jetzt.toISOString();
      c.fehler = null;
      await speichereCloud();
      if (sichern && S.modus === 'echt') {
        // Die Sicherung in der Dropbox zählt als Sicherung.
        S.state.einstellungen.letzteSicherung = heuteIso();
        await speichernStill('einstellungen');
      }
      const auto = uebernommen.length ? `Auto-Import übernommen (${uebernommen.map((x) => deKurz(x.datum)).join(', ')})` : '';
      if (!stumm) meldung([neue ? `${neue} neue ${neue === 1 ? 'Datei' : 'Dateien'} im Eingang` : '', auto].filter(Boolean).join(' · ') || 'Abgeglichen');
      else if (neue || auto) meldung([neue ? `${neue} neue ${neue === 1 ? 'Datei' : 'Dateien'} im Eingang` : '', auto].filter(Boolean).join(' · '));
      return { ok: true, neu: neue, geaendert: e.geaendert || fo.runter > 0, fehler: null };
    } catch (e) {
      const r = abgleichFehler(e, c, stumm);
      if (!r.abgebrochen && S.cloud === c) await speichereCloud();
      return r;
    }
  });
}

/** Verschiebt eine verworfene Datei nach "erledigt/". */
export async function erledige(eintrag) {
  const d = box();
  // Liegt dort schon eine Datei gleichen Namens, bekommt die neue einen Zeitstempel im Namen.
  await verschiebeNachErledigt(d, eintrag, await erledigtNamen(d));
  S.eingang = S.eingang.filter((e) => e !== eintrag);
}

/** Eine übernommene Datei: verschwindet sofort aus der Liste, wird aber erst verschoben, wenn ihre Werte gesichert sind. */
export async function erledigeNachSicherung(eintrag) {
  const schlicht = (e) => ({ name: e.name, pfad: e.pfad, geaendert: e.geaendert, mit: (e.mit || []).map(schlicht) });
  S.cloud.erledigen = [...(S.cloud.erledigen || []), schlicht(eintrag)];
  S.eingang = S.eingang.filter((e) => e !== eintrag);
  await speichereCloud();
}

// ---------- Entscheidungen des Nutzers ----------

/** Ältere Sicherungen in der Dropbox, neueste zuerst (siehe fruehere() in core/schutz.js). */
export async function fruehereSicherungen() {
  return fruehere(await box().liste(ORDNER_SICHERUNG));
}

/** Führt eine Entscheidung aus und gleicht danach ab. Fehler werden geworfen; dann ist nichts verändert. */
async function entscheide(fn) {
  if (!aktiv()) throw new DropboxFehler('Die Dropbox ist nicht verbunden.');
  const ergebnis = await exklusiv(async () => {
    const c = S.cloud;
    const r = await fn(box(), c);
    c.sperre = null;
    await speichereCloud();
    return r;
  });
  return { ...ergebnis, abgleich: await abgleichen({ stumm: true }) };
}

/**
 * Ersetzt den Stand dieses Geräts durch eine Sicherung aus der Dropbox (ohne Angabe: die neueste).
 * Der bisherige Stand wird vorher als eigene Datei in der Dropbox abgelegt.
 */
export function standHolen(name = HAUPT) {
  return entscheide(async (d, c) => {
    const haupt = (await d.liste(ORDNER_SICHERUNG)).find((x) => x.name === HAUPT) || null;
    const sicherung = leseSicherung(await d.herunterladen(`${ORDNER_SICHERUNG}/${name}`));
    if (!sicherung) throw new DropboxFehler('Diese Sicherung ist nicht lesbar. Bitte eine ältere wählen.');
    nurEcht(c);
    const abgelegt = umfang(S.state).gesamt > 0;
    if (abgelegt) {
      const jetzt = new Date();
      await d.hochladen(`${ORDNER_SICHERUNG}/${ersetztName(jetzt.getTime())}`, sicherungText(S.state, jetzt.toISOString(), { geraet: c.geraet, geraet_name: geraetName() }), null);
      nurEcht(c);
    }
    const groesse = umfang(sicherung.daten);
    await setzeState(sicherung.daten);
    // Übernommene, aber noch nicht gesicherte Eingangsdateien gelten wieder als offen: Ihre Werte fehlen im geholten Stand.
    c.erledigen = [];
    S.eingang = [];
    // Ältere Sicherung geholt: Die neueste wird vor dem Ersetzen aufgehoben, außer sie ist der eben abgelegte Stand.
    c.aufheben = name !== HAUPT && !(abgelegt && haupt && haupt.rev === c.rev);
    c.rev = haupt ? haupt.rev : null;
    c.umfang = groesse;
    return { umfang: groesse };
  });
}

/** Behält den Stand dieses Geräts; die Sicherung in der Dropbox wird vor dem Ersetzen aufgehoben. */
export function standBehalten() {
  return entscheide(async (d, c) => {
    const s = c.sperre;
    if (!s) return { nachgetragen: 0 };
    let nachgetragen = 0;
    if (s.art !== 'kleiner' && s.lesbar && umfang(S.state).gesamt) {
      // Auto-Importe, die das andere Gerät abgeholt hat, liegen nicht mehr im Eingang: aus dessen Stand nachtragen.
      const fremd = leseSicherung(await d.herunterladen(DATEI.sicherung));
      nurEcht(c);
      const r = autoNachtragen(S.state, fremd && fremd.daten);
      nachgetragen = r.tage;
      if (r.tage) { S.state = r.state; await speichernStill(); nurEcht(c); }
    }
    c.rev = s.rev;
    c.umfang = umfang(S.state);
    c.aufheben = !!s.rev;
    return { nachgetragen };
  });
}

// ---------- automatischer Abgleich ----------

let wartet = null;
const ruhig = () => !document.querySelector('[data-laeuft]') && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));

async function automatisch() {
  if (!aktiv() || !navigator.onLine) return;
  const r = await abgleichen({ stumm: true });
  if (((r.ok && (r.neu || r.geaendert)) || r.neueSperre) && ruhig()) neu();
}

/** Beim Start aufrufen: gleicht ab beim Öffnen, beim Zurückkehren und kurz nach Änderungen. */
export function starteAutomatik() {
  beiAenderung(() => {
    if (!aktiv()) return;
    geaendert = true;
    clearTimeout(wartet);
    wartet = setTimeout(automatisch, 15000);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (geaendert) { clearTimeout(wartet); automatisch(); } // letzter Versuch vor dem Schließen
      return;
    }
    const letzter = S.cloud && S.cloud.letzterAbgleich ? Date.parse(S.cloud.letzterAbgleich) : 0;
    if (Date.now() - letzter > 120000) automatisch();
  });
  setTimeout(automatisch, 1500);
}
