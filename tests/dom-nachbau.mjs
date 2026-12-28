// Winziger DOM-Nachbau, damit Tests Graphen ohne Browser zeichnen können. Vor js/ui/dom.js laden.
class Knoten {
  constructor(tag, text) { this.tag = tag; this.text = text; this.attrs = {}; this.kinder = []; this.hoerer = {}; this.style = {}; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addEventListener(typ, fn) { this.hoerer[typ] = fn; }
  append(...k) { this.kinder.push(...k.map((x) => (x instanceof Knoten ? x : new Knoten(null, String(x))))); }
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
  querySelectorAll: () => [],
};
