// --- knx-tree: a hierarchy tree (the look of the MQTT Sparkplug explorer) --------
//   .nodes     [{ id, label, icon, iconColor, badge, muted, children, container, actions: [{ id, icon, title, on }],
//                 value, title, cls, collapsed, draggable }]
//              label / value may be Lit templates (title: the plain text for the tooltip); value
//              shows right-aligned (a property's value); cls: extra row classes; collapsed: the
//              row starts collapsed (until the user opens it); draggable: false = not draggable
//   .selected  [ids]
//   persist-key   remembers which rows are open / collapsed (rows start expanded)
//   expand-all    every row open, whatever was collapsed (a search showing its matches)
//   droppable-root   whether dropping at the top level is allowed (default true)
// Events (bubbling):
//   knx-tree-select   { id, additive, range, ids }   click (Shift / Ctrl / Cmd = additive); `ids` = the selection after it
//   range-select     Shift + click picks the rows from the last click to this one (as in Windows), Ctrl + click toggles one,
//                    Ctrl + Shift + click adds the range; without it Shift is the same as Ctrl (a toggle)
//   knx-tree-open     { id }                  double click on the icon
//   knx-tree-action   { id, action }          a row's action button
//   knx-tree-rename   { id, name }            double click on the label, Enter
//   knx-tree-move     { id, targetId, position: "before" | "after" | "inside" }   drag & drop
// A node can't be dropped into itself or a descendant; "inside" only onto a
// `container`. What a move MEANS (e.g. display order vs stacking order) is
// the listener's business.
//
// Large trees:
//   A tree with more rows showing than `virtual-threshold` (200) makes only the rows that are in sight of the element that scrolls it (the nearest parent that scrolls), and
//   empty space for the others: ten thousand rows cost as much as forty. The rows have one height (24 px). The dotted guides of the levels are drawn on
//   each row then, since the rows are not inside their parent's box.
//   A node with `lazy: true` and no children yet has a caret; opening it calls `.loadChildren(node)` (a promise of its children, kept on the node) or, when there is none or it gives nothing, fires
//   knx-tree-load { id } for the host to fill `children` and give new nodes. A "Loading..." row shows meanwhile.
import { html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { KitElement, icon, remembered } from "./base.js";

/** The height of a row of a virtual tree (the CSS of .knx-tree-virtual .knx-tree-row says the same): the place of row i is i * ROW_H. */
const ROW_H = 24;

export class KnxTree extends KitElement {
    static properties = {
        nodes: { attribute: false },
        selected: { attribute: false },
        persistKey: { type: String, attribute: "persist-key" },
        emptyText: { type: String, attribute: "empty-text" },
        renamable: { type: Boolean },
        expandAll: { type: Boolean, attribute: "expand-all" },
        rangeSelect: { type: Boolean, attribute: "range-select" },
        // a checkbox on each row, to pick many (to delete them, to turn them off): `checked` holds the ids of the rows that are ticked, not of folders
        checkboxes: { type: Boolean },
        checked: { attribute: false },
        virtualThreshold: { type: Number, attribute: "virtual-threshold" },
        loadChildren: { attribute: false },
        _loading: { state: true },
        _scrollTop: { state: true },
        _collapsed: { state: true },
        _renaming: { state: true },
        _drop: { state: true }
    };

    constructor() {
        super();
        this.nodes = [];
        this.selected = [];
        this.renamable = true;
        this._collapsed = {};
        this._renaming = null;
        this._drop = null;
        this._dragId = null;
        this.virtualThreshold = 200;
        this.checkboxes = false;
        this.checked = [];
        this._loading = {};
        this._scrollTop = 0;
        this._index = new Map();
        this._onScroll = () => {
            if (this._frame) return;
            this._frame = requestAnimationFrame(() => { this._frame = 0; this._scrollTop = this._scroller ? this._scroller.scrollTop : 0; });
        };
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        if (this._scroller) this._scroller.removeEventListener("scroll", this._onScroll);
        if (this._resize) this._resize.disconnect();
        this._scroller = null;
    }

    /** Every node by its id, made once for each new `nodes` (the walks of the whole tree on each row made a large tree slow). */
    willUpdate(changed) {
        if (changed.has("nodes")) {
            var index = new Map();
            (function walk(list, parent) { (list || []).forEach(function (n) { index.set(n.id, { node: n, parent: parent }); walk(n.children, n.id); }); })(this.nodes, null);
            this._index = index;
            // rows that say checkable: true are the ones that are ticked (a Type, not its fields); without any, every leaf is
            this._explicitCheck = Array.from(index.values()).some((e) => e.node.checkable === true);
        }
    }

    _node(id) { var e = this._index.get(id); return e ? e.node : null; }

    /** The rows that show now, in order, with their depth (a collapsed row hides its children; an open lazy row that loads has a "Loading..." row). */
    _flat() {
        var out = [], self = this;
        (function walk(list, depth) {
            (list || []).forEach(function (n) {
                out.push({ node: n, depth: depth });
                if (self.isCollapsed(n.id, n)) return;
                if (n.lazy && !n.children) { out.push({ loading: n.id, depth: depth + 1 }); return; }
                walk(n.children, depth + 1);
            });
        })(this.nodes, 0);
        return out;
    }

    /** Whether a node has children to show (or may have, when they are loaded on demand). */
    _hasKids(node) { return !!((node.children && node.children.length) || (node.lazy && !node.children)); }

    /** The children of a lazy node: from loadChildren (kept on the node), or asked of the host. */
    _load(node) {
        if (this._loading[node.id]) return;
        this._loading = Object.assign({}, this._loading, { [node.id]: true });
        var done = () => { var next = Object.assign({}, this._loading); delete next[node.id]; this._loading = next; };
        // loadChildren may give nothing for a node it does not know: then the host is asked, as without it
        var given = typeof this.loadChildren === "function" ? this.loadChildren(node) : undefined;
        if (given !== undefined && given !== null) {
            Promise.resolve(given).then((children) => {
                node.children = children || [];
                this.nodes = this.nodes.slice();
                done();
            }, (error) => { done(); this._fire("knx-tree-load-error", { id: node.id, error: error }); });
        } else {
            this._fire("knx-tree-load", { id: node.id });
            done();
        }
    }

    /** The element that scrolls the rows: the tree itself when it scrolls (as in a tree panel), else its nearest parent that does. The rows in sight are those inside it. */
    _findScroller() {
        for (var el = this; el; el = el.parentElement) {
            var o = getComputedStyle(el).overflowY;
            if ((o === "auto" || o === "scroll") && el.clientHeight) return el;
        }
        return document.scrollingElement;
    }

    _watchScroller() {
        var s = this._findScroller();
        if (s === this._scroller) return;
        if (this._scroller) this._scroller.removeEventListener("scroll", this._onScroll);
        if (this._resize) this._resize.disconnect();
        this._scroller = s;
        if (!s) return;
        s.addEventListener("scroll", this._onScroll, { passive: true });
        this._resize = new ResizeObserver(() => { this._scrollTop = s.scrollTop + 0; this.requestUpdate(); });
        this._resize.observe(s);
        this._scrollTop = s.scrollTop;
    }

    connectedCallback() {
        super.connectedCallback();
        if (this.persistKey) {
            try { this._collapsed = JSON.parse(remembered("knx:tree:" + this.persistKey) || "{}") || {}; } catch (e) { this._collapsed = {}; }
        }
    }

    _saveCollapsed() {
        if (this.persistKey) remembered("knx:tree:" + this.persistKey, JSON.stringify(this._collapsed));
    }

    /** Whether a row is collapsed now: what the user chose, else the node's own `collapsed`. */
    isCollapsed(id, node) {
        if (this.expandAll) return false;
        if (id in this._collapsed) return !!this._collapsed[id];
        if (!node) node = this._node(id);
        // a lazy node starts closed: its children are loaded when it is opened
        return !!(node && (node.collapsed || (node.lazy && !node.children)));
    }

    toggle(id) {
        var next = Object.assign({}, this._collapsed);
        next[id] = !this.isCollapsed(id);
        var node = this._node(id);
        if (!next[id] && node && node.lazy && !node.children) this._load(node);
        this._collapsed = next;
        this._saveCollapsed();
    }

    setAllCollapsed(collapsed) {
        var next = {};
        // (lazy rows are not opened by "expand all": that would load the whole tree)
        (function walk(list) { (list || []).forEach(function (n) { if (n.children && n.children.length) { next[n.id] = !!collapsed; walk(n.children); } }); })(this.nodes);
        this._collapsed = next;
        this._saveCollapsed();
    }

    /** Expands every ancestor of `id` so it is visible. */
    reveal(id) {
        var path = [];
        var found = (function search(list, trail) {
            for (var i = 0; i < (list || []).length; i++) {
                var n = list[i];
                if (n.id === id) { path = trail; return true; }
                if (search(n.children, trail.concat([n.id]))) return true;
            }
            return false;
        })(this.nodes, []);
        if (!found || !path.some((p) => this.isCollapsed(p))) return;
        var next = Object.assign({}, this._collapsed);
        path.forEach(function (p) { next[p] = false; });
        this._collapsed = next;
        this._saveCollapsed();
    }

    _fire(name, detail) {
        this.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true, composed: true }));
    }

    _isInside(id, maybeDescendantId) {
        // up from the maybe-descendant through its parents: as long as the tree is deep, not as large as it is
        for (var e = this._index.get(maybeDescendantId); e && e.parent !== null; e = this._index.get(e.parent)) if (e.parent === id) return true;
        return false;
    }

    /**
     * The keyboard of the tree (one tab stop, as a file tree): Up / Down pick the row above / below, Right opens a closed row (or goes to
     * its first child), Left closes an open row (or goes to its parent), Home / End the first / last row. A pick is a knx-tree-select, as a
     * click is. Keys typed in a field inside a row (a rename) are the field's.
     */
    _onKey(e) {
        if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || "")) return;
        var order = this._visibleIds();
        if (!order.length) return;
        var cur = (this.selected || [])[0];
        var at = order.indexOf(cur);
        var node = cur ? this._node(cur) : null;
        var hasKids = !!(node && ((node.children && node.children.length) || node.lazy));
        var go = null;
        if (e.key === "ArrowDown") go = order[Math.min(order.length - 1, at + 1)];
        else if (e.key === "ArrowUp") go = order[at <= 0 ? 0 : at - 1];
        else if (e.key === "Home") go = order[0];
        else if (e.key === "End") go = order[order.length - 1];
        else if (e.key === "ArrowRight" && node) {
            if (hasKids && this.isCollapsed(cur, node)) { e.preventDefault(); this.toggle(cur); return; }
            if (hasKids) go = node.children && node.children[0] ? node.children[0].id : null;
        } else if (e.key === "ArrowLeft" && node) {
            if (hasKids && !this.isCollapsed(cur, node)) { e.preventDefault(); this.toggle(cur); return; }
            var entry = this._index.get(cur);
            go = entry && entry.parent !== null ? entry.parent : null;
        } else return;
        e.preventDefault();
        if (!go || go === cur) return;
        this._anchor = go;
        this.selected = [go];
        this._fire("knx-tree-select", { id: go, additive: false, ids: [go] });
        this.updateComplete.then(() => { var row = this.querySelector('.knx-tree-row[data-id="' + (window.CSS && CSS.escape ? CSS.escape(go) : go) + '"]'); if (row && row.scrollIntoView) row.scrollIntoView({ block: "nearest" }); });
    }

    /** The ids of the rows that show now (a collapsed row hides its children), in order. */
    _visibleIds() {
        return this._flat().filter(function (r) { return r.node; }).map(function (r) { return r.node.id; });
    }

    /** `ids` in the order the tree shows them (a click order would reverse a drag that was picked bottom-up). */
    _inOrder(ids) {
        var flat = [];
        (function walk(list) { (list || []).forEach(function (n) { flat.push(n.id); walk(n.children); }); })(this.nodes);
        return flat.filter(function (id) { return ids.indexOf(id) !== -1; });
    }

    _draggable(id) {
        var node = this._node(id);
        return !!node && node.draggable !== false;
    }

    _dropPosition(e, node) {
        var r = e.currentTarget.getBoundingClientRect();
        var y = (e.clientY - r.top) / Math.max(1, r.height);
        if (node.container) return y < 0.25 ? "before" : y > 0.75 ? "after" : "inside";
        return y < 0.5 ? "before" : "after";
    }

    _row(node, depth) {
        var hasKids = this._hasKids(node);
        var collapsed = this.isCollapsed(node.id, node);
        return html`${this._self(node, depth, false)}
            ${hasKids && !collapsed ? html`<div class="knx-tree-children" role="group">${node.lazy && !node.children ? this._loadingRow(node.id, depth + 1, false) : node.children.map((c) => this._row(c, depth + 1))}</div>` : nothing}`;
    }

    /** The dotted guides of the levels, drawn on a row (in a virtual tree the rows are not inside the boxes of their parents, which draw them otherwise). */
    _guides(depth) {
        var out = [];
        for (var k = 0; k < depth; k++) out.push(html`<span class="knx-tree-guide" style="left:${4 + k * 24 + 9}px"></span>`);
        return out;
    }

    _loadingRow(id, depth, guides) {
        return html`<div class="knx-tree-row knx-tree-loading" data-loading="${id}">${guides ? this._guides(depth) : nothing}<span class="knx-tree-indent" style="width:${guides ? depth * 24 : 14}px"></span><span class="knx-tree-caret"></span><i class="fa fa-spinner fa-spin"></i><span class="knx-tree-label">Loading…</span></div>`;
    }

    /** The rows a row stands for when it is ticked: itself, or for a folder every row inside it that may be ticked (the folders themselves are never in `checked`). */
    _leavesOf(node) {
        var out = [];
        var explicit = this._explicitCheck;
        (function walk(n) {
            if (explicit && n.checkable === true) { out.push(n.id); return; }
            if (n.children && n.children.length) { n.children.forEach(walk); return; }
            if (!explicit && !n.container && n.checkable !== false) out.push(n.id);
        })(node);
        return out;
    }

    /** The checkbox of a row: ticked, not ticked, or partly (a folder of which some rows are ticked). A click ticks or unticks it, and every row inside a folder. */
    _box(node) {
        var leaves = node.checkable === false ? [] : this._leavesOf(node);
        // a row that stands for nothing to tick (a field inside a Type, a folder of nothing tickable) keeps the room of the box, so the rows stay in line
        if (!leaves.length) return html`<span class="knx-tree-check-space"></span>`;
        var ticked = leaves.filter((id) => (this.checked || []).indexOf(id) !== -1).length;
        var all = leaves.length > 0 && ticked === leaves.length;
        var some = ticked > 0 && !all;
        return html`<input type="checkbox" class="knx-tree-check" .checked=${all} .indeterminate=${some} ?disabled=${!leaves.length}
            title=${node.container ? "Tick every row in it" : "Tick this row"} @click=${(e) => e.stopPropagation()}
            @change=${(e) => {
                var next = new Set(this.checked || []);
                leaves.forEach((id) => { if (e.target.checked) next.add(id); else next.delete(id); });
                this.checked = this._inOrder(Array.from(next));
                this._fire("knx-tree-check", { ids: this.checked.slice() });
            }}>`;
    }

    /** Unticks every row. */
    clearChecked() { this.checked = []; this._fire("knx-tree-check", { ids: [] }); }

    /** One row, without its children. `guides`: a row of a virtual tree, which draws its own indent and guides. */
    _self(node, depth, guides) {
        var hasKids = this._hasKids(node);
        var collapsed = this.isCollapsed(node.id, node);
        var selected = (this.selected || []).indexOf(node.id) !== -1;
        var drop = this._drop && this._drop.targetId === node.id ? this._drop.position : "";
        var renaming = this._renaming === node.id;
        return html`
            <div class="knx-tree-row ${selected ? "knx-on" : ""} ${node.muted ? "knx-muted" : ""} ${drop ? "knx-drop-" + drop : ""} ${node.cls || ""}"
                data-id="${node.id}" draggable="${renaming || node.draggable === false ? "false" : "true"}" role="treeitem" aria-selected="${selected}" aria-expanded="${hasKids ? String(!collapsed) : nothing}"
                @click="${(e) => {
                    var additive = e.shiftKey || e.ctrlKey || e.metaKey;
                    if (this.rangeSelect && e.shiftKey) {
                        // Shift: from the anchor (the last plain / Ctrl click) to this row, over the rows that show; with Ctrl: added to the selection
                        var order = this._visibleIds();
                        var from = order.indexOf(this._anchor), to = order.indexOf(node.id);
                        if (from === -1) from = to;
                        var span = order.slice(Math.min(from, to), Math.max(from, to) + 1);
                        var keep = e.ctrlKey || e.metaKey ? (this.selected || []).filter(function (id) { return span.indexOf(id) === -1; }) : [];
                        this.selected = this._inOrder(keep.concat(span));
                        this._fire("knx-tree-select", { id: node.id, additive: true, range: true, ids: this.selected.slice() });
                        return;
                    }
                    this._anchor = node.id;
                    if (additive) {
                        var cur = (this.selected || []).slice();
                        var idx = cur.indexOf(node.id);
                        if (idx !== -1) cur.splice(idx, 1);
                        else cur.push(node.id);
                        this.selected = cur;
                    } else {
                        this.selected = [node.id];
                    }
                    this._fire("knx-tree-select", { id: node.id, additive: additive, ids: (this.selected || []).slice() });
                }}"
                @dblclick="${(e) => {
                    if (this.renamable === false || this.hasAttribute("no-rename") || node.renamable === false) {
                        e.stopPropagation();
                        this._fire("knx-tree-open", { id: node.id });
                    }
                }}"
                @dragstart="${(e) => {
                    if (node.draggable === false) { e.preventDefault(); return; }
                    this._dragId = node.id;
                    // dragging a row that is part of a multi-selection (shift / ctrl click) takes all the selected draggable rows with it
                    var sel = this._inOrder((this.selected || []).filter((id) => this._draggable(id)));
                    this._dragIds = sel.length > 1 && sel.indexOf(node.id) !== -1 ? sel : [node.id];
                    e.dataTransfer.effectAllowed = "copyMove"; try { e.dataTransfer.setData("text/plain", node.id); e.dataTransfer.setData("application/x-knx-tree-ids", JSON.stringify(this._dragIds)); } catch (err) { /* ok */ }
                }}"
                @dragend="${() => { this._dragId = null; this._dragIds = null; this._drop = null; }}"
                @dragover="${(e) => {
                    if (!this._dragId || (this._dragIds || [this._dragId]).some((d) => d === node.id || this._isInside(d, node.id))) return;
                    e.preventDefault();
                    var pos = this._dropPosition(e, node);
                    if (!this._drop || this._drop.targetId !== node.id || this._drop.position !== pos) this._drop = { targetId: node.id, position: pos };
                }}"
                @dragleave="${(e) => { if (this._drop && this._drop.targetId === node.id && !e.currentTarget.contains(e.relatedTarget)) this._drop = null; }}"
                @drop="${(e) => {
                    e.preventDefault();
                    var d = this._drop, id = this._dragId, ids = this._dragIds || [id];
                    this._drop = null; this._dragId = null; this._dragIds = null;
                    // `ids`: every row dragged (in the tree's order); `id` is the one held
                    if (d && id && d.targetId === node.id) this._fire("knx-tree-move", { id: id, ids: ids, targetId: node.id, position: d.position });
                }}">
                ${guides ? this._guides(depth) : nothing}
                <span class="knx-tree-indent" style="width:${guides ? depth * 24 : depth * 14}px"></span>
                ${this.checkboxes ? this._box(node) : nothing}
                <span class="knx-tree-caret" @click="${(e) => { if (!hasKids) return; e.stopPropagation(); this.toggle(node.id); }}">${hasKids ? html`<i class="fa ${collapsed ? "fa-caret-right" : "fa-caret-down"}"></i>` : nothing}</span>
                <span class="knx-tree-icon" style="${node.iconColor ? "color:" + node.iconColor : ""}"
                    @dblclick="${(e) => { e.stopPropagation(); this._fire("knx-tree-open", { id: node.id }); }}">${icon(node.icon || "fa fa-square-o")}</span>
                ${renaming
                    ? html`<input class="knx-control knx-tree-rename" .value="${node.label || ""}" @click="${(e) => e.stopPropagation()}"
                        @keydown="${(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") { this._renaming = null; this._fire("knx-tree-rename", { id: node.id, name: e.target.value.trim() }); }
                            if (e.key === "Escape") this._renaming = null;
                        }}" @blur="${(e) => { if (this._renaming === node.id) { this._renaming = null; this._fire("knx-tree-rename", { id: node.id, name: e.target.value.trim() }); } }}">`
                    : html`<span class="knx-tree-label" title="${node.title || (typeof node.label === "string" ? node.label : "")}" @dblclick="${(e) => {
                        e.stopPropagation();
                        if (this.renamable !== false && !this.hasAttribute("no-rename") && node.renamable !== false) {
                            this._renaming = node.id;
                        } else {
                            this._fire("knx-tree-open", { id: node.id });
                        }
                    }}">${node.label}</span>`}
                ${node.value !== undefined && node.value !== null && node.value !== "" ? html`<span class="knx-tree-value">${node.value}</span>` : nothing}
                ${node.badge !== undefined && node.badge !== "" ? html`<span class="knx-badge">${node.badge}</span>` : nothing}
                ${node.actions && node.actions.length ? html`
                    <span class="knx-tree-actions">${(node.actions || []).map((a) => html`<button type="button" class="knx-icon-btn ${a.on ? "knx-on" : ""}" title="${a.title || a.id}"
                        @click="${(e) => { e.stopPropagation(); this._fire("knx-tree-action", { id: node.id, action: a.id }); }}"><i class="${a.icon}"></i></button>`)}</span>
                ` : nothing}
            </div>`;
    }

    /** Opens the in-place name field of a row, as a double click on its label does (a Rename button calls this). */
    startRename(id) { this._renaming = id; }

    updated(changed) {
        if (changed.has("_renaming") && this._renaming) {
            var input = this.querySelector(".knx-tree-rename");
            if (input) { input.focus(); input.select(); }
        }
    }

    /** Scrolls the element that scrolls the tree so that the row of `id` is in sight (its parents are opened first). */
    scrollToRow(id) {
        this.reveal(id);
        this.updateComplete.then(() => {
            var at = this._visibleIds().indexOf(id);
            if (at === -1 || !this._scroller) return;
            var h = ROW_H;
            var top = this._offsetInScroller() + at * h;
            if (top < this._scroller.scrollTop || top + h > this._scroller.scrollTop + this._scroller.clientHeight) this._scroller.scrollTop = top - this._scroller.clientHeight / 2;
        });
    }

    /** Where the tree starts inside the element that scrolls it. */
    _offsetInScroller() {
        if (!this._scroller || this._scroller === this) return 0;
        var a = this.getBoundingClientRect(), b = this._scroller.getBoundingClientRect();
        return a.top - b.top + this._scroller.scrollTop;
    }

    /** The ids of the rows that show now (not collapsed away), in order: in a virtual tree also those that are not in sight, so not in the page. */
    get rowIds() { return this._visibleIds(); }

    /** How many rows are in the page now (the tests check it stays small). */
    get renderedCount() { return this.querySelectorAll(".knx-tree-row").length; }

    render() {
        var nodes = this.nodes || [];
        if (!nodes.length) return html`<div class="knx-tree" role="tree" tabindex="0"><div class="knx-tree-empty">${this.emptyText || "Empty"}</div></div>`;
        var flat = this._flat();
        this._virtual = flat.length > this.virtualThreshold;
        if (!this._virtual) return html`<div class="knx-tree" role="tree" tabindex="0" @keydown="${(e) => this._onKey(e)}">${nodes.map((n) => this._row(n, 0))}</div>`;
        // a virtual tree: the rows in sight of the element that scrolls it, and empty space for the others
        if (!this._scroller || !this._scroller.isConnected) this._watchScroller();
        var h = ROW_H;
        var view = this._scroller ? this._scroller.clientHeight : 800;
        var start = this._scroller ? Math.max(0, this._scrollTop - this._offsetInScroller()) : 0;
        var from = Math.max(0, Math.floor(start / h) - 10);
        var to = Math.min(flat.length, Math.ceil((start + view) / h) + 10);
        // keyed by the id of the row: when the window moves, a row keeps its own element (an open rename field is not handed to another row)
        var rows = repeat(flat.slice(from, to), (r) => (r.node ? r.node.id : "loading:" + r.loading), (r) => (r.node ? this._self(r.node, r.depth, true) : this._loadingRow(r.loading, r.depth, true)));
        return html`<div class="knx-tree knx-tree-virtual" role="tree" tabindex="0" @keydown="${(e) => this._onKey(e)}">
            <div class="knx-tree-space" style="height:${from * h}px"></div>${rows}<div class="knx-tree-space" style="height:${(flat.length - to) * h}px"></div>
        </div>`;
    }
}
