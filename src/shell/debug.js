// <knx-debug>: the Debug window, as the Debug sidebar of Node-RED (@node-red/nodes/core/common/lib/debug/debug-utils.js): the lines that the Debug nodes (and the nodes that fail) send,
// newest at the bottom. It came from the API maker Studio (studio/src/flow/am-debug.js) and lives in the kit now, so that every Studio built on the kit shows its messages the same way.
//   - toolbar: pause / resume (what comes while it is paused is dropped and counted), the filter (all flows / selected nodes / the current flow; "selected nodes" opens the list of Debug nodes
//     to choose from), and clear (all, or only what the filter shows; the small arrow chooses which). The choices are remembered.
//   - a line: the time, "node: <name>" (press it to select the node; the node is lit on the canvas while the pointer is over the line), then "<topic> : msg.<property> : <format>", and the
//     value as a tree (debug-object.js). With the pointer over it a line has a menu: collapse all, clear pinned, show only this node, clear the filter. A node that failed is a red line;
//     a warning an orange one.
//   - 100 lines are kept; lines come at most 66 times a second (the host feeds them); the window follows the newest line unless you scrolled up.
//   props:  flowId (the flow that is open), debugNodes ([{ flow, flowName, id, label }]: for the filter), nodeExists(id), emptyText (what the window says while it has no line yet)
//   method: push(line) adds a line;  events: debug-open { flow, node }, debug-hover { id, on }, debug-need-nodes
//
// Host options, for every Debug window of the page: setDebugOptions({ storagePrefix }) sets the start of the localStorage keys the choices are remembered under ('knx.debug.' by
// default; the API maker keeps 'am.debug.', so what its users chose before is still there). Set it before the first window is made, because a window reads its choices when it is made.
// The CSS (the window, its lines and the value tree of debug-object.js) is put once at the START of <head>, like the frame's, so that the host's own stylesheet still wins a tie.
// The .knx-dbg-tb button is styled without the window around it, so a host can use it in a bar of its own (the API maker's Trace tab does).

import { html, nothing } from 'lit';
import { KnxElement } from './element.js';
import './debug-object.js';
import { decodeObject, clearPinned, truncateString } from './debug-object.js';

const NUM_MESSAGES = 100;
const options = { storagePrefix: 'knx.debug.' };

/** Sets the host options of every Debug window (see the header of this file). */
export function setDebugOptions(next) { Object.assign(options, next || {}); }

const read = (key, fallback) => { try { const v = localStorage.getItem(options.storagePrefix + key); return v === null ? fallback : JSON.parse(v); } catch (error) { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(options.storagePrefix + key, JSON.stringify(value)); } catch (error) { /* private window */ } };

const FILTERS = [['filterAll', 'all flows'], ['filterSelected', 'selected nodes'], ['filterCurrent', 'current flow']];

const DEBUG_CSS = `
knx-dbg-value, knx-dbg-chunk { display: block; }
.knx-dbg { position: relative; height: 100%; display: flex; flex-direction: column; }
.knx-dbg-toolbar { display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-bottom: 1px solid var(--knx-border); flex: none; }
.knx-dbg-buttons { display: inline-flex; }
.knx-dbg-tb { height: 24px; padding: 0 8px; border: 1px solid var(--knx-border); background: var(--knx-bg); color: var(--knx-text); cursor: pointer; font-size: 12px; display: inline-flex; align-items: center; gap: 4px; }
.knx-dbg-tb:hover { background: var(--knx-bg-hover); } .knx-dbg-tb-small { padding: 0 4px; border-left: none; }
.knx-dbg-buttons > .knx-dbg-tb:not(:first-child) { border-left: none; }
.knx-dbg-info { color: var(--knx-warning, #b28600); font-size: 12px; }
.knx-dbg-content { overflow-y: auto; flex: 1 1 auto; min-height: 0; line-height: 20px; }
.knx-dbg-empty { padding: 10px 12px; color: var(--knx-text-muted); font-size: 12px; margin: 0 0 8px; }
.knx-dbg-filterbox { position: absolute; top: 33px; left: 0; right: 0; z-index: 20; background: var(--knx-bg-raised, var(--knx-bg)); padding: 8px; border-bottom: 1px solid var(--knx-border); box-shadow: 0 2px 6px rgba(0,0,0,.25); }
.knx-dbg-filterbar { display: flex; margin-bottom: 4px; }
.knx-dbg-nodelist { max-height: 220px; overflow-y: auto; font-size: 12px; }
.knx-dbg-flowrow label { display: flex; align-items: center; gap: 6px; padding: 1px 0; cursor: pointer; } .knx-dbg-noderow { padding-left: 20px !important; }
.knx-dbg-noderow:hover { background: var(--knx-bg-hover); }
.knx-dbg-menu { position: fixed; z-index: 3000; min-width: 190px; background: var(--knx-bg-raised, var(--knx-bg)); border: 1px solid var(--knx-border); box-shadow: 0 4px 12px rgba(0,0,0,.3); padding: 3px 0; font-size: 12px; }
.knx-dbg-menu-item { padding: 4px 12px; cursor: pointer; display: flex; align-items: center; gap: 6px; } .knx-dbg-menu-item:hover { background: var(--knx-bg-hover); } .knx-dbg-menu-item.knx-disabled { opacity: .45; cursor: default; }
.knx-dbg-menu-sep { height: 1px; background: var(--knx-border); margin: 3px 0; }
.knx-dbg-msg { position: relative; border-bottom: 1px solid var(--knx-border); border-left: 8px solid var(--knx-border); border-right: 8px solid var(--knx-border); padding: 2px; }
.knx-dbg-msg:hover { border-right-color: var(--knx-accent); }
.knx-dbg-level-20 { border-left-color: var(--knx-error, #da1e28); border-right-color: var(--knx-error, #da1e28); } .knx-dbg-level-30 { border-left-color: #f1c21b; border-right-color: #f1c21b; }
.knx-dbg-meta { background: var(--knx-bg); font-size: 11px; color: var(--knx-text-muted); overflow-wrap: anywhere; position: relative; }
.knx-dbg-date { padding: 1px 10px 1px 0; white-space: nowrap; }
.knx-dbg-name { padding: 1px 0; color: var(--knx-text-muted); white-space: nowrap; } a.knx-dbg-name { color: var(--knx-accent); text-decoration: none; } a.knx-dbg-name:hover { text-decoration: underline; }
.knx-dbg-topic { display: block; color: var(--knx-text-faint); }
.knx-dbg-tools-line { position: absolute; top: 1px; right: 1px; display: none; } .knx-dbg-msg:hover .knx-dbg-tools-line { display: inline-block; }
.knx-dbg-payload { display: block; padding: 2px; background: var(--knx-bg); font-family: var(--knx-font-mono, ui-monospace, Menlo, Consolas, monospace); font-size: 13px; }
.knx-dbg-element { color: var(--knx-text); line-height: 1.3em; overflow-wrap: break-word; display: block; }
.knx-dbg-row { display: block; padding: 4px 2px 2px; position: relative; } .knx-dbg-row:hover { background: var(--knx-bg-hover); }
.knx-dbg-row.knx-pinned { background: color-mix(in srgb, var(--knx-accent) 12%, transparent); }
.knx-dbg-tools { position: absolute; top: 3px; right: 1px; } .knx-dbg-tools-copy, .knx-dbg-tools-pin { display: none; } .knx-dbg-row:hover > .knx-dbg-tools .knx-dbg-tools-copy, .knx-dbg-row:hover > .knx-dbg-tools .knx-dbg-tools-pin, .knx-dbg-row.knx-pinned > .knx-dbg-tools .knx-dbg-tools-pin { display: inline-block; }
.knx-dbg-btn { height: 16px; min-width: 18px; line-height: 14px; font-size: 10px; padding: 0 3px; border: 1px solid var(--knx-border); background: var(--knx-bg); color: var(--knx-text-muted); cursor: pointer; border-radius: 1px; text-decoration: none; margin-left: 2px; } .knx-dbg-btn.knx-on { color: var(--knx-accent); }
.knx-dbg-entry { position: relative; padding-left: 15px; }
.knx-dbg-expandable { cursor: pointer; }
.knx-dbg-handle { color: var(--knx-text-muted); width: 1em; text-align: center; transition: transform .1s ease-in-out; } .knx-dbg-handle.knx-open { transform: rotate(90deg); }
.knx-dbg-element:not(.knx-dbg-top) > .knx-dbg-row > .knx-dbg-expandable > .knx-dbg-handle { margin-left: -1em; }
.knx-dbg-element.knx-dbg-top.knx-open .knx-dbg-header-text { display: none; }
.knx-dbg-key { color: var(--knx-text-muted); }
.knx-dbg-type-string { color: var(--knx-error, #b31d28); white-space: pre-wrap; } .knx-dbg-type-number { color: var(--knx-accent); } .knx-dbg-type-number-toggle { cursor: pointer; }
.knx-dbg-type-null, .knx-dbg-type-meta { color: var(--knx-text-faint); font-style: italic; } .knx-dbg-type-other { color: #8a3ffc; }
.knx-dbg-entry pre { font-family: inherit; font-size: 13px; line-height: 1.2em; margin: 0 0 0 -1em; }
.knx-dbg-swatch { display: inline-block; width: 1.1em; height: .9em; vertical-align: middle; border-radius: 3px; margin: 0 4px; border: 1px solid var(--knx-border); }
.knx-dbg-buffer-opts { margin-left: 5px; }
/* the gap in a bar that pushes what follows it to the right */
.knx-dbg-sp { flex: 1 1 auto; }
`;

/** Puts the CSS of the Debug window into the page once, at the start of <head> (see the header of this file for why there). */
export function ensureDebugStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-debug-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-debug-styles';
    style.textContent = DEBUG_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

export class KnxDebug extends KnxElement {
    static properties = {
        flowId: { attribute: false }, debugNodes: { attribute: false }, nodeExists: { attribute: false }, emptyText: { attribute: false },
        messages: { state: true }, filterType: { state: true }, filtered: { state: true }, clearType: { state: true }, paused: { state: true }, dropped: { state: true }, menu: { state: true }, dialog: { state: true }
    };

    constructor() {
        super();
        // the window brings its own CSS, so a host does not have to remember to put it in the page
        ensureDebugStyles();
        this.messages = [];
        this.filterType = read('filter', 'filterAll');
        this.filtered = Object.fromEntries(read('filteredNodes', []).map((id) => [id, true]));    // id -> true means hidden: the default is that every node shows
        this.clearType = read('clearType', 'all');
        this.paused = false; this.dropped = 0; this.menu = null; this.dialog = false;
        this.debugNodes = [];
        this._seen = {};
        this._close = (e) => { if (this.menu && !(e.target.closest && e.target.closest('.knx-dbg-menu'))) this.menu = null; };
    }

    connectedCallback() { super.connectedCallback(); document.addEventListener('pointerdown', this._close, true); }
    disconnectedCallback() { document.removeEventListener('pointerdown', this._close, true); super.disconnectedCallback(); }

    /* ---- what comes in ---- */
    push(line) {
        if (this.paused) { this.dropped++; return; }
        const list = this.messages.concat({ o: line, time: new Date().toLocaleString(), n: (this._n = (this._n || 0) + 1) });
        if (line.id) this._seen[line.id] = line.name || line.id;
        this._atBottom = this.atBottom();
        this.messages = list.length > NUM_MESSAGES ? list.slice(list.length - NUM_MESSAGES) : list;
    }
    atBottom() { const body = this.querySelector('.knx-dbg-content'); return !body || body.scrollHeight - body.clientHeight - body.scrollTop < 5; }
    updated() { if (this._atBottom) { const body = this.querySelector('.knx-dbg-content'); if (body) body.scrollTop = body.scrollHeight; this._atBottom = false; } }

    /* ---- the filter and clear ---- */
    isHidden(m) {
        const o = m.o;
        if (this.filterType === 'filterCurrent') return !!o.z && o.z !== this.flowId;
        if (this.filterType === 'filterSelected') return !!o.id && !!this.filtered[o.id];
        return false;
    }
    setFilter(type) {
        this.filterType = type;
        write('filter', type);
        if (type === 'filterSelected') { this.say('debug-need-nodes'); this.dialog = true; } else this.dialog = false;
    }
    setFiltered(map) { this.filtered = map; write('filteredNodes', Object.keys(map)); }
    clear(onlyFiltered) {
        this.messages = onlyFiltered ? this.messages.filter((m) => this.isHidden(m)) : [];
    }
    clearFilter() { this.filtered = {}; this.filterType = 'filterAll'; write('filter', 'filterAll'); write('filteredNodes', []); this.dialog = false; }
    togglePause() { this.paused = !this.paused; this.dropped = 0; }

    /* ---- the pieces ---- */
    menuAt(event, name, extra) {
        event.preventDefault(); event.stopPropagation();
        const r = event.currentTarget.getBoundingClientRect();
        this.menu = { name, x: Math.round(r.left), y: Math.round(r.bottom), extra };
    }

    toolbar() {
        const label = FILTERS.filter((f) => f[0] === this.filterType)[0][1];
        return html`<div class="knx-dbg-toolbar">
            <span class="knx-dbg-buttons"><button type="button" class="knx-dbg-tb" title="${this.paused ? 'Resume the messages' : 'Pause the messages'}" @click=${() => this.togglePause()}><i class="fa ${this.paused ? 'fa-play' : 'fa-pause'}"></i></button></span>
            <span class="knx-dbg-buttons"><button type="button" class="knx-dbg-tb" title="Filter the messages" @click=${(e) => this.menuAt(e, 'filter')}><i class="fa fa-filter"></i> <span>${label}</span> <i class="fa fa-caret-down"></i></button></span>
            <span class="knx-dbg-buttons"><button type="button" class="knx-dbg-tb" title="${this.clearType === 'all' ? 'Clear all the messages' : 'Clear the messages the filter shows'}" @click=${() => this.clear(this.clearType === 'filtered')}><i class="fa fa-trash"></i> <span>${this.clearType === 'all' ? 'all' : 'filtered'}</span></button><button type="button" class="knx-dbg-tb knx-dbg-tb-small" title="What to clear" @click=${(e) => this.menuAt(e, 'clear')}><i class="fa fa-caret-down"></i></button></span>
            <span class="knx-dbg-sp"></span><span class="knx-dbg-info">${this.paused ? 'paused' : ''}</span>
        </div>`;
    }

    menuView() {
        const m = this.menu;
        if (!m) return nothing;
        const item = (label, on, o) => html`<div class="knx-dbg-menu-item ${o && o.disabled ? 'knx-disabled' : ''}" @click=${() => { if (o && o.disabled) return; this.menu = null; on(); }}>${o && o.radio !== undefined ? html`<input type="radio" ?checked=${o.radio} tabindex="-1"> ` : nothing}${label}</div>`;
        let items;
        if (m.name === 'filter') items = FILTERS.map(([value, label]) => item(label + (value === 'filterSelected' ? ' …' : ''), () => this.setFilter(value), { radio: this.filterType === value }));
        else if (m.name === 'clear') {
            items = [item('clear all the messages', () => { this.clearType = 'all'; write('clearType', 'all'); }, { radio: this.clearType === 'all' }), item('clear the messages the filter shows', () => { this.clearType = 'filtered'; write('clearType', 'filtered'); }, { radio: this.clearType === 'filtered' })];
        } else {
            const o = m.extra;
            const notDebug = !!o.type && o.type !== 'debug';
            items = [
                item('collapse all', () => { const el = this.querySelector('[data-line="' + m.extra.n + '"] knx-dbg-value'); if (el) el.collapse(); }),
                item('clear pinned', () => { clearPinned(o.id); this.messages = this.messages.slice(); }),
                html`<div class="knx-dbg-menu-sep"></div>`,
                item('show only this node', () => {
                    const map = {};
                    Object.keys(this._seen).forEach((id) => { map[id] = true; });
                    (this.debugNodes || []).forEach((n) => { map[n.id] = true; });
                    delete map[o.id];
                    this.setFiltered(map);
                    this.setFilter('filterSelected');
                }, { disabled: notDebug }),
                item('clear the filter', () => this.clearFilter(), { disabled: notDebug })
            ];
        }
        return html`<div class="knx-dbg-menu" style="left:${m.x}px;top:${m.y}px">${items}</div>`;
    }

    /** The list of Debug nodes to choose from, by flow: a checked node shows its messages. */
    dialogView() {
        if (!this.dialog || this.filterType !== 'filterSelected') return nothing;
        const nodes = this.debugNodes || [];
        const flows = [];
        nodes.forEach((n) => { let f = flows.filter((x) => x.id === n.flow)[0]; if (!f) { f = { id: n.flow, name: n.flowName, nodes: [] }; flows.push(f); } f.nodes.push(n); });
        const set = (ids, show) => { const map = Object.assign({}, this.filtered); ids.forEach((id) => { if (show) delete map[id]; else map[id] = true; }); this.setFiltered(map); };
        return html`<div class="knx-dbg-filterbox">
            <div class="knx-dbg-filterbar"><span class="knx-dbg-buttons"><button type="button" class="knx-dbg-tb" @click=${() => set(nodes.map((n) => n.id), true)}>select all</button><button type="button" class="knx-dbg-tb" @click=${() => set(nodes.map((n) => n.id), false)}>select none</button></span><span class="knx-dbg-sp"></span><button type="button" class="knx-dbg-tb" title="Close" @click=${() => { this.dialog = false; }}><i class="fa fa-times"></i></button></div>
            <div class="knx-dbg-nodelist">${flows.length ? flows.map((f) => html`<div class="knx-dbg-flowrow"><label><input type="checkbox" .checked=${f.nodes.every((n) => !this.filtered[n.id])} @change=${(e) => set(f.nodes.map((n) => n.id), e.target.checked)}> <b>${f.name || f.id}</b></label>
                ${f.nodes.map((n) => html`<label class="knx-dbg-noderow" @mouseenter=${() => this.say('debug-hover', { id: n.id, flow: n.flow, on: true })} @mouseleave=${() => this.say('debug-hover', { id: n.id, flow: n.flow, on: false })}><input type="checkbox" .checked=${!this.filtered[n.id]} @change=${(e) => set([n.id], e.target.checked)}> <i class="fa fa-bug"></i> ${n.label}</label>`)}</div>`) : html`<div class="knx-muted">There are no Debug nodes in the flows of this project.</div>`}</div></div>`;
    }

    line(m) {
        const o = m.o;
        const name = String((o.name ? o.name : o.id) || '');
        const topic = String(o.topic || '');
        const property = o.property ? String(o.property) : '';
        const format = String(o.format || '');
        let baseFormat = format;
        if (/\w+\[\d+\]$/.test(baseFormat)) baseFormat = format.replace(/\[\d+\]$/, '');
        let payload;
        try { payload = decodeObject(o.msg, baseFormat); } catch (error) { payload = o.msg; }
        const level = o.level ? ' knx-dbg-level-' + o.level : '';
        const isFunction = Object.prototype.hasOwnProperty.call(o, 'type') && o.type === 'function';
        const infos = (o.topic ? ' : ' : '') + 'msg' + (property ? '.' + property : '') + ' : ' + format;
        const topicShown = truncateString(topic, Math.max(0, 120 - infos.length));
        const exists = this.nodeExists;
        return html`<div class="knx-dbg-msg${level}" data-line="${m.n}" data-source="${o.id || ''}" ?hidden=${this.isHidden(m)}
            @pointerenter=${() => o.id && this.say('debug-hover', { id: o.id, flow: o.z, on: true })} @pointerleave=${() => o.id && this.say('debug-hover', { id: o.id, flow: o.z, on: false })}>
            <div class="knx-dbg-meta"><span class="knx-dbg-date">${m.time}</span>
                ${o.id ? html`<a class="knx-dbg-name" href="#" title="Select the node" @click=${(e) => { e.preventDefault(); this.say('debug-open', { flow: o.z, node: o.id }); }}>node: ${name}</a>` : html`<span class="knx-dbg-name">${name}</span>`}
                ${isFunction ? html`<span class="knx-dbg-topic">function : (${o.level === 30 ? 'warn' : 'error'})</span>` : html`<span class="knx-dbg-tools-line"><button type="button" class="knx-dbg-btn" title="Message options" @click=${(e) => this.menuAt(e, 'message', m.o && Object.assign({ n: m.n }, m.o))}><i class="fa fa-caret-down"></i></button></span>
                    <span class="knx-dbg-topic" title="${topic}">${topicShown}${infos}</span>`}</div>
            <span class="knx-dbg-payload"><knx-dbg-value top .value=${payload} .path=${property} .rootPath=${property} .sourceId=${o.id} .typeHint=${format} enablePinning .nodeExists=${exists} .nodeSelector=${(id) => this.say('debug-open', { flow: o.z, node: id })}></knx-dbg-value></span></div>`;
    }

    render() {
        return html`<div class="knx-dbg">${this.toolbar()}${this.dialogView()}
            <div class="knx-dbg-content" @scroll=${() => { this._atBottom = false; }}>${this.messages.map((m) => this.line(m))}
                ${this.paused ? html`<div class="knx-dbg-msg knx-dbg-level-30"><div class="knx-dbg-meta"><span class="knx-dbg-date">${new Date().toLocaleString()}</span><span class="knx-dbg-name">Debug messages paused</span></div><div class="knx-dbg-meta"><span class="knx-dbg-name">${this.dropped ? this.dropped + ' message' + (this.dropped === 1 ? '' : 's') + ' dropped' : ' '}</span></div></div>` : nothing}
                ${!this.messages.length && !this.paused ? html`<div class="knx-dbg-empty">${this.emptyText || 'Nothing yet. What the Debug nodes see appears here, live. A node that fails is a red line.'}</div>` : nothing}</div>
            ${this.menuView()}</div>`;
    }
}
if (!customElements.get('knx-debug')) customElements.define('knx-debug', KnxDebug);
