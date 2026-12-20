// --- knx-search: the one search field of the editor -----------------------------------------------------------------------
// A box with a magnifier, the typed text, and how many things match. Every search (the Properties / Theme tree, the
// palettes, the Screens & Flows tree, the image list ...) is this element, so they all look and behave the same.
//
//   .value        the text (also what is typed)
//   placeholder   what it says while empty
//   .hits         how many things match; shown after the text while there is text (null / undefined: not shown)
//
// Events (bubbling):
//   knx-search         { value }   on every change of the text
//   knx-search-submit  { key }     ArrowDown or Enter in the box: the list below it should take the focus
// Escape empties a box that has text (and stops there); in an empty box it goes on to whoever listens (a panel that closes).
// Method focus() puts the cursor in the box, after the text.
import { html, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { KitElement } from "./base.js";

export class KnxSearch extends KitElement {
    static properties = {
        hits: { attribute: false }
    };

    constructor() {
        super();
        this.value = "";
        this.hits = null;
        this.placeholder = "Search";
    }

    focus() {
        const input = this.querySelector("input");
        if (!input) return;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
    }

    _say(value) {
        this.value = value;
        this.dispatchEvent(new CustomEvent("knx-search", { detail: { value }, bubbles: true, composed: true }));
    }

    _onKey(event) {
        if (event.key === "Escape" && this.value) {
            event.preventDefault();
            event.stopPropagation();
            this._say("");
        } else if (event.key === "ArrowDown" || event.key === "Enter") {
            event.preventDefault();
            this.dispatchEvent(new CustomEvent("knx-search-submit", { detail: { key: event.key }, bubbles: true, composed: true }));
        }
    }

    render() {
        const text = String(this.value || "");
        const hits = this.hits;
        const label = this.placeholder || "Search";
        return html`<label class="knx-search"><i class="fa fa-search" aria-hidden="true"></i>
            <input type="search" class="knx-search-input" placeholder=${label} aria-label=${label} autocomplete="off" spellcheck="false"
                .value=${live(text)} @input=${(event) => this._say(event.target.value)} @keydown=${(event) => this._onKey(event)}>
            ${text.trim() && hits !== null && hits !== undefined ? html`<span class="knx-search-hits">${hits} ${hits === 1 ? "match" : "matches"}</span>` : nothing}
        </label>`;
    }
}
