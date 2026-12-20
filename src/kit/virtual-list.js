// --- knx-virtual-list: a list of any length, of which only the rows in sight are in the page ---------------------------------------------------------------------------------
// Ten thousand rows cost as much as thirty: the list is as tall as all its rows would be, and only the rows that are in sight (and a few around them) are made, each at its place.
// The rows have one height (`rowHeight`), so the place of row i is i * rowHeight and nothing has to be measured.
//
//   <knx-virtual-list .items=${jobs} .renderRow=${(job) => html`...`} .keyOf=${(job) => job.id} row-height="48" .selected=${id}
//       @knx-row-select=${(e) => open(e.detail.key)} @knx-list-end=${() => loadMore()} @knx-list-top=${(e) => atTop = e.detail.atTop}></knx-virtual-list>
//
//   knx-row-select   a row was clicked, or chosen with the arrow keys: { key, item, index }
//   knx-list-end     the end is in sight: load the next page (once for each length of the list)
//   knx-list-top     the list is scrolled to its top, or away from it: { atTop } (a host shows "12 new" instead of moving the rows while somebody reads them)
//
// When rows are added above the ones in sight (newer ones on top), the rows in sight stay where they are: the scroll moves by the height that was added.
// It must be given a height (its parent's, or a style): it scrolls inside it.
import { LitElement, html, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ensureStyles } from "./styles.js";

export class KnxVirtualList extends LitElement {
    static properties = {
        items: { attribute: false },
        renderRow: { attribute: false },
        keyOf: { attribute: false },
        selected: { attribute: false },
        rowHeight: { type: Number, attribute: "row-height" },
        overscan: { type: Number },
        emptyText: { type: String, attribute: "empty-text" },
        _top: { state: true },
        _height: { state: true }
    };

    constructor() {
        super();
        this.items = [];
        this.renderRow = (item) => html`${String(item)}`;
        this.keyOf = (item, i) => i;
        this.selected = null;
        this.rowHeight = 32;
        this.overscan = 8;
        this.emptyText = "";
        this._top = 0;
        this._height = 0;
        this._endAt = -1;
        this._atTop = true;
        this._frame = 0;
        this._onScroll = () => {
            if (this._frame) return;
            this._frame = requestAnimationFrame(() => { this._frame = 0; this._top = this.scrollTop; this._tellTop(); this._tellEnd(); });
        };
    }

    createRenderRoot() { ensureStyles(); return this; }

    connectedCallback() {
        super.connectedCallback();
        this.classList.add("knx-kit", "knx-vlist");
        if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
        this.addEventListener("scroll", this._onScroll, { passive: true });
        this.addEventListener("keydown", (e) => this._key(e));
        this._resize = new ResizeObserver(() => { this._height = this.clientHeight; this._tellEnd(); });
        this._resize.observe(this);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.removeEventListener("scroll", this._onScroll);
        if (this._resize) this._resize.disconnect();
        if (this._frame) cancelAnimationFrame(this._frame);
    }

    /** Before the rows change: the key of the first row in sight, so that rows added above it do not move it. */
    willUpdate(changed) {
        if (changed.has("items") && changed.get("items")) {
            const before = changed.get("items");
            const first = Math.floor(this.scrollTop / this.rowHeight);
            // a host that moved the scroll itself, with the new rows, wants to be there: the rows in sight are not held then
            const movedByHost = Math.abs(this.scrollTop - this._top) > 1;
            this._anchor = !movedByHost && before.length && first < before.length && this.scrollTop > 0 ? { key: this.keyOf(before[first], first), offset: this.scrollTop - first * this.rowHeight } : null;
            if ((this.items || []).length < before.length) this._endAt = -1;
        }
    }

    updated(changed) {
        if (changed.has("items") && this._anchor) {
            const items = this.items || [];
            const at = items.findIndex((item, i) => this.keyOf(item, i) === this._anchor.key);
            if (at !== -1) { this.scrollTop = at * this.rowHeight + this._anchor.offset; this._top = this.scrollTop; }
            this._anchor = null;
        }
        if (changed.has("items")) this._tellEnd();
    }

    _tellTop() {
        const atTop = this.scrollTop <= 2;
        if (atTop === this._atTop) return;
        this._atTop = atTop;
        this.dispatchEvent(new CustomEvent("knx-list-top", { detail: { atTop }, bubbles: true, composed: true }));
    }

    /** The end is in sight (three rows away): told once for each length of the list, so a slow load is not asked for twice. */
    _tellEnd() {
        const n = (this.items || []).length;
        if (!n || this._endAt === n) return;
        const last = Math.ceil((this.scrollTop + (this._height || this.clientHeight)) / this.rowHeight);
        if (last >= n - 3) { this._endAt = n; this.dispatchEvent(new CustomEvent("knx-list-end", { detail: { length: n }, bubbles: true, composed: true })); }
    }

    _choose(index) {
        const items = this.items || [];
        if (index < 0 || index >= items.length) return;
        const key = this.keyOf(items[index], index);
        this.selected = key;
        this.scrollToIndex(index);
        this.dispatchEvent(new CustomEvent("knx-row-select", { detail: { key, item: items[index], index }, bubbles: true, composed: true }));
    }

    _key(e) {
        const items = this.items || [];
        if (!items.length) return;
        const at = items.findIndex((item, i) => this.keyOf(item, i) === this.selected);
        const page = Math.max(1, Math.floor(this.clientHeight / this.rowHeight) - 1);
        const to = { ArrowDown: at + 1, ArrowUp: at === -1 ? 0 : at - 1, PageDown: at + page, PageUp: at - page, Home: 0, End: items.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        this._choose(Math.max(0, Math.min(items.length - 1, to)));
    }

    /** Scrolls so that the row is in sight (no further than needed). */
    scrollToIndex(index) {
        const top = index * this.rowHeight;
        if (top < this.scrollTop) this.scrollTop = top;
        else if (top + this.rowHeight > this.scrollTop + this.clientHeight) this.scrollTop = top + this.rowHeight - this.clientHeight;
    }

    /** How many rows are in the page now (the tests check it stays small). */
    get renderedCount() { return this.querySelectorAll(":scope > .knx-vlist-space > .knx-vlist-row").length; }

    render() {
        const items = this.items || [];
        if (!items.length) return this.emptyText ? html`<div class="knx-vlist-empty">${this.emptyText}</div>` : nothing;
        const h = this.rowHeight;
        const view = this._height || this.clientHeight || 600;
        const from = Math.max(0, Math.floor(this._top / h) - this.overscan);
        const to = Math.min(items.length, Math.ceil((this._top + view) / h) + this.overscan);
        const shown = [];
        for (let i = from; i < to; i++) shown.push(i);
        return html`<div class="knx-vlist-space" style="height:${items.length * h}px">${repeat(shown, (i) => this.keyOf(items[i], i), (i) => {
            const key = this.keyOf(items[i], i);
            return html`<div class="knx-vlist-row ${key === this.selected ? "knx-on" : ""}" role="option" aria-selected=${key === this.selected} style="top:${i * h}px;height:${h}px"
                @click=${() => this._choose(i)}>${this.renderRow(items[i], i)}</div>`;
        })}</div>`;
    }
}
