import * as L from "lit";
import { createCM6Editor } from "./cm6-code-editor.js";

// expression: a Nexa binding expression ([app]{speed} * 2): no language of its own, so only the sources given suggest (no JS keywords)
// lit: JavaScript with Lit html`...` / svg`...` template syntax highlighting
var KNOWN_LANGUAGES = ["css", "javascript", "lit", "json", "sql", "expression"];

// <knx-code-editor>: Nexa's code editor. CodeMirror 6 is the text engine (see cm6-code-editor.js for why not Monaco) and lives in this element's SHADOW
// ROOT, so Node-RED's global css (it styles every div[contenteditable] as a text field, which CM6's content is) can never reach it: the editor
// looks the same in every dialog and every theme, and one component is the one place its layout is kept.
//   language      "css" | "javascript" | "json" | "sql" (PostgreSQL)
//   .value        the text it starts with
//   .sources      extra completion sources (src/features/code-editor/editor/code-completions.js), ADDED to the language's own
//   .diagnose     (text) => [{ from, to, severity, message, fix? }]: what is wrong, underlined in the text, the fix a button of its tooltip
//   .hover        (text, pos) => { from, to, title, lines, actions: [{ label, run(view) }] } | null: a card for the word under the mouse
//   knx-change     detail.value = the text, on every edit (bubbles, composed)
//   getValue() / setValue(text) / focus()
// It fills its parent (position: absolute; give the parent a size: a flex item, or `position: relative` + a height).
//
// Lit is the SDK bundle's (window.KIT_LIT, the kit does the same): the element is defined on first use, and where there is no Lit (a test harness
// with a fake DOM) createCodeEditor falls back to the bare CM6 editor.
// Exported for a page that writes <knx-code-editor> in its own markup (the Studio's big code dialog) before anything has called
// createCodeEditor: without it the tag stays an empty unknown element there.
export function defineKnxCodeEditor() {
    if (typeof customElements === "undefined" || typeof document === "undefined") return false;
    if (customElements.get("knx-code-editor")) return true;

    class KnxCodeEditor extends L.LitElement {
        static get properties() {
            return { value: { attribute: false }, language: { type: String }, sources: { attribute: false }, diagnose: { attribute: false }, hover: { attribute: false } };
        }

        static get styles() {
            return L.css`
                :host { display: block; position: relative; min-width: 0; min-height: 0; overflow: hidden; }
                .holder { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
            `;
        }

        constructor() {
            super();
            this.value = "";
            this.language = "css";
            this.sources = [];
            this._editor = null;
        }

        render() { return L.html`<div class="holder"></div>`; }

        connectedCallback() {
            super.connectedCallback();
            // rendered NOW, not in a microtask: the dialogs ask for getValue() / focus() right after adding the element
            if (this._editor) return;
            if (this.hasUpdated) this._mount(); else this.performUpdate();
        }

        disconnectedCallback() {
            super.disconnectedCallback();
            this._destroy();
        }

        firstUpdated() { this._mount(); }

        updated(changed) {
            if (!this._editor) return;
            // The editor is made again when what it is made OF changes (the language, what it suggests, what it underlines, what it shows under the mouse): CodeMirror takes those
            // when it is built. Which text it is made with is the whole question, and it has two right answers:
            //
            //   the value changed in the same breath  ->  the text the OWNER just gave. The field moved to another thing (another property of a node, another row of the tree),
            //                                             and it brings its own suggestions with it. Keeping the old text here is what made the box show the property before it.
            //   only the tools changed               ->  the text the EDITOR holds, which is what the person has typed and has not been told to drop.
            if (changed.has("language") || changed.has("sources") || changed.has("diagnose") || changed.has("hover")) {
                var text = changed.has("value") ? (this.value == null ? "" : String(this.value)) : this._editor.getValue();
                this._destroy();
                this.value = text;
                this._mount();
            } else if (changed.has("value") && this.value !== this._editor.getValue()) {
                this._editor.setValue(this.value == null ? "" : String(this.value));
            }
        }

        _mount() {
            var holder = this.renderRoot && this.renderRoot.querySelector(".holder");
            if (!holder || this._editor) return;
            this._editor = createCM6Editor({
                parent: holder,
                value: this.value == null ? "" : String(this.value),
                language: KNOWN_LANGUAGES.indexOf(this.language) !== -1 ? this.language : "css",
                completionSources: this.sources || [],
                diagnose: this.diagnose || null,
                hover: this.hover || null,
                onChange: (text) => {
                    this.value = text;
                    this.dispatchEvent(new CustomEvent("knx-change", { detail: { value: text }, bubbles: true, composed: true }));
                }
            });
        }

        _destroy() {
            if (this._editor) { this._editor.destroy(); this._editor = null; }
        }

        getValue() { return this._editor ? this._editor.getValue() : String(this.value == null ? "" : this.value); }
        setValue(text) { if (this._editor) this._editor.setValue(text); else this.value = text; }
        focus() { if (this._editor) this._editor.focus(); }
    }

    customElements.define("knx-code-editor", KnxCodeEditor);
    return true;
}

/**
 * What the dialogs call: an <knx-code-editor> inside `options.parent`. The same shape createCM6Editor has, so a dialog changes one word.
 * options: { parent, value, language, completionSources, onChange } -> { getValue, setValue, focus, resize, destroy }
 */
export function createCodeEditor(options) {
    // Test-only seam (see createCM6Editor): the jQuery mock tests substitute a fake editor
    if (typeof window !== "undefined" && window.__kufayekaCreateCM6EditorOverride) return window.__kufayekaCreateCM6EditorOverride(options);
    if (!defineKnxCodeEditor()) return createCM6Editor(options);
    var el = document.createElement("knx-code-editor");
    el.style.cssText = "position:absolute;top:0;right:0;bottom:0;left:0;";
    el.language = KNOWN_LANGUAGES.indexOf(options.language) !== -1 ? options.language : "css";
    el.value = options.value || "";
    el.sources = options.completionSources || [];
    if (options.onChange) el.addEventListener("knx-change", function (e) { options.onChange(e.detail.value); });
    if (window.getComputedStyle(options.parent).position === "static") options.parent.style.position = "relative";
    options.parent.appendChild(el);
    return {
        getValue: function () { return el.getValue(); },
        setValue: function (v) { el.setValue(v || ""); },
        focus: function () { el.focus(); },
        resize: function () { /* fills its parent by css */ },
        destroy: function () { if (el.parentNode) el.parentNode.removeChild(el); }
    };
}


// defined when the kit loads (and on demand, for a host that wants to be sure)
defineKnxCodeEditor();
if (typeof window !== "undefined" && !window.__knxDefineCodeEditor) window.__knxDefineCodeEditor = defineKnxCodeEditor;
