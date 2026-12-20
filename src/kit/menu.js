// --- knx-menu: nested dropdown menu button (4 variants: cascading, tree, rich, columns) ---
//   .items            [{ id, label, description, icon, shortcut, badge, checked, danger, disabled,
//                        type: "item" | "separator" | "group", children: [...], footer, data }]
//   variant           "cascading" (default, Carbon flyout) | "tree" (inline accordion tree) |
//                     "rich" (icon tiles + descriptions + badges flyout) | "columns" (Miller columns)
//   label / icon      trigger button text & Font Awesome icon
//   button-variant    "default" | "primary" | "ghost" | "icon"
//   caret             show chevron-down on trigger button (default true, hidden on icon-only)
//   placement         "bottom-start" (default) | "bottom-end" | "top-start" | "top-end"
//   open              whether the menu popover is open (reflected)
//   value             currently selected item id (highlights matching leaf)
//   searchable        show search filter input (defaults true for "tree", false otherwise)
//   search-placeholder placeholder text for the search input
//   close-on-select   close menu when a leaf item is selected (default true)
//   .footerItems      optional pinned footer items (used in "tree" variant; items with footer:true also go here)
//   disabled          disable the trigger button
// Events (bubbling, composed):
//   knx-select        { id, item, path, value }   fired when a leaf item is activated
//   knx-change        { value, item, path }       KitElement standard change event
//   knx-open-change   { open }                    fired when menu opens or closes

import { html, nothing } from "lit";
import { KitElement, icon } from "./base.js";

function isSep(it) { return !!(it && (it.type === "separator" || it.separator)); }
function isGrp(it) { return !!(it && it.type === "group"); }
function isBranch(it) { return !!(it && Array.isArray(it.children) && it.children.length > 0); }
function isSelectable(it) { return !!(it && !isSep(it) && !isGrp(it) && !it.disabled); }

function countLeaves(list) {
    var n = 0;
    (list || []).forEach(function (it) {
        if (!it || isSep(it) || isGrp(it)) return;
        n++;
    });
    return n;
}

function findPathById(items, id, acc) {
    acc = acc || [];
    for (var i = 0; i < (items || []).length; i++) {
        var it = items[i];
        if (!it || isSep(it) || isGrp(it)) continue;
        var next = acc.concat([it]);
        if (it.id === id) return next;
        if (isBranch(it)) {
            var found = findPathById(it.children, id, next);
            if (found) return found;
        }
    }
    return null;
}

function filterTree(items, query) {
    var q = (query || "").trim().toLowerCase();
    if (!q) return items || [];
    var out = [];
    (items || []).forEach(function (it) {
        if (!it || isSep(it) || isGrp(it)) return;
        var label = String(it.label || "").toLowerCase();
        var desc = String(it.description || "").toLowerCase();
        var selfMatch = label.indexOf(q) >= 0 || desc.indexOf(q) >= 0;
        if (isBranch(it)) {
            var kids = filterTree(it.children, q);
            if (selfMatch || kids.length) {
                out.push(Object.assign({}, it, { children: selfMatch && !kids.length ? it.children : kids }));
            }
        } else if (selfMatch) {
            out.push(it);
        }
    });
    return out;
}

export class KnxMenu extends KitElement {
    static properties = {
        items: { attribute: false },
        footerItems: { attribute: false },
        variant: { type: String, reflect: true },
        buttonVariant: { type: String, attribute: "button-variant" },
        placement: { type: String },
        open: { type: Boolean, reflect: true },
        caret: { type: Boolean },
        searchable: { attribute: "searchable", converter: { fromAttribute: function (v) { return v !== null && v !== "false"; } } },
        searchPlaceholder: { type: String, attribute: "search-placeholder" },
        closeOnSelect: { type: Boolean, attribute: "close-on-select" },
        rootTitle: { type: String, attribute: "root-title" },
        _activePath: { state: true },
        _focusCol: { state: true },
        _focusId: { state: true },
        _expanded: { state: true },
        _query: { state: true },
        _flipX: { state: true },
        _flipY: { state: true }
    };

    constructor() {
        super();
        this.items = [];
        this.footerItems = null;
        this.variant = "cascading";
        this.label = "Menu";
        this.icon = "";
        this.buttonVariant = "default";
        this.placement = "bottom-start";
        this.open = false;
        this.caret = true;
        this.searchable = undefined;
        this.searchPlaceholder = "Filter menu items...";
        this.closeOnSelect = true;
        this.rootTitle = "";
        this._activePath = [];
        this._focusCol = 0;
        this._focusId = null;
        this._expanded = new Set();
        this._query = "";
        this._flipX = false;
        this._flipY = false;
        this._hoverTimer = null;
        this._onDocPointerDown = this._onDocPointerDown.bind(this);
        this._onDocKeyDown = this._onDocKeyDown.bind(this);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._detachDocListeners();
        this._clearHoverTimer();
    }

    updated(changed) {
        if (changed.has("open")) {
            if (this.open) {
                this._attachDocListeners();
                this._checkViewportBounds();
                if (this._isSearchable()) {
                    var self = this;
                    requestAnimationFrame(function () {
                        var inp = self.querySelector(".knx-menu-search input");
                        if (inp) inp.focus();
                    });
                }
            } else {
                this._detachDocListeners();
                this._clearHoverTimer();
            }
        }
    }

    _clearHoverTimer() {
        if (this._hoverTimer) { clearTimeout(this._hoverTimer); this._hoverTimer = null; }
    }

    _attachDocListeners() {
        document.addEventListener("pointerdown", this._onDocPointerDown, true);
        document.addEventListener("keydown", this._onDocKeyDown, true);
    }

    _detachDocListeners() {
        document.removeEventListener("pointerdown", this._onDocPointerDown, true);
        document.removeEventListener("keydown", this._onDocKeyDown, true);
    }

    _onDocPointerDown(e) {
        if (!this.open) return;
        var path = e.composedPath ? e.composedPath() : [];
        if (path.indexOf(this) >= 0 || this.contains(e.target)) return;
        this.close(false);
    }

    _onDocKeyDown(e) {
        if (!this.open) return;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            this.close(true);
            return;
        }
        // Let typing inside search input work naturally except Up/Down/Enter/Escape
        var inSearch = e.target && e.target.tagName === "INPUT" && this.contains(e.target);
        if (inSearch && e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;

        var v = this._variant();
        if (v === "tree") this._onTreeKey(e);
        else this._onColumnKey(e);
    }

    _variant() {
        var v = (this.variant || "cascading").toLowerCase();
        if (v === "tree" || v === "rich" || v === "columns" || v === "cascading") return v;
        return "cascading";
    }

    _isSearchable() {
        if (typeof this.searchable === "boolean") return this.searchable;
        return this._variant() === "tree";
    }

    _checkViewportBounds() {
        var self = this;
        requestAnimationFrame(function () {
            if (!self.open) return;
            var pop = self.querySelector(".knx-menu-popover");
            var trig = self.querySelector(".knx-menu-trigger");
            if (!pop || !trig) return;
            var tr = trig.getBoundingClientRect();
            var pr = pop.getBoundingClientRect();
            var vw = window.innerWidth || document.documentElement.clientWidth;
            var vh = window.innerHeight || document.documentElement.clientHeight;
            var wantFlipY = (self.placement || "").indexOf("top") !== 0 && (tr.bottom + pr.height + 8 > vh) && (tr.top - pr.height - 8 > 0);
            var wantFlipX = (tr.left + pr.width + 8 > vw) && (tr.right - pr.width > 0);
            if (wantFlipY !== self._flipY) self._flipY = wantFlipY;
            if (wantFlipX !== self._flipX) self._flipX = wantFlipX;
        });
    }

    /** Public API: open the menu. */
    show() {
        if (this.disabled || this.open) return;
        this.open = true;
        this._activePath = [];
        this._focusCol = 0;
        this._focusId = null;
        this._query = "";
        this._flipX = false;
        this._flipY = false;
        this._emitOpen(true);
    }

    /** Public API: close the menu. */
    close(restoreFocus) {
        if (!this.open) return;
        this.open = false;
        this._activePath = [];
        this._focusCol = 0;
        this._focusId = null;
        this._query = "";
        this._emitOpen(false);
        if (restoreFocus) {
            var trig = this.querySelector(".knx-menu-trigger");
            if (trig) trig.focus();
        }
    }

    /** Public API: toggle open/close. */
    toggle() {
        if (this.open) this.close(false);
        else this.show();
    }

    _emitOpen(open) {
        this.dispatchEvent(new CustomEvent("knx-open-change", { detail: { open: open }, bubbles: true, composed: true }));
    }

    _selectItem(item, path) {
        if (!isSelectable(item)) return;
        var fullPath = path || findPathById(this._allItems(), item.id) || [item];
        this.value = item.id;
        this.dispatchEvent(new CustomEvent("knx-select", {
            detail: { id: item.id, item: item, path: fullPath, value: item.id },
            bubbles: true, composed: true
        }));
        this.dispatchEvent(new CustomEvent("knx-change", {
            detail: { value: item.id, item: item, path: fullPath },
            bubbles: true, composed: true
        }));
        if (this.closeOnSelect) this.close(true);
    }

    _allItems() {
        var main = (this.items || []);
        var foot = this._footerList();
        return foot.length ? main.concat(foot) : main;
    }

    _mainItems() {
        if (this._variant() === "tree") return (this.items || []).filter(function (it) { return !(it && it.footer); });
        return (this.items || []).concat(this.footerItems || []);
    }

    _footerList() {
        var fromItems = (this.items || []).filter(function (it) { return !!(it && it.footer); });
        return fromItems.concat(this.footerItems || []);
    }

    // ---- Active levels for cascading / rich / columns ----
    _levels() {
        var levels = [{ title: this.rootTitle || this.label || "Menu", parent: null, items: this._mainItems() }];
        var cur = this._mainItems();
        for (var i = 0; i < this._activePath.length; i++) {
            var id = this._activePath[i];
            var found = null;
            for (var j = 0; j < cur.length; j++) {
                if (cur[j] && cur[j].id === id) { found = cur[j]; break; }
            }
            if (!found || !isBranch(found)) break;
            levels.push({ title: found.label || found.id, parent: found, items: found.children });
            cur = found.children;
        }
        return levels;
    }

    _openBranch(depth, item) {
        var next = this._activePath.slice(0, depth);
        if (item && isBranch(item) && !item.disabled) next.push(item.id);
        this._activePath = next;
    }

    _scheduleHover(depth, item) {
        this._clearHoverTimer();
        var self = this;
        this._hoverTimer = setTimeout(function () {
            self._hoverTimer = null;
            self._focusCol = depth;
            self._focusId = item ? item.id : null;
            if (item && isBranch(item) && !item.disabled) {
                self._openBranch(depth, item);
            } else {
                // Moving over a leaf closes deeper submenus at this depth
                if (self._activePath.length > depth) self._activePath = self._activePath.slice(0, depth);
            }
        }, 70);
    }

    // ---- Keyboard navigation: cascading / rich / columns ----
    _onColumnKey(e) {
        var levels = this._levels();
        var col = Math.max(0, Math.min(this._focusCol, levels.length - 1));
        var selectable = levels[col].items.filter(isSelectable);
        if (!selectable.length) return;
        var idx = selectable.findIndex(function (it) { return it.id === this._focusId; }, this);

        if (e.key === "ArrowDown") {
            e.preventDefault();
            var next = selectable[(idx + 1) % selectable.length];
            this._focusCol = col;
            this._focusId = next.id;
            if (this._variant() === "columns" && isBranch(next)) this._openBranch(col, next);
            else if (this._variant() === "columns") this._activePath = this._activePath.slice(0, col);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            var prev = selectable[(idx <= 0 ? selectable.length - 1 : idx - 1)];
            this._focusCol = col;
            this._focusId = prev.id;
            if (this._variant() === "columns" && isBranch(prev)) this._openBranch(col, prev);
            else if (this._variant() === "columns") this._activePath = this._activePath.slice(0, col);
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            var curItem = idx >= 0 ? selectable[idx] : selectable[0];
            if (curItem && isBranch(curItem)) {
                this._openBranch(col, curItem);
                var kids = curItem.children.filter(isSelectable);
                this._focusCol = col + 1;
                this._focusId = kids.length ? kids[0].id : null;
            }
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            if (col > 0) {
                var parentId = this._activePath[col - 1];
                this._activePath = this._activePath.slice(0, col - 1);
                this._focusCol = col - 1;
                this._focusId = parentId || null;
            }
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            var item = idx >= 0 ? selectable[idx] : selectable[0];
            if (!item) return;
            if (isBranch(item)) {
                this._openBranch(col, item);
                var firstChild = item.children.filter(isSelectable)[0];
                this._focusCol = col + 1;
                this._focusId = firstChild ? firstChild.id : null;
            } else {
                var path = levels.slice(1, col + 1).map(function (l) { return l.parent; }).concat([item]);
                this._selectItem(item, path);
            }
        }
    }

    // ---- Keyboard navigation: tree ----
    _visibleTreeRows() {
        var rows = [];
        var q = (this._query || "").trim();
        var expanded = this._expanded;
        var walk = function (list, ancestors) {
            (list || []).forEach(function (it) {
                if (!it || isSep(it) || isGrp(it)) return;
                var path = ancestors.concat([it]);
                if (!it.disabled) rows.push({ item: it, path: path });
                if (isBranch(it) && (q || expanded.has(it.id))) walk(it.children, path);
            });
        };
        walk(filterTree(this._mainItems(), this._query), []);
        this._footerList().forEach(function (it) {
            if (it && !it.disabled) rows.push({ item: it, path: [it] });
        });
        return rows;
    }

    _toggleTreeBranch(id) {
        var next = new Set(this._expanded);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        this._expanded = next;
    }

    _onTreeKey(e) {
        var rows = this._visibleTreeRows();
        if (!rows.length) return;
        var idx = rows.findIndex(function (r) { return r.item.id === this._focusId; }, this);
        if (e.key === "ArrowDown") {
            e.preventDefault();
            this._focusId = rows[(idx + 1) % rows.length].item.id;
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            this._focusId = rows[(idx <= 0 ? rows.length - 1 : idx - 1)].item.id;
        } else if (e.key === "ArrowRight") {
            if (idx >= 0 && isBranch(rows[idx].item)) {
                e.preventDefault();
                if (!this._expanded.has(rows[idx].item.id)) this._toggleTreeBranch(rows[idx].item.id);
            }
        } else if (e.key === "ArrowLeft") {
            if (idx >= 0 && isBranch(rows[idx].item) && this._expanded.has(rows[idx].item.id)) {
                e.preventDefault();
                this._toggleTreeBranch(rows[idx].item.id);
            } else if (idx >= 0 && rows[idx].path.length > 1) {
                e.preventDefault();
                this._focusId = rows[idx].path[rows[idx].path.length - 2].id;
            }
        } else if (e.key === "Enter" || e.key === " ") {
            if (idx < 0) return;
            e.preventDefault();
            var row = rows[idx];
            if (isBranch(row.item)) this._toggleTreeBranch(row.item.id);
            else this._selectItem(row.item, row.path);
        }
    }

    // ---- Rendering helpers ----
    _triggerClass() {
        var cls = "knx-btn knx-menu-trigger";
        if (this.open) cls += " knx-on";
        if (this.buttonVariant === "primary") cls += " knx-primary";
        else if (this.buttonVariant === "ghost") cls += " knx-menu-ghost";
        else if (this.buttonVariant === "icon" || (!this.label && this.icon)) cls += " knx-menu-icon-only";
        return cls;
    }

    _popoverClass() {
        var v = this._variant();
        var cls = "knx-menu-popover knx-menu-v-" + v;
        var p = this.placement || "bottom-start";
        if (this._flipY || p.indexOf("top") === 0) cls += " knx-menu-top";
        if (this._flipX || p.indexOf("end") >= 0) cls += " knx-menu-end";
        return cls;
    }

    _renderTrigger() {
        var isIconOnly = this.buttonVariant === "icon" || (!this.label && this.icon);
        return html`
            <button type="button"
                class="${this._triggerClass()}"
                ?disabled="${this.disabled}"
                aria-haspopup="menu"
                aria-expanded="${this.open ? "true" : "false"}"
                title="${this.label || ""}"
                @click="${function (e) { e.stopPropagation(); this.toggle(); }}"
                @keydown="${function (e) {
                    if (!this.open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        this.show();
                    }
                }}">
                ${this.icon ? icon(this.icon) : nothing}
                ${!isIconOnly && this.label ? html`<span class="knx-menu-trigger-lbl">${this.label}</span>` : nothing}
                ${!isIconOnly && this.caret ? html`<i class="fa fa-chevron-down knx-menu-caret" aria-hidden="true"></i>` : nothing}
            </button>
        `;
    }

    // ---- Variant 1: Classic Carbon Cascading Flyout ----
    _renderCascadingPanel(items, depth, ancestors) {
        var self = this;
        var activeId = this._activePath[depth];
        return html`
            <div class="knx-menu-panel knx-menu-cascade-panel ${depth > 0 ? "knx-menu-subpanel" : ""}" role="menu" data-depth="${depth}">
                ${(items || []).map(function (it) {
                    if (isSep(it)) return html`<div class="knx-menu-sep" role="separator"></div>`;
                    if (isGrp(it)) return html`<div class="knx-menu-grp">${it.label}</div>`;
                    var branch = isBranch(it);
                    var isActive = branch && activeId === it.id;
                    var isFocused = self._focusCol === depth && self._focusId === it.id;
                    var isChecked = !!(it.checked || (self.value !== undefined && self.value === it.id));
                    var cls = "knx-menu-row";
                    if (isActive) cls += " knx-on";
                    else if (isFocused) cls += " knx-hover";
                    if (it.danger) cls += " knx-danger";
                    if (it.disabled) cls += " knx-disabled";
                    var path = ancestors.concat([it]);
                    return html`
                        <div class="knx-menu-item-wrap">
                            <button type="button" class="${cls}" role="menuitem"
                                data-id="${it.id || ""}"
                                ?disabled="${!!it.disabled}"
                                aria-haspopup="${branch ? "menu" : "false"}"
                                aria-expanded="${branch ? (isActive ? "true" : "false") : nothing}"
                                @mouseenter="${function () { if (!it.disabled) self._scheduleHover(depth, it); }}"
                                @click="${function (e) {
                                    e.stopPropagation();
                                    if (it.disabled) return;
                                    self._clearHoverTimer();
                                    if (branch) {
                                        self._openBranch(depth, it);
                                        self._focusCol = depth;
                                        self._focusId = it.id;
                                    } else {
                                        self._selectItem(it, path);
                                    }
                                }}">
                                <span class="knx-menu-ico">
                                    ${isChecked ? html`<i class="fa fa-check knx-menu-check-ico" aria-hidden="true"></i>` : (it.icon ? icon(it.icon) : nothing)}
                                </span>
                                <span class="knx-menu-lbl">${it.label}</span>
                                ${it.badge !== undefined && it.badge !== "" ? html`<span class="knx-menu-pill">${it.badge}</span>` : nothing}
                                ${it.shortcut ? html`<span class="knx-menu-kbd">${it.shortcut}</span>` : nothing}
                                ${branch ? html`<i class="fa fa-angle-right knx-menu-sub-ico" aria-hidden="true"></i>` : nothing}
                            </button>
                            ${isActive ? self._renderCascadingPanel(it.children, depth + 1, path) : nothing}
                        </div>
                    `;
                })}
            </div>
        `;
    }

    // ---- Variant 4: Rich Cascading Menu (Icon Tiles + Descriptions + Badges) ----
    _renderRichPanel(items, depth, ancestors) {
        var self = this;
        var activeId = this._activePath[depth];
        return html`
            <div class="knx-menu-panel knx-menu-rich-panel ${depth > 0 ? "knx-menu-subpanel" : ""}" role="menu" data-depth="${depth}">
                ${(items || []).map(function (it) {
                    if (isSep(it)) return html`<div class="knx-menu-sep" role="separator"></div>`;
                    if (isGrp(it)) return html`<div class="knx-menu-grp">${it.label}</div>`;
                    var branch = isBranch(it);
                    var isActive = branch && activeId === it.id;
                    var isFocused = self._focusCol === depth && self._focusId === it.id;
                    var isChecked = !!(it.checked || (self.value !== undefined && self.value === it.id));
                    var hasTile = !!(it.icon || it.description);
                    var cls = "knx-menu-rich-row";
                    if (isActive) cls += " knx-on";
                    else if (isFocused) cls += " knx-hover";
                    if (it.danger) cls += " knx-danger";
                    if (it.disabled) cls += " knx-disabled";
                    var path = ancestors.concat([it]);
                    return html`
                        <div class="knx-menu-item-wrap">
                            <button type="button" class="${cls}" role="menuitem"
                                data-id="${it.id || ""}"
                                ?disabled="${!!it.disabled}"
                                aria-haspopup="${branch ? "menu" : "false"}"
                                aria-expanded="${branch ? (isActive ? "true" : "false") : nothing}"
                                @mouseenter="${function () { if (!it.disabled) self._scheduleHover(depth, it); }}"
                                @click="${function (e) {
                                    e.stopPropagation();
                                    if (it.disabled) return;
                                    self._clearHoverTimer();
                                    if (branch) {
                                        self._openBranch(depth, it);
                                        self._focusCol = depth;
                                        self._focusId = it.id;
                                    } else {
                                        self._selectItem(it, path);
                                    }
                                }}">
                                ${hasTile ? html`
                                    <span class="knx-menu-rich-ico">
                                        ${isChecked ? html`<i class="fa fa-check" aria-hidden="true"></i>` : (it.icon ? icon(it.icon) : nothing)}
                                    </span>
                                ` : html`
                                    <span class="knx-menu-ico">
                                        ${isChecked ? html`<i class="fa fa-check knx-menu-check-ico" aria-hidden="true"></i>` : nothing}
                                    </span>
                                `}
                                <span class="knx-menu-rich-txt">
                                    <span class="knx-menu-rich-ttl">
                                        <span>${it.label}</span>
                                        ${it.badge !== undefined && it.badge !== "" ? html`<span class="knx-menu-pill">${it.badge}</span>` : nothing}
                                    </span>
                                    ${it.description ? html`<span class="knx-menu-rich-desc">${it.description}</span>` : nothing}
                                </span>
                                ${it.shortcut ? html`<span class="knx-menu-kbd-pill">${it.shortcut}</span>` : nothing}
                                ${branch ? html`<i class="fa fa-angle-right knx-menu-sub-ico" aria-hidden="true"></i>` : nothing}
                            </button>
                            ${isActive ? self._renderRichPanel(it.children, depth + 1, path) : nothing}
                        </div>
                    `;
                })}
            </div>
        `;
    }

    // ---- Variant 3: Inline Accordion Tree Menu ----
    _renderTreeNodes(items, ancestors) {
        var self = this;
        var q = (this._query || "").trim();
        return (items || []).map(function (it) {
            if (isSep(it)) return html`<div class="knx-menu-sep" role="separator"></div>`;
            if (isGrp(it)) return html`<div class="knx-menu-grp">${it.label}</div>`;
            var branch = isBranch(it);
            var isOpen = branch && (!!q || self._expanded.has(it.id));
            var isChecked = !branch && !!(it.checked || (self.value !== undefined && self.value === it.id));
            var isFocused = self._focusId === it.id;
            var cls = "knx-menu-tree-row";
            if (isOpen) cls += " knx-branch-open";
            if (isChecked) cls += " knx-on";
            else if (isFocused) cls += " knx-hover";
            if (it.danger) cls += " knx-danger";
            if (it.disabled) cls += " knx-disabled";
            var path = ancestors.concat([it]);
            var cnt = branch ? (it.badge !== undefined ? it.badge : countLeaves(it.children)) : it.badge;
            return html`
                <div class="knx-menu-tree-node">
                    <button type="button" class="${cls}" role="menuitem"
                        data-id="${it.id || ""}"
                        ?disabled="${!!it.disabled}"
                        aria-expanded="${branch ? (isOpen ? "true" : "false") : nothing}"
                        @mouseenter="${function () { if (!it.disabled) self._focusId = it.id; }}"
                        @click="${function (e) {
                            e.stopPropagation();
                            if (it.disabled) return;
                            if (branch) self._toggleTreeBranch(it.id);
                            else self._selectItem(it, path);
                        }}">
                        <span class="knx-menu-tree-car">
                            ${branch ? html`<i class="fa ${isOpen ? "fa-caret-down" : "fa-caret-right"}" aria-hidden="true"></i>` : nothing}
                        </span>
                        <span class="knx-menu-ico">
                            ${isChecked ? html`<i class="fa fa-check knx-menu-check-ico" aria-hidden="true"></i>` : (it.icon ? icon(it.icon) : nothing)}
                        </span>
                        <span class="knx-menu-lbl">${it.label}</span>
                        ${cnt !== undefined && cnt !== "" ? html`<span class="knx-menu-cnt">${cnt}</span>` : nothing}
                        ${it.shortcut ? html`<span class="knx-menu-kbd">${it.shortcut}</span>` : nothing}
                    </button>
                    ${isOpen ? html`<div class="knx-menu-tree-children">${self._renderTreeNodes(it.children, path)}</div>` : nothing}
                </div>
            `;
        });
    }

    _renderTree() {
        var self = this;
        var filtered = filterTree(this._mainItems(), this._query);
        var foot = this._footerList();
        return html`
            <div class="knx-menu-tree-card" role="menu">
                ${this._isSearchable() ? html`
                    <div class="knx-menu-search">
                        <i class="fa fa-search" aria-hidden="true"></i>
                        <input type="text"
                            .value="${this._query}"
                            placeholder="${this.searchPlaceholder}"
                            @input="${function (e) { self._query = e.target.value; }}"
                            @click="${function (e) { e.stopPropagation(); }}">
                        ${this._query ? html`
                            <button type="button" class="knx-icon-btn" title="Clear" @click="${function (e) { e.stopPropagation(); self._query = ""; }}">
                                <i class="fa fa-times" aria-hidden="true"></i>
                            </button>
                        ` : nothing}
                    </div>
                ` : nothing}
                <div class="knx-menu-tree-body">
                    ${filtered.length ? this._renderTreeNodes(filtered, []) : html`<div class="knx-menu-empty">No matching items</div>`}
                </div>
                ${foot.length ? html`
                    <div class="knx-menu-tree-foot">
                        ${foot.map(function (it) {
                            return html`
                                <button type="button" class="knx-menu-foot-btn ${it.danger ? "knx-danger" : ""}" role="menuitem"
                                    data-id="${it.id || ""}"
                                    ?disabled="${!!it.disabled}"
                                    @click="${function (e) { e.stopPropagation(); if (!it.disabled) self._selectItem(it, [it]); }}">
                                    <span class="knx-menu-foot-left">${it.icon ? icon(it.icon) : nothing}<span>${it.label}</span></span>
                                    ${it.shortcut ? html`<span class="knx-menu-kbd">${it.shortcut}</span>` : nothing}
                                </button>
                            `;
                        })}
                    </div>
                ` : nothing}
            </div>
        `;
    }

    // ---- Variant 5: Miller Columns Multi-Pane Popover ----
    _renderColumns() {
        var self = this;
        var levels = this._levels();
        return html`
            <div class="knx-menu-cols-card" role="menu">
                <div class="knx-menu-cols-bar">
                    <i class="fa fa-folder-open-o knx-menu-cols-bar-ico" aria-hidden="true"></i>
                    ${levels.map(function (lv, i) {
                        var isLast = i === levels.length - 1;
                        return html`
                            ${i > 0 ? html`<span class="knx-menu-cols-sep">›</span>` : nothing}
                            ${isLast
                                ? html`<b>${lv.title}</b>`
                                : html`<button type="button" class="knx-menu-cols-crumb" @click="${function (e) {
                                    e.stopPropagation();
                                    self._activePath = self._activePath.slice(0, i);
                                    self._focusCol = i;
                                }}">${lv.title}</button>`}
                        `;
                    })}
                </div>
                <div class="knx-menu-cols-grid" style="--knx-menu-cols:${levels.length}">
                    ${levels.map(function (lv, depth) {
                        var activeId = self._activePath[depth];
                        var ancestors = levels.slice(1, depth + 1).map(function (x) { return x.parent; });
                        return html`
                            <div class="knx-menu-col" data-depth="${depth}">
                                <div class="knx-menu-col-head">Level ${depth + 1} · ${lv.title}</div>
                                ${(lv.items || []).map(function (it) {
                                    if (isSep(it)) return html`<div class="knx-menu-sep" role="separator"></div>`;
                                    if (isGrp(it)) return html`<div class="knx-menu-grp">${it.label}</div>`;
                                    var branch = isBranch(it);
                                    var isActive = branch && activeId === it.id;
                                    var isFocused = self._focusCol === depth && self._focusId === it.id;
                                    var isChecked = !branch && !!(it.checked || (self.value !== undefined && self.value === it.id));
                                    var cls = "knx-menu-row";
                                    if (isActive) cls += " knx-on";
                                    else if (isFocused) cls += " knx-hover";
                                    if (it.danger) cls += " knx-danger";
                                    if (it.disabled) cls += " knx-disabled";
                                    var path = ancestors.concat([it]);
                                    return html`
                                        <button type="button" class="${cls}" role="menuitem"
                                            data-id="${it.id || ""}"
                                            ?disabled="${!!it.disabled}"
                                            aria-haspopup="${branch ? "menu" : "false"}"
                                            aria-expanded="${branch ? (isActive ? "true" : "false") : nothing}"
                                            @mouseenter="${function () { if (!it.disabled) self._scheduleHover(depth, it); }}"
                                            @click="${function (e) {
                                                e.stopPropagation();
                                                if (it.disabled) return;
                                                self._clearHoverTimer();
                                                if (branch) {
                                                    self._openBranch(depth, it);
                                                    self._focusCol = depth;
                                                    self._focusId = it.id;
                                                } else {
                                                    self._selectItem(it, path);
                                                }
                                            }}">
                                            <span class="knx-menu-ico">
                                                ${isChecked ? html`<i class="fa fa-check knx-menu-check-ico" aria-hidden="true"></i>` : (it.icon ? icon(it.icon) : nothing)}
                                            </span>
                                            <span class="knx-menu-lbl">${it.label}</span>
                                            ${it.badge !== undefined && it.badge !== "" ? html`<span class="knx-menu-pill">${it.badge}</span>` : nothing}
                                            ${branch ? html`<i class="fa fa-angle-right knx-menu-sub-ico" aria-hidden="true"></i>` : nothing}
                                        </button>
                                    `;
                                })}
                            </div>
                        `;
                    })}
                </div>
                <div class="knx-menu-cols-foot">
                    <span>↑↓ Move · ←→ Level · Enter Select · Esc Close</span>
                    <span>${levels.length} ${levels.length === 1 ? "level" : "levels"} active</span>
                </div>
            </div>
        `;
    }

    render() {
        var v = this._variant();
        return html`
            <div class="knx-menu-root">
                ${this._renderTrigger()}
                ${this.open ? html`
                    <div class="${this._popoverClass()}">
                        ${v === "tree" ? this._renderTree()
                            : v === "rich" ? this._renderRichPanel(this._mainItems(), 0, [])
                            : v === "columns" ? this._renderColumns()
                            : this._renderCascadingPanel(this._mainItems(), 0, [])}
                    </div>
                ` : nothing}
            </div>
        `;
    }
}
