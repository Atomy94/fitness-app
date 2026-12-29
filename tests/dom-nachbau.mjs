// Winziger DOM-Nachbau, damit Tests Graphen ohne Browser zeichnen können. Vor js/ui/dom.js laden.
const alleKnoten = new Set();
class Knoten {
  constructor(tag, text) { this.tag = tag; this.text = text; this.attrs = {}; this.kinder = []; this.hoerer = {}; this.style = {}; alleKnoten.add(this); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener(typ, fn) { this.hoerer[typ] = fn; }
  append(...k) { this.kinder.push(...k.map((x) => (x instanceof Knoten ? x : new Knoten(null, String(x))))); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  remove() { for (const k of alleKnoten) k.kinder = k.kinder.filter((x) => x !== this); }
  contains(k) { return k === this || this.kinder.some((x) => x.contains(k)); }
  replaceChildren(...k) { this.kinder = []; this.append(...k); }
  get outerHTML() {
    if (this.tag === null) return this.text;
    return `<${this.tag}${Object.entries(this.attrs).map(([k, v]) => ` ${k}="${v}"`).join('')}>${this.kinder.map((k) => k.outerHTML).join('')}</${this.tag}>`;
  }
  alle(test) { return this.kinder.flatMap((k) => [...(test(k) ? [k] : []), ...k.alle(test)]); }
  klasse(name) { return this.alle((k) => (k.attrs.class || '').split(' ').includes(name)); }
}
globalThis.Node = Knoten;
globalThis.document = {
  createElement: (t) => new Knoten(t), createElementNS: (_, t) => new Knoten(t), createTextNode: (t) => new Knoten(null, t),
  querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
  documentElement: { clientWidth: 375 },
};
document.body = new Knoten('body');
globalThis.window = { addEventListener() {}, removeEventListener() {} };

/** Finger-Bewegung auf einem Graphen (1 px = 1 Einheit der viewBox). wege: [[x, y], …]; ohne ende bleibt der Finger liegen. */
export function finger(svg, wege, { ende = true, dauer = 100 } = {}) {
  svg.getBoundingClientRect = () => ({ left: 0, top: 300, width: Number(svg.attrs.viewBox.split(' ')[2]) });
  const ev = ([x, y], zeit) => ({ clientX: x, clientY: 300 + y, isPrimary: true, button: 0, pointerType: 'touch', timeStamp: zeit });
  let verhindert = 0;
  svg.hoerer.pointerdown(ev(wege[0], 0));
  for (const w of wege.slice(1)) {
    svg.hoerer.pointermove(ev(w, dauer / 2));
    svg.hoerer.touchmove({ touches: [ev(w)], cancelable: true, preventDefault: () => { verhindert++; } });
  }
  if (ende) svg.hoerer.pointerup(ev(wege.at(-1), dauer));
  return { verhindert, karte: document.body.klasse('abkarte')[0] || null };
}
