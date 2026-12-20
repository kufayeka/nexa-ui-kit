// --- knx-inspector: a property tree over one editor pane (the pattern of the inspector of the Nexa dashboard) ---------
// Every property of the thing being edited is a row of a tree (with a search, groups as dividers, lists as groups whose
// items are rows); the row that is selected is edited in the one pane under the tree. Nothing piles up: the tree scrolls
// in its own part, the pane shows one property, and the line between them is dragged with the mouse.
//
//   .nodes     the rows, as knx-tree nodes, with what the inspector needs on top:
//                render()         the pane of this row (a Lit template); a row with none selects its first child that has one
//                onAction(action) a button of the row was pressed (actions: [{ id, icon, title }], as knx-tree)
//                onRename(name)   the label was edited in place (only rows with renamable: true)
//   .selected  the id of the row being edited (the inspector keeps it when the host does not)
//   persist-key  remembers the open rows, the layout and the size of the tree
//   layout       "columns" (the tree on the left, the pane on the right) or "stacked" (the tree over the pane). Left out: columns when the inspector is wide enough, else stacked;
//                the two buttons at its top change it, and the choice is remembered (persist-key)
//   tree-width   the width of the tree in pixels until the line is dragged (left out: 38%)
//   placeholder  of the search box
//   caption, chip  the title line at the very top, as the API Maker has it: "Inspector" on the left and the id of what is selected
//                (or "3 nodes", "flow") in a small chip on the right. Left out: no title line (a page that has its own title).
//   .heading   what is being edited, drawn above the tree the same way in every studio (the "kind" line):
//                { title, type, icon, color, issues }
//                title  the name of the thing (a node's label, a component's name); type: its kind in a small badge
//                color  the colour dot of its category (a Logic node's colour, a component category's colour); icon: an
//                       fa class drawn when there is no colour
//                issues the problems of the thing as a whole (kit/issues.js): their lines are drawn under the heading
//              The kind line holds nothing else. What this kind of thing is, the link to its help and the buttons that act on it
//              (Duplicate, Delete ...) are the pane of the first row, drawn with aboutPane() below, as the API Maker's "about" row is.
// A row (a node of .nodes) may also carry, as plain data, so every studio says these things the same way:
//   value      what the row shows on its right: a string is cut to 28 characters with "…" (shortValue), as the API Maker does
//   onOpen()   a double click on the row: what "activating" it means for this row (the Nexa Studio opens the dialog of a Logic node at
//              the field of the row). Left out: a double click does nothing more than the click.
//   required   true: the label gets " *" (the field itself shows its own * from ?required)
//   help       { onHelp(), title? }: a ? button on the row that opens the help of this property
//   issues     [{ level, text }] (kit/issues.js): the row is painted red (an error) or amber (a warning), and the lines are
//              drawn under the editor in the pane, so a mistake is read where it is mended
// Events: knx-inspector-select { id }.
//
// editableList({ ... }) makes the group of a LIST (params, query fields, responses ...): a + on the group, a pencil and a
// bin on each item, and rename in place. Every list of every inspector is made by it, so they all look and behave the same.
import { html, nothing } from "lit";
import { KitElement, remembered } from "./base.js";
import { issueLines, worstLevel } from "./issues.js";

const HELP_ACTION = "help";

/**
 * What a row shows on its right, short: one line, at most 28 characters with "…" at the end, a list as "N items" and an object as "{…}".
 * This is the API Maker's rule, and the only one: every inspector cuts its values this way, so the tree never needs to scroll sideways.
 */
export function shortValue(value) {
    if (value === undefined || value === null || value === "") return "";
    if (typeof value === "object") return Array.isArray(value) ? value.length + " items" : "{…}";
    const text = String(value).replace(/\s+/g, " ");
    return text.length > 28 ? text.slice(0, 27) + "…" : text;
}

/**
 * The pane of the first row of an inspector (the API Maker's "about" row), the same in every studio: one or two sentences of what this
 * kind of thing is with a "Help on …" link after them, then the host's own fields (body), then the buttons that act on the whole thing as
 * small ghost buttons at the bottom (Duplicate, Delete ...). The kind line above the tree stays the name and the kind only.
 * @param {{ help?: any, helpLabel?: string, onHelp?: Function, body?: any, actions?: ({ id?: string, label: string, title?: string, danger?: boolean, onClick: Function } | null | false)[] }} o
 *   onHelp left out: no link (a kind that has no help page yet). An action's id becomes its data-action, so a test can find the button.
 */
export function aboutPane(o) {
    const actions = (o.actions || []).filter(Boolean);
    const hasLink = typeof o.onHelp === "function";
    const link = hasLink
        ? html` <a class="knx-insp-help-link" href="#" data-help-link @click=${(e) => { e.preventDefault(); o.onHelp(); }}><i class="fa fa-question-circle-o"></i> ${o.helpLabel || "Help"}</a>` : nothing;
    return html`${o.help || hasLink ? html`<p class="knx-insp-about">${o.help || ""}${link}</p>` : nothing}
        ${o.body || nothing}
        ${actions.length ? html`<div class="knx-insp-actions">${actions.map((a) => html`<button type="button" class="knx-button knx-sm knx-ghost ${a.danger ? "knx-danger" : ""}"
            data-action=${a.id || nothing} title=${a.title || nothing} @click=${() => a.onClick()}>${a.label}</button>`)}</div>` : nothing}`;
}

/**
 * The rows as knx-tree draws them: the plain data of a row (required, help, issues) made into what the tree knows (the label with " *",
 * a ? action, a class that paints the row). The host's own objects are not changed: the inspector keeps them to call render() and the
 * handlers, and only the copies go to the tree.
 */
function treeRows(nodes) {
    return (nodes || []).map((n) => {
        const level = worstLevel(n.issues);
        const extraActions = n.help && typeof n.help.onHelp === "function"
            ? [{ id: HELP_ACTION, icon: "fa fa-question-circle-o", title: n.help.title || "Help on " + (typeof n.label === "string" ? n.label : "this property") }] : [];
        const label = n.required && typeof n.label === "string" ? n.label + " *" : n.label;
        const cls = [n.cls || "", level ? "knx-insp-row-" + (level === "error" ? "error" : "warn") : ""].filter(Boolean).join(" ");
        return Object.assign({}, n, {
            label,
            // A property row's value is cut to 28 characters, as the API Maker always cut it. A group row keeps its whole text and lets the
            // row's own ellipsis cut it at the edge, because a group's value is a summary (a route's "GET /orders?status") that the API Maker
            // showed in full when there is room. A host's own template (the SDK's value cell) is kept as it is: it shortens its own text.
            value: typeof n.value === "string" && !n.children ? shortValue(n.value) : n.value,
            cls,
            actions: (n.actions || []).concat(extraActions),
            children: n.children ? treeRows(n.children) : n.children
        });
    });
}

/** Every node of a tree, depth first, with the chain of its parents. */
function walk(nodes, parents, out) {
    (nodes || []).forEach((n) => { out.push({ node: n, parents }); walk(n.children, parents.concat(n), out); });
    return out;
}
/** The node to edit for an id: the node, or (for a group with no pane) its first descendant that has one. */
function editable(entry, all) {
    if (!entry) return null;
    if (typeof entry.node.render === "function") return entry;
    const inside = all.filter((x) => x.parents.indexOf(entry.node) !== -1 && typeof x.node.render === "function");
    return inside[0] || null;
}

export class KnxInspector extends KitElement {
    static properties = {
        nodes: { attribute: false },
        selected: { type: String },
        persistKey: { type: String, attribute: "persist-key" },
        placeholder: { type: String },
        emptyText: { type: String, attribute: "empty-text" },
        layout: { type: String },
        // the width of the tree in pixels until the author drags the line (a page with a wide editor, such as a matrix, gives the tree less); left out: 38%
        treeWidth: { type: Number, attribute: "tree-width" },
        // a checkbox on each row of the tree, and the ids that are ticked (as knx-tree; knx-tree-check bubbles from it)
        checkboxes: { type: Boolean },
        checked: { attribute: false },
        heading: { attribute: false },
        caption: { type: String },
        chip: { type: String },
        _treeHeight: { state: true },
        _treeWidth: { state: true },
        _wide: { state: true }
    };

    constructor() {
        super();
        this.nodes = [];
        this.selected = "";
        this.placeholder = "Search properties";
        this.emptyText = "Nothing to edit";
        this._treeHeight = null;
        this._treeWidth = null;
        this.layout = "";
        this._wide = true;
    }

    /** The layout in use: the one chosen (or remembered), else columns when the inspector is wide enough. */
    _layout() { return this.layout || (this._wide ? "columns" : "stacked"); }
    setLayout(value) {
        this.layout = value;
        if (this.persistKey) remembered("knx-inspector-layout:" + this.persistKey, value);
    }

    firstUpdated() {
        // the width decides the layout when nobody chose one: measured now, and whenever the inspector is resized
        const measure = () => { const w = this.getBoundingClientRect().width; if (w) this._wide = w >= 720; };
        measure();
        if (typeof ResizeObserver !== "undefined") { this._ro = new ResizeObserver(measure); this._ro.observe(this); }
    }
    disconnectedCallback() { if (this._ro) this._ro.disconnect(); super.disconnectedCallback(); }

    connectedCallback() {
        super.connectedCallback();
        if (this.persistKey) {
            const h = Number(remembered("knx-inspector-h:" + this.persistKey)); if (h > 40) this._treeHeight = h;
            const w = Number(remembered("knx-inspector-w:" + this.persistKey)); if (w > 120) this._treeWidth = w;
            const l = remembered("knx-inspector-layout:" + this.persistKey); if (l === "columns" || l === "stacked") this.layout = l;
        }
    }

    _entries() { return walk(this.nodes, [], []); }
    _find(id) { return this._entries().filter((x) => x.node.id === id)[0] || null; }

    /** Selects a row (as a click does). */
    select(id) {
        const all = this._entries();
        const target = editable(all.filter((x) => x.node.id === id)[0], all);
        this.selected = target ? target.node.id : id;
        this.dispatchEvent(new CustomEvent("knx-inspector-select", { detail: { id: this.selected }, bubbles: true, composed: true }));
    }

    _onAction(e) {
        e.stopPropagation();
        const found = this._find(e.detail.id);
        if (!found) return;
        // the ? of a row (its `help`): the help of that property, the same button in every studio
        if (e.detail.action === HELP_ACTION && found.node.help && typeof found.node.help.onHelp === "function") { found.node.help.onHelp(); return; }
        // a renamable row is renamed where it is, in the tree; the answer comes back as knx-tree-rename
        if (e.detail.action === "rename" && typeof found.node.onRename === "function") { this.querySelector("knx-tree-panel").startRename(e.detail.id); return; }
        if (typeof found.node.onAction === "function") found.node.onAction(e.detail.action);
    }
    /** A double click on a row: the click before it selected the row, and the row's onOpen (when it has one) says what activating it means. */
    _onOpen(e) {
        e.stopPropagation();
        const found = this._find(e.detail.id);
        if (found && typeof found.node.onOpen === "function") found.node.onOpen();
    }
    _onRename(e) {
        e.stopPropagation();
        const found = this._find(e.detail.id);
        if (found && typeof found.node.onRename === "function" && e.detail.name) found.node.onRename(e.detail.name);
    }
    /** A row dropped on another: the row that was dragged decides what it means (a list reorders its own items and ignores a drop anywhere else). */
    _onMove(e) {
        e.stopPropagation();
        const found = this._find(e.detail.id);
        if (found && typeof found.node.onMove === "function") found.node.onMove(e.detail.targetId, e.detail.position);
    }

    /** The line between the tree and the pane, dragged with the mouse: the tree gets the height (stacked) or the width (columns). */
    _drag(e) {
        e.preventDefault();
        const tree = this.querySelector(".knx-inspector-tree");
        const columns = this._layout() === "columns";
        const start = columns ? e.clientX : e.clientY;
        const box = tree.getBoundingClientRect();
        const from = columns ? box.width : box.height;
        const room = this.getBoundingClientRect();
        const move = (ev) => {
            if (columns) this._treeWidth = Math.max(160, Math.min(from + ev.clientX - start, room.width - 240));
            else this._treeHeight = Math.max(60, Math.min(from + ev.clientY - start, room.height - 80));
        };
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            if (this.persistKey && columns && this._treeWidth) remembered("knx-inspector-w:" + this.persistKey, String(Math.round(this._treeWidth)));
            if (this.persistKey && !columns && this._treeHeight) remembered("knx-inspector-h:" + this.persistKey, String(Math.round(this._treeHeight)));
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    }

    /** The title line at the very top (caption on the left, the chip on the right), as the API Maker's right pane has it. */
    captionTemplate() {
        if (!this.caption) return nothing;
        return html`<div class="knx-pane-head knx-insp-caption" data-caption><span>${this.caption}</span><span class="knx-insp-sp"></span>${this.chip ? html`<span class="knx-mini-badge" data-chip>${this.chip}</span>` : nothing}</div>`;
    }

    /** The kind line above the tree: the colour dot (or icon), the name, the kind as a badge, optional quick actions, and the problems of the thing. */
    headingTemplate() {
        const h = this.heading;
        if (!h) return nothing;
        const level = worstLevel(h.issues);
        const actions = Array.isArray(h.actions) && h.actions.length ? h.actions : null;
        return html`<div class="knx-insp-heading ${level ? "knx-insp-heading-" + (level === "error" ? "error" : "warn") : ""}" data-heading>
            <div class="knx-insp-kind">
                ${h.color ? html`<span class="knx-insp-dot" style=${"--c:" + h.color}></span>` : h.icon ? html`<i class=${h.icon}></i>` : nothing}
                <b class="knx-insp-title">${h.title || ""}</b>
                ${h.type ? html`<span class="knx-insp-type">${h.type}</span>` : nothing}
                ${actions || (!this.caption && this.chip) ? html`<span class="knx-insp-sp"></span>` : nothing}
                ${actions ? html`<span class="knx-insp-head-actions">${actions.map((a) => html`<button type="button" class="knx-insp-head-act" data-heading-action=${a.id} title=${a.title || a.label || ""} aria-label=${a.title || a.label || ""} ?disabled=${!!a.disabled} @click=${(e) => { e.stopPropagation(); if (a.onClick) a.onClick(e); }}><i class=${a.icon}></i></button>`)}</span>` : nothing}
                ${!this.caption && this.chip ? html`<span class="knx-mini-badge" data-chip>${this.chip}</span>` : nothing}
            </div>
            ${issueLines(h.issues)}
        </div>`;
    }

    render() {
        const all = this._entries();
        let current = editable(all.filter((x) => x.node.id === this.selected)[0], all);
        if (!current) current = editable(all[0], all);
        const crumbs = current ? current.parents.map((p) => (typeof p.label === "string" ? p.label : p.title || "")).filter(Boolean) : [];
        const columns = this._layout() === "columns";
        const size = columns ? "width:" + (this._treeWidth ? this._treeWidth + "px" : this.treeWidth ? this.treeWidth + "px" : "38%") : "height:" + (this._treeHeight ? this._treeHeight + "px" : "42%");
        const choose = (value, icon, title) => html`<button type="button" class="knx-icon-btn ${this._layout() === value ? "knx-on" : ""}" title="${title}" data-layout="${value}" @click=${() => this.setLayout(value)}><i class="fa ${icon}"></i></button>`;
        const layoutBar = html`<span class="knx-insp-bar-sep" aria-hidden="true"></span>${choose("columns", "fa-columns", "Two columns: the tree on the left, the editor on the right")}${choose("stacked", "fa-list-alt", "One column: the tree over the editor")}`;
        // Nothing to show: the empty text once, in the place of the tree and the pane. Drawn in both, it was said twice.
        if (!all.length) {
            return html`<div class="knx-inspector knx-inspector-stacked">${this.captionTemplate()}${this.headingTemplate()}<div class="knx-inspector-empty" data-empty>${this.emptyText}</div></div>`;
        }
        return html`<div class="knx-inspector ${columns ? "knx-inspector-columns" : "knx-inspector-stacked"}">
            ${this.captionTemplate()}
            ${this.headingTemplate()}
            <div class="knx-inspector-main">
            <div class="knx-inspector-tree" style="${size}">
                <knx-tree-panel .nodes=${treeRows(this.nodes)} .selected=${current ? [current.node.id] : []} persist-key=${this.persistKey || nothing} placeholder=${this.placeholder} empty-text=${this.emptyText} renamable
                    ?checkboxes=${this.checkboxes} .checked=${this.checked || []} .toolbar=${layoutBar}
                    @knx-tree-select=${(e) => { e.stopPropagation(); this.select(e.detail.id); }} @knx-tree-action=${(e) => this._onAction(e)} @knx-tree-rename=${(e) => this._onRename(e)} @knx-tree-move=${(e) => this._onMove(e)} @knx-tree-open=${(e) => this._onOpen(e)}></knx-tree-panel>
            </div>
            <div class="knx-inspector-split" title="Drag to give the tree more or less room" data-direction="${columns ? "columns" : "stacked"}" @pointerdown=${(e) => this._drag(e)}></div>
            <div class="knx-inspector-pane">
                ${current ? html`<div class="knx-inspector-head">
                        ${crumbs.length ? html`<span class="knx-inspector-crumbs">${crumbs.join(" › ")} ›</span>` : nothing}
                        <b>${current.node.label}</b>${current.node.value ? html`<span class="knx-inspector-value">${typeof current.node.value === "string" ? shortValue(current.node.value) : current.node.value}</span>` : nothing}</div>
                    <div class="knx-inspector-body">${current.node.render()}${issueLines(current.node.issues)}</div>`
                    : html`<div class="knx-inspector-empty">${this.emptyText}</div>`}
            </div>
            </div>
        </div>`;
    }
}

/**
 * The group of a list, for a knx-inspector: the items are its children, and every list looks and behaves the same.
 * @param {{ id: string, label: string, icon?: string, value?: any, items: { key: string, label?: any, value?: any, icon?: string, render?: Function }[],
 *   render?: Function, addTitle?: string, onAdd?: Function, onRename?: (key: string, name: string) => void, onDelete?: (key: string) => void,
 *   renamable?: boolean, extraActions?: object[], onExtraAction?: Function, emptyText?: string,
 *   onMove?: (key: string, targetKey: string | null, position: "before" | "after") => void }} o
 *   onMove: given, the items can be dragged to a place in their own list (targetKey null: a drop on the row of the list itself, "before" = to the start, "after" = to the end); never into another list
 */
export function editableList(o) {
    const items = o.items || [];
    const movable = typeof o.onMove === "function";
    const prefix = o.id + "/";
    // the key of a row of THIS list (a direct item, not a row deeper down such as the fields of an object field), or null for anything else
    const keyOf = (id) => { if (id.indexOf(prefix) !== 0) return null; const key = id.slice(prefix.length); return key.indexOf("/") === -1 && items.some((x) => x.key === key) ? key : null; };
    const renamable = o.renamable !== false && typeof o.onRename === "function";
    const groupActions = (o.extraActions || []).concat(typeof o.onAdd === "function" ? [{ id: "add", icon: "fa fa-plus", title: o.addTitle || "Add" }] : []);
    const itemActions = [].concat(renamable ? [{ id: "rename", icon: "fa fa-pencil", title: "Rename" }] : [], typeof o.onDelete === "function" ? [{ id: "delete", icon: "fa fa-trash", title: "Remove" }] : []);
    return {
        id: o.id, label: o.label, icon: o.icon || "fa fa-list", value: o.value, container: true, draggable: false, renamable: false,
        badge: String(items.length), actions: groupActions,
        render: o.render || (() => html`<div class="knx-inspector-list-empty">${items.length ? "Select an item in the tree to edit it." : (o.emptyText || "Nothing yet.")}
            ${typeof o.onAdd === "function" ? html`<button type="button" class="knx-btn" @click=${() => o.onAdd()}><i class="fa fa-plus"></i> ${o.addTitle || "Add"}</button>` : nothing}</div>`),
        onAction: (action) => { if (action === "add") o.onAdd(); else if (o.onExtraAction) o.onExtraAction(action); },
        children: items.map((it) => ({
            id: o.id + "/" + it.key, label: it.label === undefined ? it.key : it.label, value: it.value, icon: it.icon || "fa fa-minus", draggable: movable,
            renamable, actions: itemActions.concat(it.actions || []), render: it.render, children: it.children,
            onMove: (targetId, position) => {
                if (!movable) return;
                // dropped on the row of the list itself: to the end; on another item of it: before or after that one; anywhere else: nothing
                if (targetId === o.id) { o.onMove(it.key, null, position === "before" ? "before" : "after"); return; }
                const to = keyOf(targetId);
                if (to !== null && to !== it.key && (position === "before" || position === "after")) o.onMove(it.key, to, position);
            },
            onAction: (action) => {
                if (action === "delete") o.onDelete(it.key);
                else if (it.onAction) it.onAction(action);
            },
            onRename: (name) => { if (name !== it.key) o.onRename(it.key, name); }
        }))
    };
}

/** A list on its own (a page that edits one list): a knx-inspector with that one group. Set `.list` to the options of editableList. */
export class KnxEditableList extends KnxInspector {
    static properties = Object.assign({}, KnxInspector.properties, { list: { attribute: false } });
    render() { this.nodes = this.list ? [editableList(this.list)] : []; return super.render(); }
}
