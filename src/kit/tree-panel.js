// --- knx-tree-panel: an knx-tree with a search box and expand / collapse buttons on top ---------
//   .nodes     as knx-tree: [{ id, label, icon, badge, muted, children, container, actions, value, title, cls }]
//   .selected  [ids]
//   persist-key, empty-text, renamable: as knx-tree
//   .search    the text being searched (also typed in the box)
// A search keeps the rows whose label matches and their ancestors (so a match is seen in its place), with
// everything open. Events are knx-tree's own (knx-tree-select, knx-tree-open, knx-tree-move…): they bubble from the
// tree inside, so a listener on the panel gets them. Methods: expandAll(), collapseAll(), reveal(id).
import { html, nothing } from "lit";
import { KitElement } from "./base.js";
import { filterTreeNodes, countTreeMatches } from "./tree-filter.js";

export class KnxTreePanel extends KitElement {
    static properties = {
        nodes: { attribute: false },
        selected: { attribute: false },
        persistKey: { type: String, attribute: "persist-key" },
        emptyText: { type: String, attribute: "empty-text" },
        renamable: { type: Boolean },
        rangeSelect: { type: Boolean, attribute: "range-select" },
        // a checkbox on each row, and the ids that are ticked (as knx-tree)
        checkboxes: { type: Boolean },
        checked: { attribute: false },
        search: { type: String },
        placeholder: { type: String },
        toolbar: { attribute: false },
        _hasKids: { state: true }
    };

    constructor() {
        super();
        this.nodes = [];
        this.selected = [];
        this.search = "";
        this.renamable = false;
        this.placeholder = "Search";
    }

    _tree() { return this.querySelector("knx-tree"); }
    expandAll() { var t = this._tree(); if (t) t.setAllCollapsed(false); }
    collapseAll() { var t = this._tree(); if (t) t.setAllCollapsed(true); }
    reveal(id) { var t = this._tree(); if (t) t.reveal(id); }
    startRename(id) { var t = this._tree(); if (t) t.startRename(id); }

    // The search bar is sticky: some hosts scroll the tree itself (an inspector), others scroll the whole panel (a studio's left pane).
    // In the second case the box used to scroll away with the rows, so a long tree had no search in sight exactly when it was needed.
    render() {
        var q = String(this.search || "").trim().toLowerCase();
        var shown = filterTreeNodes(this.nodes, q);
        return html`<div class="knx-tree-panel" style="display:flex;flex-direction:column;gap:6px;min-height:0">
            <div class="knx-tree-panel-bar" style="display:flex;align-items:center;gap:4px;position:sticky;top:0;z-index:3;background:var(--knx-bg);padding:2px 0">
                <knx-search style="flex:1 1 auto;min-width:0" placeholder="${this.placeholder}" .value="${this.search || ""}" .hits="${q ? countTreeMatches(this.nodes, q) : null}"
                    @knx-search="${(e) => { this.search = e.detail.value; }}"></knx-search>
                <button type="button" class="knx-icon-btn" title="Expand all" @click="${() => this.expandAll()}"><i class="fa fa-angle-double-down"></i></button>
                <button type="button" class="knx-icon-btn" title="Collapse all" @click="${() => this.collapseAll()}"><i class="fa fa-angle-double-up"></i></button>
                ${this.toolbar || nothing}
            </div>
            <knx-tree .nodes="${shown}" .selected="${this.selected || []}" persist-key="${this.persistKey || nothing}"
                empty-text="${q ? "Nothing matches" : (this.emptyText || "Nothing here yet")}" ?renamable="${this.renamable}" ?expand-all="${!!q}" ?range-select="${this.rangeSelect}"
                ?checkboxes="${this.checkboxes}" .checked="${this.checked || []}"></knx-tree>
        </div>`;
    }
}
