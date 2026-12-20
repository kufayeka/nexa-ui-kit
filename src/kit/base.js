// --- KitElement: the contract every knx-* widget shares ---------------------
//   .value                 the value (any JSON type)
//   knx-change              the one event: detail.value = the new value (bubbles, composed)
//   label / help / icon / placeholder / badge
//   disabled / readonly / required / invalid + message
//   modified               the value differs from the default (a dot next to the label)
//   .actions               extra header buttons (a Lit template; the inspector puts reset here)
//   .responsive            a value per breakpoint: the field's first selector (see frame())
//   .modes                 { bound, toStatic(), toBinding() }: the Static | Binding selector
//   .binding               a binding priority list ({ $bind, static }): the table below the row
// Widgets render in light DOM (see styles.js) and carry the .knx-kit class
// themselves, so they are styled wherever they are used.
import { LitElement, html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { ensureStyles } from "./styles.js";

var seq = 0;

// Set by the host (the editor, a test harness): code editor, tag list, ...
var host = {};
// Every kit field alive now. A field adds itself when it enters the page and drops out when it leaves, so setHost can
// tell them all to draw again: a field drawn before the page set its host would otherwise keep the face it first chose.
var mounted = new Set();
export function setHost(h) {
    host = Object.assign({}, host, h || {});
    mounted.forEach(function (el) { if (typeof el.requestUpdate === "function") el.requestUpdate(); });
}
export function getHost() { return host; }

/**
 * What a binding path means, against the host's list of visible variables
 * ([{ name, value, owner }]): an exact entry, or a path inside a known one
 * ({$route.query.a} in $route.query, {M101.Speed}, {cfg.limit}). $route.* is
 * always the page URL. -> { entry, exact } or null (not declared around the node).
 */
export function lookupBinding(vars, path) {
    var exact = (vars || []).filter(function (x) { return x.name === path; })[0];
    if (exact) return { entry: exact, exact: true };
    var best = null;
    (vars || []).forEach(function (x) {
        if ((path.indexOf(x.name + ".") === 0 || path.indexOf(x.name + "[") === 0) && (!best || x.name.length > best.name.length)) best = x;
    });
    if (best) return { entry: best, exact: false };
    if (/^\$route(\.|$)/.test(path)) return { entry: { name: path, value: "(from the URL)", owner: { name: "the URL", kind: "route" } }, exact: false };
    return null;
}

export function str(v) {
    if (v === undefined || v === null) return "";
    if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return ""; } }
    return String(v);
}

export function icon(cls) {
    return cls ? html`<i class="${cls}" aria-hidden="true"></i>` : nothing;
}

export class KitElement extends LitElement {
    static properties = {
        value: { attribute: false },
        label: { type: String },
        help: { type: String },
        icon: { type: String },
        placeholder: { type: String },
        badge: { type: String },
        disabled: { type: Boolean },
        readonly: { type: Boolean },
        required: { type: Boolean },
        invalid: { type: Boolean },
        message: { type: String },
        modified: { type: Boolean },
        actions: { attribute: false },
        // A tag / template-parameter binding instead of a static value: the
        // widget then shows a tag picker in place of its own control.
        binding: { attribute: false },
        // bound: its own control below the binding edits the fallback (knx-fallback event)
        fallback: { type: Boolean },
        // a value per breakpoint: { items: [{ id, name, range, design, set, selected, value }],
        //   selected (a band's id, null = all), pick(id | null), clear(id) }
        responsive: { attribute: false },
        // Static | Binding: { bound, toStatic(), toBinding() } (null: no selector)
        modes: { attribute: false },
        // The theme categories this field can take ("colors", "fontSizes,spacing"…). The theme is a BINDING SOURCE, so a token is
        // picked in the binding dialog's theme tree, which this names to open that category first; a field has no picker of its own.
        // A value that still IS a token ("{token:radii.md}") shows as a chip: the canvas's own fields keep tokens (they are CSS variables).
        tokens: { type: String }
    };

    constructor() {
        super();
        this.value = undefined;
        this._uid = "knx-" + (++seq);
    }

    createRenderRoot() {
        ensureStyles(this.ownerDocument);
        return this;
    }

    connectedCallback() {
        super.connectedCallback();
        this.classList.add("knx-kit");
        mounted.add(this);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        mounted.delete(this);
    }

    /** Set the value and tell the world (bound: the control's value is the fallback -> knx-fallback). */
    change(value) {
        this.value = value;
        var type = this.fallback && this.binding !== undefined && this.binding !== null && !this._bindingChange ? "knx-fallback" : "knx-change";
        this.dispatchEvent(new CustomEvent(type, { detail: { value: value }, bubbles: true, composed: true }));
    }

    // ---- theme tokens: the host's theme (setHost({ theme })), or the Nexa SDK's when it is in the page and the host gave none. ----
    // A value no longer holds a token: a colour that follows the theme is a BINDING to the theme, and a project is
    // brought to that on the way in (theme.js migrateThemeTokens). The chip that used to show "{token:…}" in the
    // field is gone with it -- there were two ways to say the same thing, and only one is left.
    _theme() { return host.theme || (window.NexaSDK && window.NexaSDK.theme) || null; }
    _tokenValue(path) { var t = this._theme(); return t ? t.token(path) : undefined; }

    _changeBinding(value) {
        this._bindingChange = true;
        try { this.change(value); } finally { this._bindingChange = false; }
    }

    // ---- the field's row: [breakpoint ▾][static | binding ▾][the value] -------------------------
    _bpSelect() {
        var r = this.responsive;
        if (!r || !r.items || !r.items.length) return nothing;
        var sel = r.selected || "";
        var cur = r.items.filter(function (it) { return it.id === sel; })[0];
        // Both selects of this frame (the breakpoint, and static / binding below) take their shown choice from the data on every draw
        // (.value with live): once a person has used a select, the browser ignores its options' selected attributes, so a redraw after a
        // change showed the old choice and it had to be chosen twice.
        return html`<div class="knx-fs-cell knx-fs-bp">
            <select class="knx-control knx-bp-select" .value="${live(sel)}" title="Breakpoint: the value for every width, or for one band" aria-label="Breakpoint"
                @change="${(e) => { e.stopPropagation(); r.pick(e.target.value || null); }}">
                <option value="" ?selected="${!sel}">All</option>
                ${r.items.map(function (it) {
                    var mark = it.design ? " ★" : it.set ? " •" : "";
                    var tip = (it.range ? it.range : "") + (it.design ? " — the design" : it.set ? " — set here" : " — inherited") + (it.value !== undefined && it.value !== "" ? ": " + it.value : "");
                    return html`<option value="${it.id}" ?selected="${it.id === sel}" title="${tip}">${it.name + mark}</option>`;
                })}
            </select>
            ${cur && cur.set && !cur.design ? html`<button type="button" class="knx-icon-btn knx-bp-clear" title="${cur.name}: inherit again" @click="${(e) => { e.stopPropagation(); r.clear(cur.id); }}"><i class="fa fa-times"></i></button>` : nothing}
        </div>`;
    }

    _modeSelect() {
        var m = this.modes;
        if (!m) return nothing;
        return html`<div class="knx-fs-cell knx-fs-mode">
            <select class="knx-control knx-mode-select" .value="${live(m.bound ? "binding" : "static")}" aria-label="Static or binding" title="Static: a fixed value. Binding: the first source with a value, in priority order"
                @change="${(e) => { e.stopPropagation(); if (e.target.value === "binding") m.toBinding(); else m.toStatic(); }}">
                <option value="static" ?selected="${!m.bound}">static</option>
                <option value="binding" ?selected="${!!m.bound}">binding</option>
            </select>
        </div>`;
    }

    get controlId() {
        return this._uid + "-c";
    }

    _head() {
        if (!this.label && !this.actions && !this.badge) return nothing;
        return html`<div class="knx-field-head">
            <label class="knx-label" for="${this.controlId}">${icon(this.icon)}<span>${this.label || ""}</span>${this.required ? html`<span class="knx-req">*</span>` : nothing}${this.badge ? html`<span class="knx-badge">${this.badge}</span>` : nothing}</label>
            ${this.modified ? html`<span class="knx-dot" title="Changed from the default"></span>` : nothing}
            ${this.actions || nothing}
        </div>`;
    }

    _foot() {
        return html`${this.invalid && this.message ? html`<div class="knx-message">${this.message}</div>` : nothing}${this.help ? html`<div class="knx-help">${this.help}</div>` : nothing}`;
    }

    /**
     * Label on top (+ the breakpoint chips), the control (bound: the binding priority list below it, this control
     * holding its fixed value), then the message / help.
     *
     * A binding is ONE UI: the priority list (knx-binding-list) and the dialog it opens. A value that is not a
     * list ({ $bind: [...] }) is simply not bound, and the field draws its plain control — never a second,
     * older binding editor. Hosts convert a legacy binding string with shownBinding() before setting .binding.
     */
    frame(control) {
        var listed = !!(this.binding && typeof this.binding === "object" && Array.isArray(this.binding.$bind));
        var table = nothing;
        if (listed) {
            // a binding priority list: the row's value follows it; the table below lists its sources,
            // the static value (this widget's control) last.
            // propType / propSpec travel from the host's field row (Nexa: render-fields.js) through this widget to the list and on to
            // the host's binding dialog, which draws a mapped value exactly as this row draws one: the same choices, the same limits.
            table = html`<div class="knx-bt">
                <knx-binding-list .value="${this.binding}" .access="${this.access === "write" ? "write" : ""}" .providers="${this.providers || null}"
                    .propLabel="${this.label || ""}" .tokens="${this.tokens || ""}" .propType="${this.propType || ""}" .propSpec="${this.propSpec || null}" .staticText="${this.binding.static === undefined || this.binding.static === null || this.binding.static === "" ? "" : str(this.binding.static)}"
                    @knx-change="${(e) => { e.stopPropagation(); this._changeBinding(e.detail.value); }}"
                    @knx-unbind="${(e) => { e.stopPropagation(); if (this.modes) this.modes.toStatic(); }}"></knx-binding-list>
                ${this.access === "write" ? nothing : html`<div class="knx-bt-row knx-bt-static">
                    <span class="knx-bt-n">${this.binding.$bind.length + 1}</span>
                    <span class="knx-bt-kind">${typeof getHost().editBinding === "function" ? "otherwise" : "static"}</span>
                    <div class="knx-bt-ref">${control}</div>
                    <span class="knx-bt-act"></span>
                </div>`}
            </div>`;
            control = html`<div class="knx-control knx-follows" aria-disabled="true">${this.access === "write" ? "writes to the first tag / variable below" : "follows the binding priority below"}</div>`;
        }
        var bar = this.responsive && this.responsive.items && this.responsive.items.length || this.modes;
        var row = bar ? html`<div class="knx-fs-row">${this._bpSelect()}${this._modeSelect()}<div class="knx-fs-cell knx-fs-value">${control}</div></div>` : control;
        return html`<div class="knx-field ${this.invalid ? "knx-invalid" : ""}">${this._head()}${row}${table}${this._foot()}</div>`;
    }
}

/**
 * A small setting a field remembers in this browser (a section folded, a tree's open branches): read it with one
 * argument, write it with two. Storage that is blocked (a private window) only means it is not remembered.
 * @param {string} key
 * @param {string} [value]
 * @returns {string | null}
 */
export function remembered(key, value) {
    try {
        if (value === undefined) return window.localStorage.getItem(key);
        window.localStorage.setItem(key, value);
    } catch (e) { /* storage blocked: not remembered */ }
    return null;
}
