// --- Composite widgets and layout ---------------------------------------------------
// Widgets:  knx-code  knx-tag  knx-list  knx-state-switcher  knx-alert  knx-badge  knx-field
// Layout:   knx-section  knx-tabs + knx-tab  knx-row — containers for children you
//           write yourself in the inspector template:
//               <knx-tabs><knx-tab label="Data" icon="fa fa-exchange">...</knx-tab></knx-tabs>
//               <knx-section heading="Format">...</knx-section>
//               <knx-row>...two widgets side by side...</knx-row>
//           They are plain custom elements (not Lit): the children belong to
//           YOUR template, a container only adds its header / tab bar in front
//           of them and shows / hides them.
import { html, nothing } from "lit";
import { KitElement, str, icon, getHost, lookupBinding, remembered } from "./base.js";
import { KnxCombobox } from "./inputs.js";

function faIcon(cls) {
    var i = document.createElement("i");
    i.className = cls;
    i.setAttribute("aria-hidden", "true");
    return i;
}

// ---- knx-code ---------------------------------------------------------------------
// One-line preview + "Edit…" -> the host's code editor (a tray with CM6 in the
// Nexa editor). Without a host: an inline monospace textarea.
// (`language`, not `lang`: HTMLElement.lang is the element's own language.)
export class KnxCode extends KitElement {
    // `defaultText`: what the editor's "Load" button puts in (a string, or a function returning one): the component's own CSS. Nothing of it is
    // saved until the user loads it and presses Done: a component that is not edited keeps no copy.
    static properties = { language: { type: String }, editorTitle: { type: String, attribute: "editor-title" }, defaultText: { attribute: false }, _inline: { state: true } };
    _actions() {
        var d = this.defaultText;
        var has = typeof d === "function" || (typeof d === "string" && d !== "");
        if (!has && (this.language || "css") !== "css") return undefined;
        var acts = [];
        if (has) acts.push({ text: "Load CSS", title: "Put this component's own CSS in the editor, to edit it", run: function () { return typeof d === "function" ? d() : d; } });
        acts.push({ text: "Reset CSS", title: "Empty the editor: the component goes back to its own CSS", run: function () { return ""; } });
        return acts;
    }
    _preview() {
        var v = str(this.value);
        if (!v.trim()) return html`<span class="knx-empty-text">${this.placeholder || "(empty)"}</span>`;
        var first = v.split("\n").find((l) => l.trim()) || "";
        var lines = v.split("\n").length;
        return html`<span>${first.trim()}</span><span style="margin-left:auto;flex:0 0 auto;color:var(--knx-text-faint);">${lines > 1 ? lines + " lines" : v.length + " chars"}</span>`;
    }
    _edit() {
        var h = getHost();
        if (typeof h.openCode !== "function") { this._inline = !this._inline; return; }
        Promise.resolve(h.openCode({ title: this.editorTitle || ("Edit " + (this.label || "code")), value: str(this.value), lang: this.language || "css", help: this.help, actions: this._actions() }))
            .then((v) => { if (typeof v === "string" && v !== str(this.value)) this.change(v); });
    }
    render() {
        return this.frame(html`<div class="knx-code">
                <div class="knx-code-preview" id="${this.controlId}" title="${str(this.value)}">${this._preview()}</div>
                <button type="button" class="knx-btn" ?disabled="${this.disabled || this.readonly}" @click="${this._edit}"><i class="fa fa-code"></i> Edit…</button>
            </div>
            ${this._inline ? html`<textarea class="knx-control knx-mono" rows="8" style="margin-top:4px;" .value="${str(this.value)}"
                @change="${(e) => this.change(e.target.value)}"></textarea>` : nothing}`);
    }
}

// ---- knx-tag ------------------------------------------------------------------------
// A tag reference "{provider:address}" of any registered tag provider
// (Sparkplug today; OPC UA / SQL / UDT when they register). Provider chips
// (when more than one is allowed), the address with the provider's
// suggestions, a clear button and a live validity line. `providers` limits
// the choice (an input's `providers`); a template parameter "{name}" is
// accepted too.
// The tag providers come from the host (setHost({ tags })) and, when it gives none, from the Nexa SDK in the page (window.NexaSDK:
// listTagProviders / getTagProvider / parseTag / makeTag). Without either the field is a plain text box with the "{...}" checks.
function sdkApi() {
    return getHost().tags || window.NexaSDK || null;
}

// {name}, or a path into one: {motor.Speed}, {$route.params.id}, {list[0].x}
var PARAM_RE = /^\{[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[\d+\])*\}$/;
// {path} bindings anywhere inside a text
var EMBEDDED_RE = /\{([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[\d+\])*)\}/g;

export class KnxTag extends KnxCombobox {
    // tags-only: just tag suggestions, no binding list (a binding list's own tag row, a Logic node's write target)
    static properties = { access: { type: String }, providers: { attribute: false }, tagsOnly: { type: Boolean, attribute: "tags-only" }, _provider: { state: true } };
    constructor() {
        super();
        this.mono = true;
        this.clearable = true;
        this._provider = null;
        this.source = () => {
            var p = this._currentProvider();
            var tags = !p || typeof p.list !== "function" ? [] : (p.list() || []).map((t) => ({ value: this._make(p.name, t.address), label: t.label || t.address, detail: t.detail || t.address }));
            // the variables / template parameters the node can bind to ({name}), nearest first
            return this._variables().map((v) => ({ value: "{" + v.name + "}", label: "{" + v.name + "}", detail: "variable · " + v.owner.name + " = " + str(v.value) })).concat(tags);
        };
    }
    _variables() {
        if (this.tagsOnly) return [];
        var h = getHost();
        try { return typeof h.listVariables === "function" ? (h.listVariables() || []) : []; } catch (e) { return []; }
    }
    _allowed() {
        var sdk = sdkApi();
        var all = sdk ? sdk.listTagProviders() : [];
        return this.providers && this.providers.length ? all.filter((p) => this.providers.indexOf(p.name) !== -1) : all;
    }
    _make(provider, address) {
        var sdk = sdkApi();
        return sdk ? sdk.makeTag(provider, address) : "{" + provider + ":" + address + "}";
    }
    _currentProvider() {
        var sdk = sdkApi();
        if (!sdk) return null;
        var t = sdk.parseTag(str(this.value));
        var allowed = this._allowed();
        var name = (t && t.known && t.provider) || this._provider || (allowed[0] && allowed[0].name);
        return name ? sdk.getTagProvider(name) : null;
    }
    willUpdate(changed) {
        if (changed.has("access") && !this.badge && this.access) this.badge = this.access === "write" ? "WRITE" : "READ";
        if (!this.placeholder || this._autoPlaceholder) {
            var p = this._currentProvider();
            this.placeholder = p ? "{" + p.name + ":" + (p.placeholder || "address") + "}" : "{provider:address}";
            this._autoPlaceholder = true;
        }
    }
    _status() {
        var v = str(this.value).trim();
        if (!v) return nothing;
        var sdk = sdkApi();
        var t = sdk ? sdk.parseTag(v) : null;
        if (t && t.valid) {
            var p = sdk.getTagProvider(t.provider);
            return html`<div class="knx-tag-status knx-ok"><i class="${(p && p.icon) || "fa fa-check"}"></i><span>${p ? p.label + ": " : ""}${t.display}</span></div>`;
        }
        if (/^\{\$route\.query\.[A-Za-z_$][\w$]*\}$/.test(v)) {
            return html`<div class="knx-tag-status knx-ok"><i class="fa fa-link"></i><span>URL query parameter ?${v.slice(14, -1)}=…${this.access === "write" ? " (written to the address bar)" : ""}</span></div>`;
        }
        if (this.access === "write" && /^\{(msg\b|\$route\.(params|path|hash)\b)/.test(v)) {
            return html`<div class="knx-tag-status knx-bad"><i class="fa fa-exclamation-triangle"></i><span>read-only — write to a tag, a variable or {$route.query.name}</span></div>`;
        }
        if (PARAM_RE.test(v)) {
            var hitW = lookupBinding(this._variables(), v.slice(1, -1));
            var known = hitW && hitW.entry;
            return known
                ? html`<div class="knx-tag-status knx-ok"><i class="fa fa-link"></i><span>${known.owner.kind === "template" ? "parameter / variable" : "variable"} of ${known.owner.name} (now ${str(known.value)})</span></div>`
                : html`<div class="knx-tag-status"><i class="fa fa-link"></i><span>variable or template parameter ${v} (not declared around this node)</span></div>`;
        }
        // text with bindings in it: "Line {line} — {count} pcs" (each {name} is replaced, the rest stays text)
        var embedded = v.match(EMBEDDED_RE);
        if (embedded && !(t && t.valid)) {
            var vars = this._variables();
            var missing = [];
            var preview = v.replace(EMBEDDED_RE, function (whole, path) {
                var hit = lookupBinding(vars, path);
                if (!hit) { missing.push(path); return whole; }
                return hit.exact && !/^\(/.test(str(hit.entry.value)) ? str(hit.entry.value) : "‹" + path + "›";
            });
            return missing.length
                ? html`<div class="knx-tag-status"><i class="fa fa-font"></i><span>text with bindings — not declared around this node: ${missing.join(", ")}</span></div>`
                : html`<div class="knx-tag-status knx-ok"><i class="fa fa-font"></i><span>text with bindings → "${preview}"</span></div>`;
        }
        if (t && !t.known) return html`<div class="knx-tag-status knx-bad"><i class="fa fa-exclamation-triangle"></i><span>unknown tag provider "${t.provider}"</span></div>`;
        return html`<div class="knx-tag-status knx-bad"><i class="fa fa-exclamation-triangle"></i><span>not a valid tag${t ? " for " + t.provider : ""} — {provider:address}</span></div>`;
    }
    _foot() {
        // a binding list: the table says it all
        if (this._listed()) return super._foot();
        return html`${this._status()}${super._foot()}`;
    }
    _listed() { return !!(this.binding && typeof this.binding === "object" && Array.isArray(this.binding.$bind)); }
    render() {
        // an input / output of a component as a binding priority list (the inspector sets
        // .binding): the field's row, the table of sources; an input's static value (shown while
        // no source has one) is the last row, a write target has none (KitElement.frame)
        if (!this.tagsOnly && this._listed()) {
            var st = this.binding.static;
            return this.frame(this.access === "write" ? nothing : html`<knx-text class="knx-tag-static" .value="${st === undefined || st === null ? "" : st}" placeholder="(none: unknown, ???)"
                @knx-change="${(e) => { e.stopPropagation(); var v = e.detail.value; this.change(v === "" ? undefined : v); }}"></knx-text>`);
        }
        // No binding list: the address picker alone (the provider chips and the suggestions below). There is ONE binding UI —
        // the priority list with its dialog, drawn above when the host sets .binding — so a field without one does not offer a
        // second, older way to pick a source; a write target (a Logic node's tag) wants one address anyway.
        var allowed = this._allowed();
        var field = super.render();
        if (allowed.length < 2) return field;
        var current = this._currentProvider();
        // provider chips above the address (only when there is a choice)
        return html`<div class="knx-tag-providers">${allowed.map((p) => html`<button type="button" class="knx-state ${current && current.name === p.name ? "knx-on" : ""}"
            title="${p.label}" @click="${() => {
                this._provider = p.name;
                var v = str(this.value);
                if (v && !PARAM_RE.test(v) && !(current && current.name === p.name)) this.change("");
            }}">${icon(p.icon)} ${p.label}</button>`)}</div>${field}`;
    }
}

// ---- knx-list -----------------------------------------------------------------------
// Rows with add / remove / drag-reorder. The row content comes from
// `renderItem(item, index, set(newItem))`; `newItem()` builds a fresh item.
// Value: the array. (Method names avoid add/remove/move: remove() is the
// DOM's own Element.remove(), which Lit calls.)
export class KnxList extends KitElement {
    static properties = {
        renderItem: { attribute: false }, newItem: { attribute: false },
        addLabel: { type: String, attribute: "add-label" }, sortable: { type: Boolean },
        min: { type: Number }, max: { type: Number }, emptyText: { type: String, attribute: "empty-text" },
        _drag: { state: true }
    };
    constructor() { super(); this.sortable = true; this._drag = null; }
    get items() { return Array.isArray(this.value) ? this.value : []; }
    // `item`: the new row value, or fn(current row) -> new row value (so two quick
    // edits of different fields in one row can't overwrite each other)
    _set(index, item) {
        var next = this.items.slice();
        next[index] = typeof item === "function" ? item(next[index]) : item;
        this.change(next);
    }
    addItem() {
        var next = this.items.slice();
        next.push(typeof this.newItem === "function" ? this.newItem() : "");
        this.change(next);
    }
    removeAt(index) {
        var next = this.items.slice();
        next.splice(index, 1);
        this.change(next);
    }
    moveItem(from, to) {
        var items = this.items;
        if (from === to || from < 0 || from >= items.length) return;
        var next = items.slice();
        var it = next.splice(from, 1)[0];
        next.splice(Math.max(0, Math.min(next.length, to > from ? to - 1 : to)), 0, it);
        this.change(next);
    }
    _gripDown(e, index) {
        if (!this.sortable || this.disabled || this.readonly) return;
        e.preventDefault();
        var box = this.querySelector(".knx-list");
        var rows = box ? Array.from(box.children).filter((el) => el.classList.contains("knx-list-row")) : [];
        this._drag = { from: index, to: index };
        var onMove = (ev) => {
            var to = rows.length;
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i].getBoundingClientRect();
                if (ev.clientY < r.top + r.height / 2) { to = i; break; }
            }
            if (!this._drag || this._drag.to !== to) this._drag = { from: index, to: to };
        };
        var onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            var d = this._drag;
            this._drag = null;
            if (d) this.moveItem(d.from, d.to);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
    }
    render() {
        var items = this.items;
        var d = this._drag;
        var canAdd = !this.disabled && !this.readonly && !(this.max > 0 && items.length >= this.max);
        var canRemove = !this.disabled && !this.readonly && !(this.min > 0 && items.length <= this.min);
        // Row widgets' own knx-change events stop at the row body: the list
        // reports the whole array as its knx-change.
        return this.frame(html`<div class="knx-list" id="${this.controlId}">
            ${items.length ? items.map((item, i) => html`<div class="knx-list-row ${d && d.from === i ? "knx-dragging" : ""} ${d && d.to === i && d.from !== i ? "knx-drop-before" : ""}">
                ${this.sortable ? html`<span class="knx-list-grip" title="Drag to reorder" @pointerdown="${(e) => this._gripDown(e, i)}"><i class="fa fa-bars"></i></span>` : nothing}
                <div class="knx-list-body" @knx-change="${(e) => e.stopPropagation()}">${typeof this.renderItem === "function" ? this.renderItem(item, i, (v) => this._set(i, v)) : str(item)}</div>
                <button type="button" class="knx-icon-btn" title="Remove" style="margin-top:4px;" ?disabled="${!canRemove}" @click="${() => this.removeAt(i)}"><i class="fa fa-trash-o"></i></button>
            </div>`) : html`<div class="knx-list-empty">${this.emptyText || "No items"}</div>`}
            <div class="knx-list-foot">
                <button type="button" class="knx-btn" ?disabled="${!canAdd}" @click="${() => this.addItem()}"><i class="fa fa-plus"></i> ${this.addLabel || "Add"}</button>
                <span class="knx-badge">${items.length}</span>
            </div>
        </div>`);
    }
}

// ---- knx-state-switcher -----------------------------------------------------------------
// `.states` = [{ name, label, color }]; the value is the state name.
export class KnxStateSwitcher extends KitElement {
    static properties = { states: { attribute: false } };
    constructor() { super(); this.states = []; }
    render() {
        var states = this.states || [];
        var current = states.some((s) => s.name === this.value) ? this.value : (states[0] && states[0].name);
        return this.frame(html`<div class="knx-states" role="radiogroup" id="${this.controlId}">
            ${states.map((s) => html`<button type="button" role="radio" aria-checked="${s.name === current}" class="knx-state ${s.name === current ? "knx-on" : ""}"
                @click="${() => this.change(s.name)}"><span class="knx-state-dot" style="${s.color ? "background:" + s.color : ""}"></span>${s.label}</button>`)}
        </div>`);
    }
}

// ---- knx-alert / knx-badge / knx-field ------------------------------------------------------
var ALERT_ICONS = { info: "fa fa-info-circle", warn: "fa fa-exclamation-triangle", error: "fa fa-times-circle", success: "fa fa-check-circle" };
export class KnxAlert extends KitElement {
    static properties = { tone: { type: String }, text: { type: String }, content: { attribute: false } };
    render() {
        var tone = this.tone || "info";
        return html`<div class="knx-alert knx-${tone}" role="${tone === "error" ? "alert" : "note"}">${icon(this.icon || ALERT_ICONS[tone])}<div>${this.content || this.text || ""}</div></div>`;
    }
}

export class KnxBadge extends KitElement {
    static properties = { tone: { type: String }, text: { type: String } };
    render() {
        return html`<span class="knx-badge ${this.tone ? "knx-" + this.tone : ""}">${icon(this.icon)}${this.text || ""}</span>`;
    }
}

/** The field frame alone around any `.content` (a custom control in an inspector). */
export class KnxField extends KitElement {
    static properties = { content: { attribute: false } };
    render() {
        return this.frame(this.content || nothing);
    }
}

// ---- layout containers (plain custom elements; the children are yours) ------------------------

// <knx-section heading="Format" icon="fa fa-calculator" badge="2" collapsed persist-key="...">children</knx-section>
export class KnxSection extends HTMLElement {
    static get observedAttributes() { return ["heading", "icon", "badge", "collapsed"]; }
    connectedCallback() {
        this.classList.add("knx-kit", "knx-section");
        if (!this._head) {
            var key = this.getAttribute("persist-key");
            if (key) {
                var saved = remembered("knx:section:" + key);
                if (saved === "1") this.setAttribute("collapsed", "");
                if (saved === "0") this.removeAttribute("collapsed");
            }
            this._head = document.createElement("button");
            this._head.type = "button";
            this._head.className = "knx-section-head";
            this._head.addEventListener("click", () => this.toggle());
            this.insertBefore(this._head, this.firstChild);
        }
        this._paint();
    }
    attributeChangedCallback() { if (this._head) this._paint(); }
    toggle() {
        if (this.hasAttribute("collapsed")) this.removeAttribute("collapsed"); else this.setAttribute("collapsed", "");
        var key = this.getAttribute("persist-key");
        if (key) remembered("knx:section:" + key, this.hasAttribute("collapsed") ? "1" : "0");
    }
    _paint() {
        var h = this._head;
        var heading = this.getAttribute("heading") || "";
        h.hidden = !heading;
        h.setAttribute("aria-expanded", String(!this.hasAttribute("collapsed")));
        h.textContent = "";
        h.appendChild(faIcon("fa fa-angle-down knx-chevron"));
        if (this.getAttribute("icon")) h.appendChild(faIcon(this.getAttribute("icon")));
        var t = document.createElement("span");
        t.className = "knx-title";
        t.textContent = heading;
        h.appendChild(t);
        if (this.getAttribute("badge")) {
            var b = document.createElement("span");
            b.className = "knx-badge";
            b.textContent = this.getAttribute("badge");
            h.appendChild(b);
        }
        this.classList.toggle("knx-collapsed", this.hasAttribute("collapsed"));
    }
}

// <knx-tabs persist-key="..."><knx-tab label="Data" icon="fa fa-exchange">children</knx-tab>...</knx-tabs>
export class KnxTab extends HTMLElement {
    static get observedAttributes() { return ["label", "icon", "badge"]; }
    connectedCallback() { this.classList.add("knx-tab-panel"); this.setAttribute("role", "tabpanel"); }
    attributeChangedCallback() {
        var tabs = this.parentElement;
        if (tabs && typeof tabs._paint === "function") tabs._paint();
    }
}

export class KnxTabs extends HTMLElement {
    static get observedAttributes() { return ["active"]; }
    connectedCallback() {
        this.classList.add("knx-kit", "knx-tabs");
        if (!this._bar) {
            this._bar = document.createElement("div");
            this._bar.className = "knx-tabs-bar";
            this._bar.setAttribute("role", "tablist");
            this.insertBefore(this._bar, this.firstChild);
            var key = this.getAttribute("persist-key");
            if (key && !this.getAttribute("active")) this._active = remembered("knx:tab:" + key) || null;
        }
        if (!this._mo) {
            this._mo = new MutationObserver(() => this._paint());
            this._mo.observe(this, { childList: true });
        }
        this._paint();
    }
    disconnectedCallback() {
        if (this._mo) { this._mo.disconnect(); this._mo = null; }
    }
    attributeChangedCallback() { if (this._bar) this._paint(); }
    get tabs() { return Array.from(this.children).filter((c) => c.localName === "knx-tab"); }
    get active() { return this.getAttribute("active") || this._active || null; }
    select(label) {
        this._active = label;
        var key = this.getAttribute("persist-key");
        if (key) remembered("knx:tab:" + key, label);
        this._paint();
        this.dispatchEvent(new CustomEvent("knx-tab", { detail: { label: label }, bubbles: true }));
    }
    _paint() {
        if (!this._bar) return;
        var tabs = this.tabs;
        var want = this.active;
        var current = tabs.filter((t) => t.getAttribute("label") === want)[0] || tabs[0];
        this._bar.textContent = "";
        tabs.forEach((t) => {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "knx-tab" + (t === current ? " knx-on" : "");
            b.setAttribute("role", "tab");
            b.setAttribute("aria-selected", String(t === current));
            if (t.getAttribute("icon")) b.appendChild(faIcon(t.getAttribute("icon")));
            var s = document.createElement("span");
            s.textContent = t.getAttribute("label") || "";
            b.appendChild(s);
            if (t.getAttribute("badge")) {
                var bd = document.createElement("span");
                bd.className = "knx-badge";
                bd.textContent = t.getAttribute("badge");
                b.appendChild(bd);
            }
            b.addEventListener("click", () => this.select(t.getAttribute("label")));
            this._bar.appendChild(b);
            t.hidden = t !== current;
        });
    }
}

// <knx-row cols="3">children side by side</knx-row>
export class KnxRow extends HTMLElement {
    static get observedAttributes() { return ["cols"]; }
    connectedCallback() { this.classList.add("knx-row"); this._paint(); }
    attributeChangedCallback() { this._paint(); }
    _paint() {
        var n = Number(this.getAttribute("cols"));
        if (n > 0) this.style.setProperty("--knx-cols", String(n));
        else this.style.removeProperty("--knx-cols");
    }
}
