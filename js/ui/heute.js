// Bildschirm "Heute": Ringe, Schritte, Plan, die drei Bereiche und die Schnelleingabe.

import { setzeSchein } from './bausteine.js';
import { tagesLage } from '../core/lage.js';
import { S, heuteIso, neu, setzeState, wechsleModus, speichern, meldung } from '../store.js';
import { h, karte, ring, punkt, STATUS_TEXT } from './dom.js';
import { tagFormular, einheitText } from './tag.js';
import { symbol, kachel } from './symbole.js';
import { tagBewertung, naehrwerte } from '../core/bewertung.js';
import { ausHealthData } from '../core/erstimport.js';
import { fmt } from '../core/zahl.js';
import { planAuswahl } from '../core/ziele.js';
import { abendVorschlag } from '../core/vorschlag.js';
import { tagWertung, streak } from '../core/wertung.js';
import { wertungBlock } from './wertung.js';
import { schlafKarte } from './schlaf.js';
import { kcalStatus, eiweissStatus, sonntagsMessungOffen } from '../core/bewertung.js';
import { de, WT_LANG, wochentag, MONATE, stundeBerlin, diffTage, minutenBerlin } from '../core/datum.js';
import { schlafHinweis } from '../core/schlaf.js';
import { urlaubHeute, rueckkehr, urlaubEinheiten, urlaubVorschlag, gesternStudio, studioText } from '../core/urlaub.js';
import { modusTitel, modusAm, zeitraumText } from '../core/modus.js';
import { fotosFaellig, fotoIntervall, morgenUrlaub } from '../core/fotos.js';
import { fotos } from '../fotos.js';

const vz = (n, st = 1) => (n === null || n === undefined ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n), st, true)}`);

/** Urlaub: Training ohne Wochenplan – Studio-Zähler, Vorschlag A/B, Hinweis nach einem Studio-Tag. */
function urlaubTrainingKarte(b, d, u) {
  const vorschlag = urlaubVorschlag(S.state, d);
  const andere = urlaubEinheiten(S.state.einstellungen).filter((n) => n !== vorschlag);
  const heuteKraft = b.einheiten.some((e) => e.typ === 'kraft' && !e.ersetzt);
  const knoepfe = S.entwurf
    ? h('a', { class: 'knopf haupt breit', href: `#training/start/${encodeURIComponent(S.entwurf.einheit)}/${S.entwurf.datum}` }, 'Training fortsetzen')
    : h('div', null,
      vorschlag ? h('a', { class: 'knopf haupt breit', href: `#training/start/${encodeURIComponent(vorschlag)}` }, `${vorschlag} öffnen (Vorschlag)`) : null,
      andere.length ? h('div', { class: 'knopfreihe abstand' }, andere.map((n) => h('a', { class: 'knopf schmal', href: `#training/start/${encodeURIComponent(n)}` }, n))) : null,
      h('a', { class: 'knopf schmal breit abstand', href: `#training/cardio/Spaziergang/${d}` }, 'Spaziergang eintragen'));
  return karte('Training im Urlaub',
    h('div', { class: 'ukopf' }, kachel('Krafttraining'), h('div', { class: 'wachs' }, h('p', { class: 'fett' }, studioText(u)), h('div', { class: 'klein' }, 'Kein Wochenplan: Jeder Tag mit Krafteinheit ist grün, alle anderen grau.'))),
    b.einheiten.length ? h('div', { class: 'liste' }, b.einheiten.map((e) => h('a', { href: `#training/einheit/${e.id}` }, h('span', { class: 'wachs' }, `✓ ${einheitText(e)}`), h('span', { class: 'pfeil' }, '›')))) : null,
    !heuteKraft && gesternStudio(S.state, d) ? h('div', { class: 'hinweis warn abstand' }, 'Gestern Studio – heute lieber Spaziergang.') : null,
    !heuteKraft ? h('div', { class: 'abstand' }, knoepfe) : null,
  );
}

/** Urlaub: Gewicht und Bauchumfang gegen die Referenz vor dem Urlaub (grün innerhalb der erlaubten Abweichung). */
function haltenKarte(u) {
  const zeile = (name, diff, status, einheit, text) => h('li', null, h('span', { class: 'wachs' }, name, h('div', { class: 'klein' }, text)),
    diff === null ? h('span', { class: 'klein' }, 'noch kein Vergleich') : h('span', { class: `marke s-${status}` }, `${vz(diff)} ${einheit}`));
  return karte('Ziel: halten',
    h('ul', { class: 'liste' },
      zeile('Gewicht', u.gewichtDiff, u.gewichtStatus, 'kg', u.referenz === null ? 'Keine Referenz: in den 7 Tagen vor dem Urlaub kein Gewicht eingetragen.' : `Ø im Urlaub ${u.gewichtSchnitt === null ? '–' : fmt(u.gewichtSchnitt, 1, true) + ' kg'} · Referenz ${fmt(u.referenz, 1, true)} kg (Ø der 7 Tage davor)`),
      zeile('Bauchumfang', u.bauchDiff, u.bauchStatus, 'cm', u.bauchVorher ? `vor dem Urlaub ${fmt(u.bauchVorher.bauch_cm, 1)} cm (${de(u.bauchVorher.datum)})` : 'keine Messung vor dem Urlaub'),
    ),
    h('p', { class: 'klein abstand' }, 'Grün heißt: innerhalb der erlaubten Abweichung (Mehr → Einstellungen → Urlaubsmodus).'),
  );
}

/** Erster Tag nach dem Urlaub. */
function rueckkehrKarte(r) {
  const zeile = (name, wert) => h('li', null, h('span', { class: 'wachs' }, name), h('b', null, wert));
  return karte(`Willkommen zurück${r.modus.name ? ` aus ${r.modus.name}` : ''}`,
    h('ul', { class: 'liste' },
      zeile('Gewicht', `${r.referenz === null ? '–' : fmt(r.referenz, 1, true) + ' kg'} → ${r.gewichtJetzt === null ? '–' : fmt(r.gewichtJetzt, 1, true) + ' kg'}`),
      zeile('Studio-Einheiten', `${r.studio} von ${r.ziel}`),
      zeile('Ø Schritte', r.schritte === null ? '–' : fmt(r.schritte)),
      zeile('Ø Kalorien', r.kcal === null ? '–' : `${fmt(r.kcal)} kcal`),
    ),
    h('div', { class: 'hinweis info abstand' }, 'Morgen früh Bauch messen und Fortschrittsfotos machen',
      h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'), h('a', { class: 'knopf schmal', href: '#fortschritt' }, 'Bauchumfang'))),
    h('p', { class: 'klein abstand' }, 'Mehr Gewicht nach der Reise ist meist Wasser. Bewertet wird der Schnitt nach 7 Tagen.'),
  );
}

/** Liest eine gewählte health-data.json ein und ersetzt den Stand. */
export async function importiereHealthData(datei) {
  let daten;
  try {
    daten = JSON.parse(await datei.text());
  } catch {
    meldung('Die Datei ist kein gültiges JSON.');
    return false;
  }
  try {
    const { state, bericht } = ausHealthData(daten, heuteIso());
    await setzeState(state);
    alert(`Import abgeschlossen:\n\n• ${bericht.join('\n• ')}`);
    return true;
  } catch (e) {
    alert(`Import nicht möglich: ${e.message}`);
    return false;
  }
}

export function dateiKnopf(text, onDatei, klasse = 'knopf haupt breit') {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { if (input.files[0]) await onDatei(input.files[0]); input.value = ''; } });
  return h('label', { class: klasse }, text, input);
}

function willkommen() {
  return karte('Willkommen',
    h('p', null, 'Die App ist noch leer. Übernimm deine bisherigen Daten aus der Datei health-data.json (sie bleibt nur auf diesem Gerät).'),
    h('div', { class: 'abstand' }, dateiKnopf('health-data.json auswählen', async (d) => { if (await importiereHealthData(d)) neu(); })),
    h('div', { class: 'knopfreihe abstand' },
      h('button', { type: 'button', class: 'knopf schmal', onclick: async () => { await wechsleModus('demo'); neu(); } }, 'Testdaten ansehen'),
      h('button', { type: 'button', class: 'knopf schmal', onclick: () => { S.state.einstellungen.eingerichtet = true; speichern('einstellungen'); neu(); } }, 'Ohne Import starten'),
    ),
  );
}

/** Streak: gute Tage in Folge (mit Flamme), längster Streak und Stand des Wochen-Jokers. */
function streakZeile(d) {
  const r = streak(S.state, d);
  const tage = (n) => `${n} ${n === 1 ? 'guter Tag' : 'gute Tage'}`;
  return h('a', { class: `streak${r.aktuell > 0 ? ' an' : ''}`, href: '#kalender' },
    symbol('flamme'),
    h('div', { class: 'wachs' },
      h('b', null, r.aktuell > 0 ? `${tage(r.aktuell)} in Folge` : 'Noch kein Streak'),
      h('div', { class: 'klein' }, `Längster: ${tage(r.laengster)} · Joker diese Woche: ${r.jokerFrei ? 'noch frei' : 'verbraucht'}`),
      r.heuteOffen ? h('div', { class: 'klein' }, `Heute zählt mit, sobald ${fmt(tagWertung(S.state, d, d).schwelle)} % erreicht sind.`) : null,
    ),
    h('span', { class: 'streakzahl' }, r.aktuell),
  );
}

/** Ab dem Abend: was heute noch fehlt und 1–2 passende Snacks aus der Liste in den Einstellungen. */
function vorschlagKarte(b) {
  const e = S.state.einstellungen;
  if (stundeBerlin() < (e.vorschlagAbStunde ?? 20)) return null;
  const v = abendVorschlag(b.tag, b.ziele, e.snacks);
  if (v.status === 'keine_daten') return karte('Für heute noch', h('p', { class: 'klein' }, 'Noch keine Tageswerte aus Yazio. Sobald Kalorien und Eiweiß eingetragen sind, rechnet die App hier aus, was fehlt.'));
  if (v.status === 'erreicht') return karte('Für heute noch', h('p', { class: 'erfolg' }, 'Ziele erreicht – heute nichts mehr nötig.'));
  const zeile = (name, wert) => h('li', null, h('span', { class: 'wachs' }, name), h('b', null, wert));
  return karte('Für heute noch',
    h('ul', { class: 'liste' },
      v.fehlt.kcal > 0 ? zeile('Fehlt bis zum grünen Bereich', `${fmt(v.fehlt.kcal)} kcal`) : null,
      v.fehlt.eiweiss > 0 ? zeile(`Fehlt bis ${fmt(b.ziele.eiweiss.min)} g Eiweiß`, `${fmt(v.fehlt.eiweiss)} g`) : null,
      zeile('Noch frei bis zur Obergrenze', `${fmt(v.frei.kcal)} kcal${v.frei.fett === null ? '' : ` · ${fmt(v.frei.fett, 1)} g Fett`}`),
    ),
    v.status === 'nichts_passt'
      ? h('p', { class: 'klein abstand' }, 'Kein Snack aus deiner Liste passt mehr unter die Obergrenze.')
      : v.liste.map((x, i) => h('div', { class: 'vorschlag' },
        h('div', { class: 'unr' }, `Vorschlag ${i + 1}`),
        h('b', null, x.snacks.map((s) => s.name).join(' + ')),
        h('div', { class: 'klein' }, `+${fmt(x.kcal)} kcal · +${fmt(x.eiweiss)} g Eiweiß · +${fmt(x.fett, 1)} g Fett`),
        h('div', { class: 'chips' },
          h('span', { class: `chip marke s-${kcalStatus(x.danach.kcal, b.ziele.kcal)}` }, `danach ${fmt(x.danach.kcal)} kcal`),
          h('span', { class: `chip marke s-${eiweissStatus(x.danach.eiweiss, b.ziele.eiweiss)}` }, `${fmt(x.danach.eiweiss)} g Eiweiß`)),
        x.snacks.filter((s) => s.hinweis).map((s) => h('div', { class: 'klein abstand-s' }, s.hinweis)),
      )),
    h('p', { class: 'klein abstand' }, 'Rein gerechnet aus deiner Snack-Liste (Mehr → Einstellungen). Gegessenes trägst du in Yazio ein.'),
  );
}

function planKarte(b, d) {
  const p = b.plan;
  const mk = S.state.einstellungen.minimalKraft || { minuten: 20, uebungen: 3 };
  let text = 'Ruhetag – kein Trainingsziel';
  let knopf = null;
  if (p) {
    text = p.text || p.einheit || '';
    if (p.typ === 'kraft' || p.typ === 'bonus') {
      if (b.minimal && p.typ === 'kraft') text += ` – Minimalversion: ${mk.minuten} Min., die ersten ${mk.uebungen} Übungen`;
      const auswahl = planAuswahl(p);
      if (S.entwurf) knopf = h('a', { class: 'knopf haupt breit', href: `#training/start/${encodeURIComponent(S.entwurf.einheit)}/${S.entwurf.datum}` }, 'Training fortsetzen');
      else if (auswahl.length > 1) {
        // Mehrere Einheiten zur Auswahl (z. B. Samstag: alleine oder im Studio): erst fragen
        knopf = h('div', null, h('p', { class: 'klein abstand-u' }, 'Wie trainierst du heute?'),
          h('div', { class: 'knopfreihe' }, auswahl.map((w) => h('a', { class: 'knopf haupt', href: `#training/start/${encodeURIComponent(w.einheit)}` }, w.text))));
      } else knopf = h('a', { class: 'knopf haupt breit', href: `#training/start/${encodeURIComponent(p.einheit)}` }, `${p.einheit} öffnen`);
    } else if (p.typ === 'laufband') {
      if (b.minimal) text += ' (Minimalversion: ohne Wertung)';
      knopf = h('a', { class: 'knopf haupt breit', href: `#training/cardio/Laufband/${d}` }, 'Laufband eintragen');
    } else if (p.typ === 'fussball') {
      if (b.tag.fussball === false) text += ` – ausgefallen: Spaziergang ab ${b.ziele.spaziergangMin} Min. zählt als Ersatz`;
      knopf = b.tag.fussball === false
        ? h('a', { class: 'knopf haupt breit', href: `#training/cardio/Spaziergang/${d}` }, 'Spaziergang eintragen')
        : h('a', { class: 'knopf haupt breit', href: `#training/cardio/${encodeURIComponent('Hallenfußball')}/${d}` }, 'Fußball eintragen');
    }
  }
  const erledigt = b.training === 'gruen' || b.training === 'gelb';
  const bild = !p ? 'ruhe' : p.typ === 'laufband' ? 'Laufband' : p.typ === 'fussball' ? (b.tag.fussball === false ? 'Spaziergang' : 'Fußball') : 'Krafttraining';
  return karte('Heute laut Plan',
    h('div', { class: 'ukopf' }, bild === 'ruhe' ? h('span', { class: 'kachel k-kraft' }, symbol('ruhe')) : kachel(bild), h('p', { class: 'fett wachs' }, text)),
    b.einheiten.length ? h('div', { class: 'liste' }, b.einheiten.map((e) => h('a', { href: `#training/einheit/${e.id}` }, h('span', { class: 'wachs' }, `✓ ${einheitText(e)}`), h('span', { class: 'pfeil' }, '›')))) : null,
    knopf && !erledigt ? h('div', { class: 'abstand' }, knopf) : null,
  );
}

function kopfTeil(d) {
  const st = S.state;
  const b = tagBewertung(st, d, heuteIso());
  const t = b.tag;
  const teile = [];

  if (S.modus === 'demo') {
    teile.push(h('a', { class: 'hinweis info', href: '#mehr/daten' }, 'Testdaten-Modus', h('small', null, 'Du siehst erfundene Werte. Deine echten Daten sind unberührt. Beenden unter Mehr → Daten.')));
  } else if (!st.einstellungen.eingerichtet) {
    teile.push(willkommen());
  }

  // Regel: nach 15 Uhr und unter 2.000 Schritten → Laufband am Abend ist Pflicht.
  const hatLaufband = b.einheiten.some((e) => e.typ === 'cardio' && /laufband/i.test(e.art || ''));
  const bereit = S.modus === 'demo' || st.einstellungen.eingerichtet;
  const u = urlaubHeute(st, d);
  if (u) {
    teile.push(h('a', { class: 'hinweis info modusbanner', href: '#mehr/modus/heute' }, h('span', { class: 'zeile' }, symbol('koffer'), h('b', { class: 'wachs' }, `${modusTitel(u.modus)} · Tag ${u.tag} von ${u.tage} · Ziel: halten`), h('span', { class: 'pfeil' }, '›')), h('small', null, `${studioText(u)} · Ziele im Urlaub: ${fmt(b.ziele.kcal.min)}–${fmt(b.ziele.kcal.max)} kcal, Eiweiß ab ${fmt(b.ziele.eiweiss.min)} g, ${fmt(b.ziele.schritte.ziel)} Schritte`), h('small', null, 'Tippen zum Ändern oder Beenden')));
  }
  const zurueck = rueckkehr(st, d);
  if (zurueck) teile.push(rueckkehrKarte(zurueck));
  if (bereit && !u && stundeBerlin() >= 15 && (t.schritte ?? 0) < b.ziele.schritte.pflichtGrenze && !hatLaufband) {
    teile.push(h('div', { class: 'hinweis warn' }, 'Laufband heute Abend: Pflicht',
      h('small', null, t.schritte === undefined ? `Noch keine Schritte eingetragen (Grenze: ${fmt(b.ziele.schritte.pflichtGrenze)} bis 15 Uhr).` : `Erst ${fmt(t.schritte)} Schritte (Grenze: ${fmt(b.ziele.schritte.pflichtGrenze)} bis 15 Uhr).`)));
  }
  // Schlaf: ab 21:30, wenn der 7-Tage-Schnitt mehr als 0,5 Std. unter dem Bedarf liegt (kein Push, nur Anzeige)
  const sh = bereit ? schlafHinweis(st, d, minutenBerlin()) : null;
  if (sh) teile.push(h('a', { class: 'hinweis info', href: '#schlaf' }, `Handy um 22:00 weg – Schlaf-Ø ${fmt(sh.schnitt, 1, true)} Std.`, h('small', null, `Dein Bedarf: ${fmt(sh.bedarf, 1)} Std. (Ø der letzten ${sh.naechte} Nächte).`)));
  // Fotos: am letzten Tag vor dem Urlaub Fotos und Bauchumfang, sonst alle x Tage (nachgeladen, weil die Fotoliste extra liegt)
  if (bereit) {
    const platz = h('div');
    teile.push(platz);
    const sonntag = sonntagsMessungOffen(st, d);
    const vorUrlaub = morgenUrlaub(st.einstellungen, d);
    fotos().then((liste) => {
      const heuteFotos = liste.some((f) => f.datum === d);
      const bauchHeute = (st.messungen || []).some((m) => m.datum === d && typeof m.bauch_cm === 'number' && !m.ungueltig);
      if (vorUrlaub && (!heuteFotos || !bauchHeute)) {
        platz.replaceChildren(h('div', { class: 'hinweis info' }, `Morgen beginnt ${modusTitel(vorUrlaub)}: heute Fotos und Bauchumfang`,
          h('small', null, [!heuteFotos ? 'Fortschrittsfotos (morgens, nüchtern, gleiche Stelle)' : null, !bauchHeute ? 'Bauchumfang messen' : null].filter(Boolean).join(' · ') + ' – als Vergleich für die Rückkehr.'),
          h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'), h('a', { class: 'knopf schmal', href: `#tag/${d}` }, 'Bauchumfang'))));
        return;
      }
      const f = fotosFaellig(liste, d, fotoIntervall(st.einstellungen));
      if (vorUrlaub || sonntag || u || !f.faellig) return; // im Urlaub keine Erinnerung (Rückkehr-Karte erinnert)
      platz.replaceChildren(h('a', { class: 'hinweis info', href: '#fotos' }, 'Fortschrittsfotos fällig (morgens, nüchtern, gleiche Stelle)',
        h('small', null, f.letztes ? `Letzte Fotos vor ${f.tage} Tagen (${de(f.letztes)}). Tippen zum Aufnehmen.` : 'Noch keine Fotos. Tippen zum Aufnehmen.')));
    }).catch(() => {});
  }
  if (bereit && sonntagsMessungOffen(st, d) && !morgenUrlaub(st.einstellungen, d)) { // vor dem Urlaub übernimmt die Urlaubs-Erinnerung
    teile.push(h('div', { class: 'hinweis info' }, 'Bauchumfang messen und Fotos machen', h('small', null, 'Sonntag ist Messtag. Sobald der Bauchumfang eingetragen ist, verschwindet der Hinweis.'),
      h('div', { class: 'raster2 abstand' }, h('a', { class: 'knopf schmal', href: `#tag/${d}` }, 'Bauchumfang'), h('a', { class: 'knopf schmal', href: '#fotos' }, 'Fotos'))));
  }
  if (S.modus === 'echt' && S.eingang.length) {
    teile.push(h('a', { class: 'hinweis info', href: '#cloud' }, `Claude hat ${S.eingang.length} ${S.eingang.length === 1 ? 'Datei' : 'Dateien'} abgelegt`, h('small', null, 'Tippe hier, um die Vorschau zu sehen und zu übernehmen.')));
  }
  if (b.minimal) {
    const m = modusAm(st.einstellungen, d);
    teile.push(h('a', { class: 'hinweis ruhig modusbanner', href: '#mehr/modus/heute' }, h('span', { class: 'zeile' }, h('b', { class: 'wachs' }, `Minimalversion aktiv (${m ? zeitraumText(m) : ''})`), h('span', { class: 'pfeil' }, '›')), h('small', null, 'Erfolg heißt jetzt: Gewicht und Bauchumfang halten.'), h('small', null, 'Tippen zum Ändern oder Beenden')));
  }
  const ls = st.einstellungen.letzteSicherung;
  const hatDaten = Object.keys(st.tage).length > 0;
  if (S.modus === 'echt' && hatDaten && (!ls || diffTage(ls, d) > 7)) {
    teile.push(h('a', { class: 'hinweis info', href: '#mehr/daten' }, ls ? `Letzte Sicherung vor ${diffTage(ls, d)} Tagen` : 'Noch keine Sicherung erstellt', h('small', null, 'Tippe hier, um jetzt eine Sicherung zu erstellen.')));
  }

  setzeSchein(tagesLage(t.kcal, b.ziele.kcal).status);
  const k = b.ziele.kcal;
  const sz = b.ziele.schritte;
  teile.push(h('section', { class: 'karte' },
    h('div', { class: 'ringe' },
      ring({ wert: t.kcal ?? null, ziel: k.ziel, status: b.kcal, titel: 'Kalorien', einheit: 'kcal' }),
      ring({ wert: t.eiweiss_g ?? null, ziel: b.ziele.eiweiss.ziel, status: b.eiweiss, titel: 'Eiweiß', einheit: 'g' }),
      ring({ wert: t.schritte ?? null, ziel: sz.ziel, status: b.schritte, titel: 'Schritte', einheit: '' }),
    ),
    h('p', { class: 'klein abstand mitte' },
      t.kcal === undefined ? 'Werte kommen aus Yazio (Claude-Import). ' : `Grüner Bereich: ${fmt(k.min)}–${fmt(k.max)} kcal${k.art === 'fussball' ? ' (Fußballtag)' : k.art === 'urlaub' ? ' (Urlaub)' : ''}. `,
      t.ungenau ? 'Eiweiß ungenau. ' : null,
      h('a', { href: `#tag/${d}` }, 'Nachtragen'),
    ),
  ));

  // Alle 8 Nährwerte in fester Reihenfolge (fehlende als „–“). Farbe nur zur Info; den Bereich bestimmen Kalorien und Eiweiß.
  teile.push(karte('Nährwerte heute',
    h('ul', { class: 'liste naehr' }, naehrwerte(b).map((n) => h('li', null,
      n.status ? punkt(n.status, '') : h('span', { class: 'punkt ohne' }),
      h('span', { class: 'wachs' }, n.name, n.hinweis ? h('div', { class: 'klein' }, n.hinweis) : null),
      h('b', null, n.wert === null ? '–' : `${fmt(n.wert, n.stellen)} ${n.einheit}`)))),
    h('p', { class: 'klein abstand' }, 'Den Bereich Ernährung bestimmen nur Kalorien und Eiweiß; die anderen Farben sind zur Information.'),
  ));

  // Tageswertung: groß die Prozentzahl, darunter immer die drei Bereiche einzeln (Punkt = Farbstatus des Bereichs)
  const w = tagWertung(st, d, heuteIso());
  teile.push(karte('Tageswertung',
    wertungBlock({ prozent: w.prozent, bereiche: w.bereiche, schwelle: w.schwelle, vorlaeufig: w.vorlaeufig && w.gewertet, status: { ernaehrung: b.ernaehrung, training: b.training, schritte: b.schritte }, leerText: 'noch keine Ernährungsdaten', href: `#tag/${d}` }),
    streakZeile(d),
    h('p', { class: 'klein abstand' }, `${STATUS_TEXT[b.ernaehrung] === 'keine Daten' ? 'Ernährung: noch keine Daten' : `Ernährung ${STATUS_TEXT[b.ernaehrung]}`} · Training ${STATUS_TEXT[b.training]}${b.zusatz ? ' ★' : ''} · Schritte ${STATUS_TEXT[b.schritte]}`),
  ));

  const vorschlag = bereit ? vorschlagKarte(b) : null;
  if (vorschlag) teile.push(vorschlag);
  teile.push(u ? urlaubTrainingKarte(b, d, u) : planKarte(b, d));
  if (u) teile.push(haltenKarte(u));
  teile.push(schlafKarte(d));
  return teile;
}

export function heuteScreen() {
  const d = heuteIso();
  const kopf = h('div');
  const formular = h('div');
  const zeichneKopf = () => kopf.replaceChildren(...kopfTeil(d));
  zeichneKopf();
  formular.replaceChildren(tagFormular(d, { onChange: zeichneKopf }));
  return { titel: 'Heute', ueber: `${WT_LANG[wochentag(d) - 1]}, ${Number(d.slice(8))}. ${MONATE[Number(d.slice(5, 7)) - 1]}`, knoten: h('div', null, kopf, formular) };
}
