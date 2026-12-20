// The value of a Debug message as a tree: a port of RED.utils.createObjectElement and RED.utils.decodeObject of the Node-RED editor (editor-client/src/js/ui/utils.js), so that a message is
// read the same way here as there.
//   - a message that is an object shows `{ key: value, ... }` (the first 5 keys) and opens into one row for each key; a list shows `[ a, b, ... ]` (the first 10) and opens into rows, in chunks of
//     10 `[0 … 9]` when it has more; a string that is long (over 80) or has several lines opens to show all of it; a buffer can be read as raw bytes or as text;
//   - a number that is a whole number and not negative changes when pressed: decimal, a date (if it looks like a time in seconds or in milliseconds), hexadecimal;
//   - a row has, when the pointer is over it, a button that copies its path (`msg.vars.order[0].qty`), a button that copies its value, and a pin: a pinned path is opened again whenever a message
//     of that node has it;
//   - what JSON cannot say arrives marked (`__enc__`; the API maker's runner writes it with its src/flow/debug-encode.js) and is shown as what it is: undefined, NaN, a bigint, a function, a Set, a Map, a regular expression, an error.
//
// <knx-dbg-value> draws one value and its children (a child is made when its parent is opened). `decodeObject` turns the text that the runner sent back into the value.
// It came from the API maker Studio (studio/src/flow/debug-object.js) and lives in the kit now, so that every Studio built on the kit reads a message the same way. The CSS of these
// rows is in debug.js, with the rest of the Debug window.

import { html, nothing } from 'lit';
import { KnxElement } from './element.js';

const MAX_STRING_LENGTH = 80;
const TYPED_ARRAYS = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array'];

// the paths that are pinned (by the node that sent the message), and the way a number or a buffer was last shown (by node and path): kept for as long as the page lives
const pinnedPaths = {};
const formattedPaths = {};

/** Forgets the pins of a node. */
export function clearPinned(sourceId) { pinnedPaths[sourceId] = {}; }

export const truncateString = (text, max) => (text.length > max ? text.slice(0, max) + '...' : text);
const formatString = (text) => text.replace(/\n/g, '↵').replace(/\t/g, '→');

/** What the runner sent (text, for most formats) as the value it stands for, according to the format it said. */
export function decodeObject(payload, format) {
    if (format === 'number' && payload === 'NaN') return Number.NaN;
    if (format === 'number' && payload === 'Infinity') return Infinity;
    if (format === 'number' && payload === '-Infinity') return -Infinity;
    if (format === 'Object' || /^(array|set|map)/.test(format) || format === 'boolean' || format === 'number' || TYPED_ARRAYS.indexOf(format) !== -1) return JSON.parse(payload);
    if (/error/i.test(format)) return JSON.parse(payload);
    if (format === 'null') return null;
    if (format === 'undefined') return undefined;
    if (/^buffer/.test(format)) {
        const bytes = [];
        for (let c = 0; c < payload.length; c += 2) bytes.push(parseInt(payload.substr(c, 2), 16));
        return bytes;
    }
    return payload;
}

/** The parts of a path such as a.b[0]["c d"]. */
function pathParts(path) {
    const parts = [];
    String(path).replace(/([^.[\]]+)|\[(?:(\d+)|"((?:[^"\\]|\\.)*)")\]/g, (all, name, index, quoted) => { parts.push(name !== undefined ? name : index !== undefined ? Number(index) : quoted.replace(/\\(.)/g, '$1')); return all; });
    return parts;
}
function valueAt(value, path) {
    let at = value;
    for (const part of pathParts(path)) { if (at === null || at === undefined) return undefined; at = at.__enc__ && at.data !== undefined ? at.data[part] : at[part]; }
    return at;
}

/** The short form of a value that is shown inside the header of its parent: `"abc…"`, 12, null, array[3], object. */
export function summaryValue(value) {
    if (Array.isArray(value)) return html`<span class="knx-dbg-type-meta">array[${value.length}]</span>`;
    if (value === null) return html`<span class="knx-dbg-type-null">null</span>`;
    if (typeof value === 'object') {
        const t = Object.prototype.hasOwnProperty.call(value, 'type') ? value.type : undefined;
        if (value.__enc__ && t === 'undefined') return html`<span class="knx-dbg-type-null">undefined</span>`;
        if (t === 'Buffer' && value.data) return html`<span class="knx-dbg-type-meta">buffer[${value.length}]</span>`;
        if (value.__enc__ && (t === 'array' || t === 'set') && value.data) return html`<span class="knx-dbg-type-meta">${t}[${value.length}]</span>`;
        if (value.__enc__ && t === 'map' && value.data) return html`<span class="knx-dbg-type-meta">map</span>`;
        if (value.__enc__ && t === 'function') return html`<span class="knx-dbg-type-meta">function</span>`;
        if (value.__enc__ && (t === 'number' || t === 'bigint')) return html`<span class="knx-dbg-type-number">${value.data}</span>`;
        if (value.__enc__ && t === 'regexp') return html`<span class="knx-dbg-type-string">${value.data}</span>`;
        if (value.__enc__ && value.data && TYPED_ARRAYS.indexOf(t) !== -1) return html`<span class="knx-dbg-type-meta">${t}[${value.length}]</span>`;
        return html`<span class="knx-dbg-type-meta">object</span>`;
    }
    if (typeof value === 'string') return html`<span class="knx-dbg-type-string">"${formatString(value.length > 30 ? value.slice(0, 30) + '…' : value)}"</span>`;
    if (typeof value === 'number') return html`<span class="knx-dbg-type-number">${String(value)}</span>`;
    return html`<span class="knx-dbg-type-other">${String(value)}</span>`;
}

/** Whether a path asks to be open: a pinned path under it, or a chunk of a list that holds an index of one. */
function checkExpanded(strippedKey, expandPaths, range) {
    if (!expandPaths || !expandPaths.length) return false;
    const { minRange, maxRange, expandLeafNodes } = range || {};
    if (strippedKey === '' && minRange === undefined) return true;
    for (const p of expandPaths) {
        if (expandLeafNodes && p === strippedKey) return true;
        if (strippedKey !== undefined && p.indexOf(strippedKey) === 0 && (p[strippedKey.length] === '.' || p[strippedKey.length] === '[')) {
            if (minRange !== undefined && p[strippedKey.length] === '[') {
                const m = /\[(\d+)\]/.exec(p.substring(strippedKey.length));
                if (m) { const index = parseInt(m[1], 10); return minRange <= index && index <= maxRange; }
            } else return true;
        }
    }
    return false;
}

/** A whole number that is not negative can be read as a date or as hexadecimal: the next form, from the form it has. */
function nextNumberFormat(format, number) {
    const ms = number.toString().length === 13 && number <= 2147483647000;
    const s = number.toString().length === 10 && number <= 2147483647;
    if (format === 'dec') return ms ? 'dateMS' : s ? 'dateS' : 'hex';
    if (format === 'dateMS' || format === 'dateS') return ms ? 'dateML' : s ? 'dateL' : 'hex';
    if (format === 'dateML' || format === 'dateL') return 'hex';
    return 'dec';
}
function numberText(format, number) {
    if (format === 'dateMS') return new Date(number).toISOString();
    if (format === 'dateS') return new Date(number * 1000).toISOString();
    if (format === 'dateML' || format === 'dateL') {
        const d = new Date(format === 'dateML' ? number : number * 1000);
        const zone = d.getTimezoneOffset() / -60;
        return d.toLocaleString() + '  [UTC' + (zone <= 0 ? '' : '+') + zone + ']';
    }
    if (format === 'hex') return '0x' + number.toString(16);
    return '' + number;
}

const copy = (text) => { try { navigator.clipboard.writeText(typeof text === 'string' ? text : JSON.stringify(text, null, 2)); } catch (error) { /* no clipboard in this page */ } };

export class KnxDbgValue extends KnxElement {
    static properties = {
        value: { attribute: false }, keyName: { attribute: false }, path: { attribute: false }, rootPath: { attribute: false }, sourceId: { attribute: false }, typeHint: { attribute: false },
        expandPaths: { attribute: false }, enablePinning: { type: Boolean }, nodeExists: { attribute: false }, nodeSelector: { attribute: false }, top: { type: Boolean },
        open: { state: true }, tick: { state: true }
    };

    constructor() { super(); this.open = false; this.tick = 0; this._decided = false; }

    get stripped() {
        return this.path !== undefined && this.rootPath !== undefined ? this.path.substring(this.rootPath.length + (this.path[this.rootPath.length] === '.' ? 1 : 0)) : undefined;
    }

    /** Collapses this value and everything under it. */
    collapse() { this.open = false; this.querySelectorAll('knx-dbg-value').forEach((el) => { el.open = false; }); }

    willUpdate() {
        // the first time, a value opens by itself if a pinned path is under it
        if (!this._decided) {
            this._decided = true;
            if (this.top && this.sourceId && !this.expandPaths) {
                const pinned = pinnedPaths[this.sourceId] || {};
                this.expandPaths = Object.keys(pinned).filter((p) => valueAt(this.value, p) !== undefined).sort();
            }
            this.open = checkExpanded(this.stripped, this.expandPaths, { expandLeafNodes: false }) || (this._range ? checkExpanded(this.stripped, this.expandPaths, this._range) : false);
        }
    }

    toggle(e) { e.preventDefault(); this.open = !this.open; }

    /** A child: the same component, one level down. */
    child(value, key, path, extra) {
        return html`<div class="knx-dbg-entry"><knx-dbg-value .value=${value} .keyName=${key} .path=${path} .rootPath=${this.rootPath} .sourceId=${this.sourceId} .typeHint=${false} .expandPaths=${this.expandPaths}
            ?enablePinning=${this.enablePinning} .nodeExists=${this.nodeExists} .nodeSelector=${this.nodeSelector} .typeHint=${(extra && extra.typeHint) || false}></knx-dbg-value></div>`;
    }

    tools(obj) {
        if (!this.sourceId) return nothing;
        const pinned = (pinnedPaths[this.sourceId] || {});
        const stripped = this.stripped;
        const isPinned = stripped !== undefined && stripped !== '' && Object.prototype.hasOwnProperty.call(pinned, stripped);
        return html`<span class="knx-dbg-tools"><span class="knx-dbg-tools-copy knx-dbg-buttons">
            ${this.path ? html`<button type="button" class="knx-dbg-btn" title="Copy the path" @click=${(e) => { e.preventDefault(); e.stopPropagation(); copy(this.path); }}><i class="fa fa-terminal"></i></button>` : nothing}
            <button type="button" class="knx-dbg-btn" title="Copy the value" @click=${(e) => { e.preventDefault(); e.stopPropagation(); copy(typeof obj === 'number' ? numberText('dec', obj) : obj); }}><i class="fa fa-clipboard"></i></button></span>
            ${this.enablePinning && stripped !== undefined && stripped !== '' ? html`<button type="button" class="knx-dbg-btn knx-dbg-tools-pin ${isPinned ? 'knx-on' : ''}" title="Pin the path: it opens by itself in the next messages"
                @click=${(e) => { e.preventDefault(); e.stopPropagation(); const p = (pinnedPaths[this.sourceId] = pinnedPaths[this.sourceId] || {}); if (isPinned) delete p[stripped]; else p[stripped] = true; this.tick++; }}><i class="fa fa-map-pin"></i></button>` : nothing}</span>`;
    }

    render() {
        const obj = this.value;
        const key = this.keyName;
        const stripped = this.stripped;
        const pinned = stripped !== undefined && stripped !== '' && (pinnedPaths[this.sourceId] || {})[stripped];
        const label = key !== undefined && key !== null && key !== '' ? html`<span class="knx-dbg-key">${key}</span><span>: </span>` : nothing;
        const caret = (open) => html`<i class="fa fa-caret-right knx-dbg-handle ${open ? 'knx-open' : ''}"></i> `;
        const row = (inner, expandable) => html`<span class="knx-dbg-row ${pinned ? 'knx-pinned' : ''}">${this.tools(obj)}${inner}</span>`;
        const cls = (c) => 'knx-dbg-element ' + (this.top ? 'knx-dbg-top ' : '') + (this.open ? 'knx-open ' : '') + c;
        const hint = this.typeHint;

        // ---- nothing, and what JSON cannot say
        if (obj === null || obj === undefined) return html`<span class="${cls('')}">${row(html`${label}<span class="knx-dbg-value"><span class="knx-dbg-type-null">${String(obj)}</span></span>`)}</span>`;
        const enc = typeof obj === 'object' && obj.__enc__;
        const plain = (inner) => html`<span class="${cls('')}">${row(html`${label}<span class="knx-dbg-value">${inner}</span>`)}</span>`;
        if (enc && obj.type === 'undefined') return plain(html`<span class="knx-dbg-type-null">undefined</span>`);
        if (enc && (obj.type === 'number' || obj.type === 'bigint')) return plain(html`<span class="knx-dbg-type-number">${obj.data}</span>`);
        if (hint === 'regexp' || (enc && obj.type === 'regexp')) return plain(html`<span class="knx-dbg-type-string">${typeof obj === 'string' ? obj : obj.data}</span>`);
        if (hint === 'function' || (enc && obj.type === 'function')) return plain(html`<span class="knx-dbg-type-meta">function</span>`);
        if (hint === 'internal' || (enc && obj.type === 'internal')) return plain(html`<span class="knx-dbg-type-meta">[internal]</span>`);

        // ---- text: long or on several lines, it opens to show all of it
        if (typeof obj === 'string') {
            const long = /[\t\n\r]/.test(obj) || obj.length > MAX_STRING_LENGTH;
            const link = this.nodeExists && this.nodeExists(obj) && this.nodeSelector;
            const shown = html`<span class="knx-dbg-type-string" style="${link ? 'cursor:pointer' : ''}" @click=${link ? (e) => { e.preventDefault(); this.nodeSelector(obj); } : nothing}>"${formatString(truncateString(obj, MAX_STRING_LENGTH))}"${/^#[0-9a-f]{6}$/i.test(obj) ? html`<span class="knx-dbg-swatch" style="background:${obj}"></span>` : nothing}</span>`;
            return html`<span class="${cls('')}">${row(html`${long ? html`<span class="knx-dbg-expandable" @click=${(e) => this.toggle(e)}>${caret(this.open)}</span>` : nothing}${label}<span class="knx-dbg-value">${this.open ? html`<span class="knx-dbg-type-meta knx-dbg-type-header">${hint || 'string'}</span>` : shown}</span>`)}
                ${long && this.open ? html`<div class="knx-dbg-entry"><pre class="knx-dbg-type-string">${obj}</pre></div>` : nothing}</span>`;
        }

        // ---- a number: a whole number that is not negative changes form when pressed
        if (typeof obj === 'number') {
            const toggleable = Number.isInteger(obj) && obj >= 0;
            const store = (formattedPaths[this.sourceId] = formattedPaths[this.sourceId] || {});
            const slot = (store[this.path] = store[this.path] || {});
            const format = slot.number || (hint === 'hex' ? 'hex' : 'dec');
            return plain(html`<span class="knx-dbg-type-number ${toggleable ? 'knx-dbg-type-number-toggle' : ''}" @click=${toggleable ? (e) => { e.preventDefault(); slot.number = nextNumberFormat(format, obj); this.tick++; } : nothing}>${numberText(format, obj)}</span>`);
        }

        // ---- a list (and a set, a typed array, a buffer)
        let isArray = Array.isArray(obj);
        let isArrayObject = false;
        if (obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, 'type') && Object.prototype.hasOwnProperty.call(obj, 'data') && ((obj.__enc__ && (obj.type === 'set' || obj.type === 'array' || TYPED_ARRAYS.indexOf(obj.type) !== -1)) || obj.type === 'Buffer')) { isArray = true; isArrayObject = true; }
        if (isArray) {
            let originalLength = obj.length;
            if (hint) { const m = /\[(\d+)\]/.exec(hint); if (m) originalLength = parseInt(m[1], 10); }
            let data = obj;
            let type = 'array';
            if (isArrayObject) {
                data = obj.data;
                if (originalLength === undefined) originalLength = data.length;
                if (data.__enc__) data = data.data;
                type = obj.type.toLowerCase();
            } else if (/buffer/.test(hint || '')) type = 'buffer';
            const fullLength = data.length;
            const store = (formattedPaths[this.sourceId] = formattedPaths[this.sourceId] || {});
            const slot = (store[this.path] = store[this.path] || {});
            const asString = type === 'buffer' && slot.buffer === 'string';
            const typeName = hint || (type + '[' + originalLength + ']');
            const summary = key
                ? html`<span class="knx-dbg-type-meta">${typeName}</span>`
                : html`<span class="knx-dbg-header-text"><span>[ </span>${Array.from({ length: Math.min(originalLength, 10) }, (v, i) => html`${summaryValue(data[i])}${i < Math.min(originalLength, 10) - 1 ? html`<span>, </span>` : nothing}`)}${originalLength > 10 ? html`<span> …</span>` : nothing}${originalLength === 0 ? html`<span class="knx-dbg-type-meta">empty</span>` : nothing}<span> ]</span></span>`;
            const rows = [];
            if (this.open && originalLength > 0) {
                const sub = (i) => this.child(data[i], String(i), (this.path === undefined ? '' : this.path) + '[' + i + ']', { typeHint: type === 'buffer' ? 'hex' : false });
                if (fullLength <= 10) for (let i = 0; i < fullLength; i++) rows.push(sub(i));
                else {
                    for (let i = 0; i < fullLength; i += 10) {
                        const max = Math.min(fullLength - 1, i + 9);
                        rows.push(html`<knx-dbg-chunk .label=${'[' + i + ' … ' + max + ']'} .min=${i} .max=${max} .build=${(n) => sub(n)} .open=${checkExpanded(this.stripped, this.expandPaths, { minRange: i, maxRange: max })}></knx-dbg-chunk>`);
                    }
                    if (fullLength < originalLength) rows.push(html`<div class="knx-dbg-entry"><span class="knx-dbg-key">[${fullLength} … ${originalLength}]</span></div>`);
                }
            }
            const bufferText = (() => { if (type !== 'buffer' || !this.open) return nothing; try { return html`<div class="knx-dbg-entry"><pre class="knx-dbg-type-string">${new TextDecoder().decode(new Uint8Array(data))}</pre></div>`; } catch (error) { return nothing; } })();
            return html`<span class="${cls('')}">${row(html`${originalLength > 0 ? html`<span class="knx-dbg-expandable" @click=${(e) => this.toggle(e)}>${caret(this.open)}</span>` : nothing}${label}<span class="knx-dbg-value">${this.open && !key ? html`<span class="knx-dbg-type-meta knx-dbg-type-header">${typeName}</span>` : (this.open ? summary : summary)}${this.open && type === 'buffer' ? html`<span class="knx-dbg-buffer-opts"><a href="#" class="knx-dbg-btn" @click=${(e) => { e.preventDefault(); e.stopPropagation(); slot.buffer = asString ? 'raw' : 'string'; this.tick++; }}>${asString ? 'string' : 'raw'}</a></span>` : nothing}</span>`)}
                ${asString ? bufferText : rows}</span>`;
        }

        // ---- an object (and a map, an error)
        if (typeof obj === 'object') {
            let data = obj;
            let type = 'object';
            if (data.__enc__) { data = data.data; type = obj.type.toLowerCase(); }
            const keys = Object.keys(data || {});
            const expandable = key || keys.length > 0;
            const rows = [];
            if (this.open) {
                keys.forEach((k) => {
                    let newPath = this.path;
                    if (newPath !== undefined) newPath += /^[a-zA-Z_$][0-9a-zA-Z_$]*$/.test(k) ? (newPath.length > 0 ? '.' : '') + k : '["' + k.replace(/"/, '\\"') + '"]';
                    rows.push(this.child(data[k], k, newPath));
                });
                if (!keys.length) rows.push(html`<div class="knx-dbg-entry knx-dbg-type-meta">empty</div>`);
            }
            const summary = key
                ? html`<span class="knx-dbg-type-meta">${type}</span>`
                : html`<span class="knx-dbg-header-text"><span>{ </span>${keys.slice(0, 5).map((k, i, all) => html`<span class="knx-dbg-key">${k}</span><span>: </span>${summaryValue(data[k])}${i < all.length - 1 ? html`<span>, </span>` : nothing}`)}${keys.length > 5 ? html`<span> …</span>` : nothing}${keys.length === 0 ? html`<span class="knx-dbg-type-meta">empty</span>` : nothing}<span> }</span></span>`;
            return html`<span class="${cls('')}">${row(html`${expandable ? html`<span class="knx-dbg-expandable" @click=${(e) => this.toggle(e)}>${caret(this.open)}</span>` : nothing}${label}<span class="knx-dbg-value">${this.open && !key ? html`<span class="knx-dbg-type-meta knx-dbg-type-header">${type}</span>` : summary}</span>`)}${rows}</span>`;
        }
        return plain(html`<span class="knx-dbg-type-other">${String(obj)}</span>`);
    }
}
if (!customElements.get('knx-dbg-value')) customElements.define('knx-dbg-value', KnxDbgValue);

/** One chunk of 10 rows of a long list: `[0 … 9]`, which is made when it is opened. */
export class KnxDbgChunk extends KnxElement {
    static properties = { label: { attribute: false }, min: { attribute: false }, max: { attribute: false }, build: { attribute: false }, open: { type: Boolean } };
    render() {
        const rows = [];
        if (this.open) for (let i = this.min; i <= this.max; i++) rows.push(this.build(i));
        return html`<div class="knx-dbg-entry"><span class="knx-dbg-row"><span class="knx-dbg-expandable" @click=${(e) => { e.preventDefault(); this.open = !this.open; }}><i class="fa fa-caret-right knx-dbg-handle ${this.open ? 'knx-open' : ''}"></i> <span class="knx-dbg-key">${this.label}</span></span></span>${rows}</div>`;
    }
}
if (!customElements.get('knx-dbg-chunk')) customElements.define('knx-dbg-chunk', KnxDbgChunk);
