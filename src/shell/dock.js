// <knx-dock>: panels side by side (or one above the other) with handles between them that the person drags to give one panel more room. It is the zag.js splitter that the API maker
// Studio's flow editor had of its own (tree | canvas | inspector across, canvas over drawer down); it lives in the kit now so that every Studio built on the kit docks its panels the
// same way, and so that a Nexa screen can put its Design over its Logic with the very same element.
//
//   <knx-dock orientation="horizontal" persist-key="my-dock" persist-slot="across" .panels=${[
//           { id: 'left', minSize: 10, maxSize: 40, collapsible: true, collapsedSize: 0 },
//           { id: 'center', minSize: 30 },
//           { id: 'right', minSize: 16, maxSize: 45, collapsible: true, collapsedSize: 0 }]}
//       .defaultSizes=${[16, 63, 21]} @knx-dock-change=${() => this.requestUpdate()}>
//       <div data-panel="left">...</div>
//       <div data-panel="center">...</div>
//       <div data-panel="right">...</div>
//   </knx-dock>
//
// What it takes:
//   orientation      'horizontal' (panels across, the default) or 'vertical' (panels one above the other; the element then also carries .knx-dock-v)
//   panels           the panels in their order, as zag.js wants them: { id, minSize, maxSize, collapsible, collapsedSize }; sizes are percentages of the dock
//   defaultSizes     the sizes (percentages, one per panel) used when nothing is remembered, and the size a hidden panel comes back with when it had none of its own
//   persist-key      the localStorage key the sizes are remembered under, after every drag. Nothing is remembered without it.
//   persist-slot     the name of the field inside that key (default 'sizes'). Two docks can share one key with two slots: the API maker keeps 'am-dock-2' = { h: [...], v: [...] }.
//   fill             the id of the panel that gives its room to a panel being shown and takes the room of a panel being hidden. Without it, the first panel that cannot be collapsed.
// The children with a data-panel attribute are the panels (they get the class .knx-dock-panel); the dock puts a handle (.knx-dock-handle, and .knx-dock-handle-h when vertical)
// between each two of them itself, so the host writes only its panels.
//
// What it gives:
//   toggle(id)       hides a panel (its room goes to the fill panel) or shows it again at the size it had before it was hidden
//   collapsed(id)    true while the panel is hidden
//   getSizes()       the sizes now, in percentages;   api   the zag.js splitter api itself (setSizes, ...), for a host that needs more
//   knx-dock-change  fired (not bubbling) on the dock whenever the sizes change, so the host can redraw what shows them (a "panel shown" button, for example)
//
// zag.js gives the dock, its panels and its handles ids of its own (it finds them by those ids), so a host must not put an id on them: name them with a data- attribute instead.
// It is a plain custom element, not a Lit one: it never renders anything of its own, so the panels the host renders into it are never touched.
// The CSS is put once at the START of <head>, like the frame's, so that the host's own stylesheet still wins a tie.

import * as splitter from '@zag-js/splitter';
import { VanillaMachine, normalizeProps, spreadProps } from '@zag-js/vanilla';

const DOCK_CSS = `
knx-dock { box-sizing: border-box; }
.knx-dock { flex: 1 1 auto; min-height: 0; display: flex; }
.knx-dock-v { flex-direction: column; height: 100%; }
.knx-dock-panel { min-width: 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
.knx-dock-panel[data-collapsed] { display: none; }
/* zag.js puts \`flex: 0 0 auto\` on a handle in a style attribute, which left it 0 px wide and under the canvas: the size has to be forced, and it has to sit above what is next to it */
.knx-dock-handle { flex: 0 0 5px !important; background: var(--knx-border-subtle); cursor: col-resize; position: relative; z-index: 40; transition: background .1s; }
.knx-dock-handle::after { content: ""; position: absolute; inset: 0 -3px; }
.knx-dock-handle-h { cursor: row-resize; }
/* a grip of dots in the middle of the edge: says the edge can be dragged (three dots down a side edge, across a top / bottom edge) */
.knx-dock-handle::before { content: ""; position: absolute; left: 50%; top: 50%; width: 4px; height: 21px; transform: translate(-50%, -50%);
  background: radial-gradient(circle, var(--knx-text-secondary, #525252) 1.4px, transparent 1.7px) 0 0 / 4px 7px repeat-y; pointer-events: none; }
.knx-dock-handle-h::before { width: 21px; height: 4px; background-size: 7px 4px; background-repeat: repeat-x; }
.knx-dock-handle:hover::before, .knx-dock-handle[data-dragging]::before { background-image: radial-gradient(circle, #fff 1.2px, transparent 1.5px); }
.knx-dock-handle:hover, .knx-dock-handle[data-dragging], .knx-dock-handle[data-focus] { background: var(--knx-accent); }
`;

/** Puts the CSS of the dock into the page once, at the start of <head> (see the header of this file for why there). */
export function ensureDockStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-dock-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-dock-styles';
    style.textContent = DOCK_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

let seq = 0;

export class KnxDock extends HTMLElement {
    constructor() {
        super();
        this._panels = [];
        this._defaultSizes = null;
        this._machine = null;
        this._unsubscribe = null;
        this._shown = {};
        this._id = 'knx-dock-' + (++seq);
    }

    /** The panels as zag.js wants them. Setting them after the dock is in the page starts it, if it could not start before for want of them. */
    get panels() { return this._panels; }
    set panels(list) { this._panels = Array.isArray(list) ? list : []; if (this.isConnected && !this._machine) this._start(); }

    get defaultSizes() { return this._defaultSizes || this._panels.map(() => 100 / Math.max(1, this._panels.length)); }
    set defaultSizes(list) { this._defaultSizes = Array.isArray(list) ? list.slice() : null; }

    get orientation() { return this.getAttribute('orientation') === 'vertical' ? 'vertical' : 'horizontal'; }

    connectedCallback() {
        ensureDockStyles(this.ownerDocument);
        this.classList.add('knx-dock');
        this.classList.toggle('knx-dock-v', this.orientation === 'vertical');
        this._start();
    }

    disconnectedCallback() {
        if (this._unsubscribe) this._unsubscribe();
        if (this._machine) this._machine.stop();
        this._machine = null;
        this._unsubscribe = null;
    }

    /* ---- remembering the sizes ---- */
    /** Everything stored under the persist key: an object with one field per slot. A broken or missing value is an empty object, and a private window that refuses storage too. */
    _stored() {
        const key = this.getAttribute('persist-key');
        if (!key) return {};
        try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (error) { return {}; }
    }
    _slot() { return this.getAttribute('persist-slot') || 'sizes'; }
    /** A remembered size is used only when it has one size per panel and none of them is hidden: anything else came from another layout of the panels, and the defaults are safer. */
    _usable(size) { return Array.isArray(size) && size.length === this._panels.length && size.every((x) => x > 0); }
    _initialSizes() {
        const stored = this._stored()[this._slot()];
        return this._usable(stored) ? stored : this.defaultSizes;
    }
    _save(size) {
        const key = this.getAttribute('persist-key');
        // a hidden panel is not a size to remember: the next visit would open with it hidden and no way to know the size it had
        if (!key || !size || size.some((n) => !(n > 0))) return;
        try { const all = this._stored(); all[this._slot()] = size; localStorage.setItem(key, JSON.stringify(all)); } catch (error) { /* a private window */ }
    }

    /* ---- the zag.js machine ---- */
    _start() {
        if (this._machine || !this._panels.length || !this._panelEls().length) return;
        this._addHandles();
        const sizes = this._initialSizes();
        this._machine = new VanillaMachine(splitter.machine, () => ({
            id: this._id,
            getRootNode: () => this.getRootNode(),
            orientation: this.orientation,
            defaultSize: sizes,
            panels: this._panels,
            onResizeEnd: (d) => this._save(d.size)
        }));
        this._unsubscribe = this._machine.subscribe(() => { this._apply(); this.dispatchEvent(new CustomEvent('knx-dock-change', { detail: { sizes: this.getSizes() } })); });
        this._machine.start();
        // The machine starts before it has measured anything, and then it keeps no sizes at all: a drag did nothing until a hide and show gave it some. So the sizes (the remembered
        // ones, or the defaults) are handed to it once at the start, which is also what a hide and show used to do by accident.
        this.api.setSizes(sizes);
        this._apply();
    }

    /** The zag.js api for the sizes as they are now (setSizes, getSizes, the props of each part). */
    get api() { return this._machine ? splitter.connect(this._machine.service, normalizeProps) : null; }

    /** The direct children that are panels: only these, so a dock inside a panel keeps its own. */
    _panelEls() { return Array.from(this.children).filter((el) => el.hasAttribute('data-panel')); }

    /** One handle between each two panels, made once; a dock that comes back into the page finds its handles still there. */
    _addHandles() {
        const panels = this._panelEls();
        for (let i = 1; i < panels.length; i++) {
            const before = panels[i - 1];
            const prev = panels[i].previousElementSibling;
            if (prev && prev.classList.contains('knx-dock-handle')) continue;
            const handle = document.createElement('div');
            handle.className = 'knx-dock-handle' + (this.orientation === 'vertical' ? ' knx-dock-handle-h' : '');
            handle.setAttribute('data-between', before.getAttribute('data-panel') + ':' + panels[i].getAttribute('data-panel'));
            this.insertBefore(handle, panels[i]);
        }
    }

    /** Puts zag's attributes, styles and listeners on the dock, on every panel and on every handle (zag's own spreadProps keeps track of what it put there before). */
    _apply() {
        const api = this.api;
        if (!api) return;
        spreadProps(this, api.getRootProps(), this._id);
        this._panelEls().forEach((el) => { el.classList.add('knx-dock-panel'); spreadProps(el, api.getPanelProps({ id: el.getAttribute('data-panel') }), this._id); });
        Array.from(this.children).filter((el) => el.classList.contains('knx-dock-handle')).forEach((el) => spreadProps(el, api.getResizeTriggerProps({ id: el.getAttribute('data-between') }), this._id));
    }

    /* ---- hiding and showing a panel ---- */
    getSizes() { const api = this.api; return api ? api.getSizes() : []; }
    _at(id) { return this._panels.findIndex((p) => p.id === id); }
    _fillAt() {
        const fill = this.getAttribute('fill');
        if (fill) return this._at(fill);
        const at = this._panels.findIndex((p) => !p.collapsible);
        return at === -1 ? 0 : at;
    }
    collapsed(id) { return this.getSizes()[this._at(id)] === 0; }

    /** Hides a panel (its room goes to the fill panel) or shows it again at the size it had. Done with the sizes of the splitter: they are what zag.js keeps. */
    toggle(id) {
        const api = this.api;
        const at = this._at(id);
        if (!api || at === -1) return;
        const taker = this._fillAt();
        const sizes = api.getSizes().slice();
        if (sizes[at] > 0) {
            this._shown[id] = sizes[at];
            sizes[taker] += sizes[at];
            sizes[at] = 0;
        } else {
            // the fill panel keeps at least 20 percent, so showing a wide panel never squeezes it to nothing
            const want = Math.min(this._shown[id] || this.defaultSizes[at], sizes[taker] - 20);
            sizes[taker] -= want;
            sizes[at] = want;
        }
        api.setSizes(sizes);
    }
}

if (!customElements.get('knx-dock')) customElements.define('knx-dock', KnxDock);
