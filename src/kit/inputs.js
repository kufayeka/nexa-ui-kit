// --- Basic input widgets --------------------------------------------------------
// knx-text  knx-textarea  knx-number  knx-select  knx-combobox  knx-segmented
// knx-checkbox  knx-toggle  knx-slider  knx-color
// All follow KitElement's contract (.value + knx-change, label/help/..., invalid/message).
import { html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { KitElement, str, icon } from "./base.js";

// Text typed into a field is applied on Enter or when the field is left
// (blur) — never halfway through typing: a commit re-renders what shows the
// value, which must not happen under the user's fingers.
class TypingElement extends KitElement {
    _typed(raw) {
        this._pending = raw;
    }
    _flush() {
        if (this._pending === undefined) return;
        var raw = this._pending;
        this._pending = undefined;
        var v = this.parse(raw);
        if (v !== this.value) this.change(v);
    }
    parse(raw) { return raw; }
    disconnectedCallback() {
        this._flush();
        super.disconnectedCallback();
    }
}

// ---- knx-text -------------------------------------------------------------------
export class KnxText extends TypingElement {
    static properties = {
        mono: { type: Boolean },
        // not prefix / suffix: Element.prefix is a DOM property
        addonBefore: { type: String, attribute: "addon-before" },
        addonAfter: { type: String, attribute: "addon-after" },
        maxlength: { type: Number },
        type: { type: String }
    };
    _input() {
        return html`<input id="${this.controlId}" class="knx-control ${this.mono ? "knx-mono" : ""}" type="${this.type === "password" ? "password" : "text"}"
            .value="${str(this.value)}" placeholder="${this.placeholder || ""}" maxlength="${this.maxlength > 0 ? this.maxlength : nothing}"
            ?disabled="${this.disabled}" ?readonly="${this.readonly}" spellcheck="false" autocomplete="off"
            @input="${(e) => this._typed(e.target.value)}" @change="${(e) => { this._pending = e.target.value; this._flush(); }}"
            @keydown="${(e) => { if (e.key === "Enter") { this._pending = e.target.value; this._flush(); } }}">`;
    }
    render() {
        if (!this.addonBefore && !this.addonAfter) return this.frame(this._input());
        return this.frame(html`<div class="knx-group">${this.addonBefore ? html`<span class="knx-addon">${this.addonBefore}</span>` : nothing}${this._input()}${this.addonAfter ? html`<span class="knx-addon">${this.addonAfter}</span>` : nothing}</div>`);
    }
}

// ---- knx-textarea ---------------------------------------------------------------
export class KnxTextarea extends TypingElement {
    static properties = { rows: { type: Number }, mono: { type: Boolean } };
    render() {
        return this.frame(html`<textarea id="${this.controlId}" class="knx-control ${this.mono ? "knx-mono" : ""}" rows="${this.rows || 3}"
            .value="${str(this.value)}" placeholder="${this.placeholder || ""}" ?disabled="${this.disabled}" ?readonly="${this.readonly}" spellcheck="false"
            @input="${(e) => this._typed(e.target.value)}" @change="${(e) => { this._pending = e.target.value; this._flush(); }}"></textarea>`);
    }
}

// ---- knx-number -------------------------------------------------------------------
// Value: a number, or "" when empty (0 is a real value, never "empty").
// With `units` (["px", "%"]) the unit is a choice in the addon, and the value says it: a number is the first unit ("px"), a text
// ending in another unit is that one ("30%"). Choosing another unit sends the number with it; what the number becomes (the same size
// in the other unit) is the host's to work out, as only it knows what 100 % is.
export class KnxNumber extends TypingElement {
    static properties = {
        min: { type: Number }, max: { type: Number }, step: { type: Number },
        unit: { type: String }, allowEmpty: { type: Boolean, attribute: "allow-empty" },
        units: { attribute: false }
    };
    constructor() { super(); this.allowEmpty = true; this.units = null; }
    /** The unit of the value now (with `units`): the one its text ends in, else the first. */
    unitNow() {
        var list = Array.isArray(this.units) ? this.units : [];
        var t = typeof this.value === "string" ? this.value.trim() : "";
        for (var i = 1; i < list.length; i++) if (t.slice(-list[i].length) === list[i]) return list[i];
        return list[0] || this.unit || "";
    }
    /** The number of the value, whatever its unit. */
    numberNow() {
        if (typeof this.value === "number") return this.value;
        var n = parseFloat(String(this.value == null ? "" : this.value));
        return Number.isFinite(n) ? n : "";
    }
    /** A number in a unit as the value: the first unit is a plain number, another one a text with it. */
    withUnit(n, unit) {
        var list = Array.isArray(this.units) ? this.units : [];
        if (n === "" || !list.length || unit === list[0]) return n;
        return n + unit;
    }
    parse(raw) {
        var t = String(raw).trim().replace(",", ".");
        if (t === "") return this.allowEmpty ? "" : 0;
        var n = Number(t);
        if (!Number.isFinite(n)) return this.value;
        return Array.isArray(this.units) && this.units.length ? this.withUnit(n, this.unitNow()) : n;
    }
    render() {
        var shown = Array.isArray(this.units) && this.units.length ? this.numberNow() : this.value;
        var input = html`<input id="${this.controlId}" class="knx-control" type="number" .value="${str(shown)}"
            min="${this.min ?? nothing}" max="${this.max ?? nothing}" step="${this.step ?? "any"}" placeholder="${this.placeholder || ""}"
            ?disabled="${this.disabled}" ?readonly="${this.readonly}"
            @input="${(e) => this._typed(e.target.value)}" @change="${(e) => { this._pending = e.target.value; this._flush(); }}"
            @keydown="${(e) => { if (e.key === "Enter") { this._pending = e.target.value; this._flush(); } }}">`;
        if (Array.isArray(this.units) && this.units.length) {
            var now = this.unitNow();
            // the unit is a choice: the number goes with the unit picked (the host converts it to the same size)
            var pick = html`<select class="knx-control knx-unit-select" aria-label="Unit" ?disabled="${this.disabled || this.readonly}"
                .value="${live(now)}" @change="${(e) => { var u = e.target.value; var n = this.numberNow(); if (u !== now) this.change(this.withUnit(n, u)); }}">
                ${this.units.map((u) => html`<option value="${u}" ?selected="${u === now}">${u}</option>`)}</select>`;
            return this.frame(html`<div class="knx-group">${input}<span class="knx-addon knx-addon-select">${pick}</span></div>`);
        }
        return this.frame(this.unit ? html`<div class="knx-group">${input}<span class="knx-addon">${this.unit}</span></div>` : input);
    }
}

// Options: [{ value, label, icon }] — values may be any JSON type.
function optionIndex(options, value) {
    for (var i = 0; i < options.length; i++) if (str(options[i].value) === str(value)) return i;
    return -1;
}

// ---- knx-select -----------------------------------------------------------------------
export class KnxSelect extends KitElement {
    static properties = { options: { attribute: false } };
    constructor() { super(); this.options = []; }
    render() {
        var opts = this.options || [];
        var at = optionIndex(opts, this.value);
        // an option may say its `group`: the options in a row with the same group are shown under its heading (an <optgroup>)
        var blocks = [];
        opts.forEach((o, i) => {
            var g = o.group || "";
            var last = blocks[blocks.length - 1];
            if (last && last.group === g) last.entries.push({ o: o, i: i }); else blocks.push({ group: g, entries: [{ o: o, i: i }] });
        });
        var one = (e) => html`<option value="${e.i}" ?selected="${e.i === at}">${e.o.label}</option>`;
        // .value=${live(...)}: once a person has used a <select>, the browser stops following the options' selected attributes, so a redraw
        // after a change showed the OLD choice (the data had the new one) and the person had to choose twice. live() sets the shown choice
        // from the data on every draw.
        return this.frame(html`<select id="${this.controlId}" class="knx-control" ?disabled="${this.disabled || this.readonly}" .value="${live(String(at))}"
            @change="${(e) => { var o = opts[Number(e.target.value)]; if (o) this.change(o.value); }}">
            ${at === -1 ? html`<option value="-1" selected>${str(this.value) || "—"}</option>` : nothing}
            ${blocks.map((b) => b.group ? html`<optgroup label="${b.group}">${b.entries.map(one)}</optgroup>` : b.entries.map(one))}
        </select>`);
    }
}

// ---- knx-segmented --------------------------------------------------------------------
export class KnxSegmented extends KitElement {
    static properties = { options: { attribute: false }, iconsOnly: { type: Boolean, attribute: "icons-only" } };
    constructor() { super(); this.options = []; }
    render() {
        var opts = this.options || [];
        var at = optionIndex(opts, this.value);
        return this.frame(html`<div class="knx-seg" role="radiogroup" id="${this.controlId}">
            ${opts.map((o, i) => html`<button type="button" class="knx-seg-item ${i === at ? "knx-on" : ""}" role="radio" aria-checked="${i === at}"
                title="${o.label}" ?disabled="${this.disabled || this.readonly}" @click="${() => this.change(o.value)}">
                ${icon(o.icon)}${this.iconsOnly && o.icon ? nothing : html`<span>${o.label}</span>`}</button>`)}
        </div>`);
    }
}

// ---- knx-combobox ---------------------------------------------------------------------
// A text input with a filtered suggestion list. `options` ([{ value, label, detail }])
// or `source(query) -> options`. `free` (default true): any typed text is a value.
export class KnxCombobox extends KitElement {
    static properties = {
        options: { attribute: false }, source: { attribute: false },
        free: { type: Boolean }, mono: { type: Boolean }, clearable: { type: Boolean },
        _open: { state: true }, _query: { state: true }, _active: { state: true }
    };
    constructor() {
        super();
        this.options = [];
        this.free = true;
        this._open = false;
        this._query = null;
        this._active = -1;
    }
    /**
     * The owner gave another value: what was half-typed here belongs to whatever this field was showing BEFORE. A combobox keeps the typed text apart from the value (`_query`) so
     * that the list can be filtered while a person types, and that text must not survive the field being pointed at another thing — switching from one property of a node to another
     * reuses this very element, and the box would go on showing the property before it.
     */
    updated(changed) {
        this._placeMenu();
        if (!changed.has("value") || this._query === null) return;
        this._query = null;
        this._open = false;
        this._active = -1;
    }

    /**
     * The suggestion list is placed FIXED, at the field's place on the screen, on top of everything (z-index of the kit's popups). Placed
     * absolute inside the field, it was cut by any box around it that scrolls (a binding table, an inspector pane) and covered by what came
     * after it in the page (the static value under a binding row). It opens below the field, or above it when there is no room below, and
     * follows the field while the page or a box scrolls under it.
     */
    _placeMenu() {
        var menu = this.querySelector(".knx-menu");
        if (!menu) { this._unfollow(); return; }
        var field = this.querySelector(".knx-group") || this;
        var r = field.getBoundingClientRect();
        var below = window.innerHeight - r.bottom - 8;
        var above = r.top - 8;
        var openUp = below < 160 && above > below;
        menu.style.position = "fixed";
        menu.style.left = Math.round(r.left) + "px";
        menu.style.width = Math.round(r.width) + "px";
        menu.style.right = "auto";
        menu.style.zIndex = "10000";
        menu.style.maxHeight = Math.max(120, Math.min(260, openUp ? above : below)) + "px";
        if (openUp) { menu.style.top = "auto"; menu.style.bottom = Math.round(window.innerHeight - r.top + 2) + "px"; }
        else { menu.style.bottom = "auto"; menu.style.top = Math.round(r.bottom + 2) + "px"; }
        if (!this._follow) {
            this._follow = () => this._placeMenu();
            window.addEventListener("scroll", this._follow, true);
            window.addEventListener("resize", this._follow);
        }
    }
    _unfollow() {
        if (!this._follow) return;
        window.removeEventListener("scroll", this._follow, true);
        window.removeEventListener("resize", this._follow);
        this._follow = null;
    }
    disconnectedCallback() { super.disconnectedCallback(); this._unfollow(); }
    _all() {
        var list = typeof this.source === "function" ? (this.source(this._query || "") || []) : (this.options || []);
        return list.map((o) => (o !== null && typeof o === "object") ? o : { value: o, label: String(o) });
    }
    _filtered() {
        var q = (this._query || "").toLowerCase();
        var all = this._all();
        if (!q) return all.slice(0, 200);
        return all.filter((o) => String(o.label).toLowerCase().indexOf(q) !== -1 || str(o.value).toLowerCase().indexOf(q) !== -1).slice(0, 200);
    }
    _pick(o) {
        this._open = false;
        this._query = null;
        if (str(o.value) !== str(this.value)) this.change(o.value);
    }
    _commitTyped(text) {
        // A list of fixed choices (free = false): Enter on what was typed takes the option of that label, else the first one the text
        // matches. Before, Enter did nothing at all there and the field went back to the old value without a word.
        if (!this.free) {
            var typed = String(text || "").trim().toLowerCase();
            var matches = typed ? this._filtered() : [];
            var exact = matches.filter((o) => String(o.label).toLowerCase() === typed)[0];
            var chosen = exact || matches[0];
            this._open = false;
            this._query = null;
            if (chosen && str(chosen.value) !== str(this.value)) this.change(chosen.value);
            return;
        }
        this._open = false;
        this._query = null;
        if (text !== str(this.value)) this.change(text);
    }
    /** What the box shows for the value: the label of its option ("Customer" for "type:cu"), else the value itself (a free text). */
    _shownValue() {
        var v = str(this.value);
        if (typeof this.source === "function") return v;
        var o = (this.options || []).filter((x) => x !== null && typeof x === "object" && str(x.value) === v)[0];
        return o && o.label !== undefined ? String(o.label) : v;
    }
    _key(e) {
        var list = this._filtered();
        if (e.key === "ArrowDown") { e.preventDefault(); this._open = true; this._active = Math.min(list.length - 1, this._active + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); this._active = Math.max(0, this._active - 1); }
        else if (e.key === "Enter") {
            e.preventDefault();
            if (this._open && list[this._active]) this._pick(list[this._active]);
            else this._commitTyped(e.target.value);
        } else if (e.key === "Escape") {
            if (this._open) { e.stopPropagation(); this._open = false; }
        }
    }
    render() {
        var list = this._open ? this._filtered() : [];
        var shown = this._query !== null ? this._query : this._shownValue();
        return this.frame(html`<div class="knx-combo">
            <div class="knx-group">
                <input id="${this.controlId}" class="knx-control ${this.mono ? "knx-mono" : ""}" .value="${shown}" placeholder="${this.placeholder || ""}"
                    ?disabled="${this.disabled}" ?readonly="${this.readonly}" spellcheck="false" autocomplete="off" role="combobox" aria-expanded="${this._open}"
                    @focus="${() => { this._open = true; this._active = -1; }}"
                    @input="${(e) => { this._query = e.target.value; this._open = true; this._active = -1; }}"
                    @keydown="${this._key}"
                    @blur="${(e) => { var t = e.target.value; setTimeout(() => { if (this._open || this._query !== null) this._commitTyped(t); }, 150); }}">
                ${this.clearable && str(this.value) && !this.disabled && !this.readonly
                    ? html`<button type="button" class="knx-icon-btn" title="Clear" @mousedown="${(e) => e.preventDefault()}" @click="${() => { this._query = null; this.change(""); }}"><i class="fa fa-times"></i></button>`
                    : nothing}
            </div>
            ${this._open ? html`<div class="knx-menu" role="listbox" @mousedown="${(e) => e.preventDefault()}">
                ${list.length ? list.map((o, i) => html`<div class="knx-menu-item ${i === this._active ? "knx-active" : ""}" role="option" @click="${() => this._pick(o)}">
                    <span>${o.label}</span>${o.detail ? html`<small>${o.detail}</small>` : nothing}</div>`)
                    : html`<div class="knx-menu-empty">${this._all().length ? "No match" : "No suggestions"}</div>`}
            </div>` : nothing}
        </div>`);
    }
}

// ---- knx-checkbox / knx-toggle -----------------------------------------------------------
export class KnxCheckbox extends KitElement {
    static properties = { indeterminate: { type: Boolean } };
    _control() {
        return html`<input id="${this.controlId}" type="checkbox" .checked="${!!this.value}" .indeterminate="${!!this.indeterminate}"
            ?disabled="${this.disabled || this.readonly}" @change="${(e) => this.change(e.target.checked)}">`;
    }
    render() {
        if (this.binding !== undefined && this.binding !== null) {
            return this.frame(html`<label class="knx-check ${this.disabled ? "knx-disabled" : ""}">${this._control()}<span>${icon(this.icon)} ${this.label || ""}</span></label>`);
        }
        var inline = html`<div class="knx-inline">
            <label class="knx-check ${this.disabled ? "knx-disabled" : ""}" style="flex: 1 1 auto; min-width: 0;">${this._control()}<span>${icon(this.icon)} ${this.label || ""}</span></label>
            ${this.modified ? html`<span class="knx-dot" title="Changed from the default"></span>` : nothing}
            ${this.actions || nothing}
        </div>`;
        // [breakpoint ▾][static | binding ▾][the checkbox], like every field (KitElement.frame)
        var bar = this.responsive && this.responsive.items && this.responsive.items.length || this.modes;
        return html`<div class="knx-field ${this.invalid ? "knx-invalid" : ""}">
            ${bar ? html`<div class="knx-fs-row">${this._bpSelect()}${this._modeSelect()}<div class="knx-fs-cell knx-fs-value">${inline}</div></div>` : inline}
            ${this._foot()}
        </div>`;
    }
}

export class KnxToggle extends KnxCheckbox {
    _control() {
        var on = !!this.value;
        return html`<button type="button" id="${this.controlId}" role="switch" aria-checked="${on}" class="knx-icon-btn" style="width:auto;height:auto;padding:0;background:none;"
            ?disabled="${this.disabled || this.readonly}" @click="${() => this.change(!on)}"><span class="knx-switch ${on ? "knx-on" : ""}"></span></button>`;
    }
}

// ---- knx-slider ------------------------------------------------------------------------------
export class KnxSlider extends KitElement {
    static properties = { min: { type: Number }, max: { type: Number }, step: { type: Number }, unit: { type: String } };
    constructor() { super(); this.min = 0; this.max = 100; this.step = 1; }
    render() {
        var v = this.value === "" || this.value === undefined || this.value === null ? this.min : Number(this.value);
        var set = (raw, commit) => {
            var n = Number(raw);
            if (!Number.isFinite(n)) return;
            n = Math.max(this.min, Math.min(this.max, n));
            if (commit || n !== this.value) this.change(n);
        };
        return this.frame(html`<div class="knx-slider">
            <input type="range" min="${this.min}" max="${this.max}" step="${this.step}" .value="${String(v)}" ?disabled="${this.disabled || this.readonly}"
                @input="${(e) => set(e.target.value)}">
            <input id="${this.controlId}" class="knx-control" type="number" min="${this.min}" max="${this.max}" step="${this.step}" .value="${String(v)}"
                ?disabled="${this.disabled}" ?readonly="${this.readonly}" @change="${(e) => set(e.target.value, true)}">
        </div>`);
    }
}

// ---- knx-color ---------------------------------------------------------------------------------
// Any CSS colour as text (hex, rgb(a), named, "transparent"); the swatch opens
// the native picker (hex). "" = none.
var probe = null;
function toHex(color) {
    if (!color) return "#000000";
    if (/^#[0-9a-f]{6}$/i.test(color)) return color.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(color)) return ("#" + color[1] + color[1] + color[2] + color[2] + color[3] + color[3]).toLowerCase();
    try {
        probe = probe || document.createElement("canvas").getContext("2d");
        probe.fillStyle = "#000000";
        probe.fillStyle = color;
        var v = probe.fillStyle;
        if (/^#[0-9a-f]{6}$/i.test(v)) return v;
        var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);
        if (m) return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    } catch (e) { /* no canvas */ }
    return "#000000";
}

export class KnxColor extends KitElement {
    static properties = { clearable: { type: Boolean } };
    constructor() { super(); this.clearable = true; }
    render() {
        var v = str(this.value);
        return this.frame(html`<div class="knx-group">
            <label class="knx-swatch" title="Pick a colour"><span class="knx-swatch-fill" style="background: ${v || "transparent"};"></span>
                <input type="color" .value="${toHex(v)}" ?disabled="${this.disabled || this.readonly}" @input="${(e) => this.change(e.target.value)}"></label>
            <input id="${this.controlId}" class="knx-control knx-mono" .value="${v}" placeholder="${this.placeholder || "none"}" spellcheck="false"
                ?disabled="${this.disabled}" ?readonly="${this.readonly}" @change="${(e) => this.change(e.target.value.trim())}"
                @keydown="${(e) => { if (e.key === "Enter") this.change(e.target.value.trim()); }}">
            ${this.clearable && v && !this.disabled && !this.readonly ? html`<button type="button" class="knx-icon-btn" title="Clear" @click="${() => this.change("")}"><i class="fa fa-times"></i></button>` : nothing}
        </div>`);
    }
}
