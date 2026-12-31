// A field for anything that is not a plain word or number: JavaScript (an expression, the body of a function), JSON (an object, a list), SQL. It is CodeMirror 6 in a small box, and a button that opens the
// same text in a big dialog (Cancel / Apply) for when the box is too small to think in.
//   html`<knx-code-field label="where" language="javascript" .value=${text} height="72" required help="..." message="..." @knx-code-change=${(e) => use(e.detail.value)}></knx-code-field>`
//   .sources: extra completion sources of CM6 (what is suggested while typing: the keys and values of a JSON of known shape, the variables of an expression).
//   .diagnose: (text) => [{ from, to, severity, message, fix? }]: what is wrong, underlined in the editor; the first problem is also said under the box, always in sight.
//   .hover: (text, pos) => { title, lines, actions } | null: the card of the word under the mouse (a variable: where it is made, what it held at the last run, its buttons).
//   language: "javascript" | "json" | "sql".   Typing in the box says `knx-code-change` at each change; Apply in the dialog says it once.
//
// The editor inside is <knx-code-editor>, which the host must have defined (the kit bundle does it). The big editor is a <knx-dialog> of size "code" (wide), with a Full screen button that switches it to "codefull".
//
// Host options (this came from the API maker Studio, which styles its small icon buttons with its own class):
//   setCodeFieldOptions({ iconButtonClass }) sets the class of the small "open in a big editor" button next to the label. The kit's own `knx-icon-btn` is only
//   styled inside a `.knx-kit` box, so a host that has its own icon button class (the Studio says 'am-icon-btn') passes it here once at start.
//
// The CSS of the field lives here and is put into the page once, at the START of <head>, the same way the dialog's CSS is, so the host's own stylesheet still
// wins a tie. The classes are:
//   .knx-cf (the whole field), .knx-cf-label (the label line, with the required star and the language tag), .knx-cf-help, .knx-cf-error, .knx-cf-warning
//   (the lines under the box), .knx-cf-expand (the button), .knx-code (the box the editor fills) and .knx-code-big (the box inside the big dialog).

import { html, nothing } from 'lit';
import { KnxElement } from './element.js';
import './dialog.js';

const options = { iconButtonClass: 'knx-icon-btn' };

/** Sets the host options of every code field (see the header of this file). */
export function setCodeFieldOptions(next) { Object.assign(options, next || {}); }

const CODE_FIELD_CSS = `
.knx-cf { margin: 0 0 12px; }
.knx-cf-label { font-size: 11px; font-weight: 600; color: var(--knx-text-muted); margin-bottom: 2px; display: flex; align-items: center; }
.knx-cf-label em { color: var(--knx-error); font-style: normal; margin-left: 3px; }
.knx-cf-tag { font: 500 9px var(--knx-mono); margin-left: 6px; padding: 0 4px; border-radius: 3px; background: var(--knx-bg-hover); color: var(--knx-text-muted); }
.knx-cf-space { flex: 1 1 auto; }
.knx-cf-expand { width: 22px; height: 22px; font-size: 11px; }
.knx-cf-help { font-size: 10.5px; color: var(--knx-text-faint); margin-top: 3px; }
.knx-cf-error { font-size: 10.5px; color: var(--knx-error); margin-top: 3px; }
.knx-cf-warning { font-size: 10.5px; color: var(--knx-warn); margin-top: 3px; }
.knx-cf-format { margin-right: auto; }
.knx-code { position: relative; border: 1px solid var(--knx-border); border-radius: var(--knx-radius); overflow: hidden; background: var(--knx-bg); }
.knx-code-big { height: min(70vh, 900px); }
/* The big editor: wide (most of the screen), or the whole screen when "Full screen" is on. */
/* the kit's dialogs are capped (.knx-kit .knx-dialog: max-width 640px, max-height 86vh); the code sizes lift the cap, or Full screen stayed a small box */
.knx-dialog.knx-dialog-code, .knx-kit .knx-dialog.knx-dialog-code { width: min(1600px, 96vw); max-width: 96vw; }
.knx-dialog.knx-dialog-codefull, .knx-kit .knx-dialog.knx-dialog-codefull { width: 100vw; height: 100vh; max-width: 100vw; max-height: 100vh; border-radius: 0; }
.knx-dialog-codefull .knx-dialog-body { flex: 1 1 auto; }
.knx-dialog-codefull .knx-code-big { height: auto; flex: 1 1 auto; min-height: 200px; }
.knx-cf-full { margin-right: auto; }
/* The editor fills its box (the kit's own factory does the same). Left to itself the element is as high as nothing, and the field would show an empty frame. */
.knx-code > knx-code-editor { position: absolute; top: 0; right: 0; bottom: 0; left: 0; display: block; }
`;

/** Puts the CSS of the code field into the page once. It goes first in <head>, so that the host's own stylesheet, which comes after, still wins a tie. */
export function ensureCodeFieldStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-code-field-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-code-field-styles';
    style.textContent = CODE_FIELD_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

const TAGS = { javascript: 'JS', json: 'JSON', sql: 'SQL', expression: 'Expression' };
// One empty list is shared by every field without sources, because a new list at each render would make the editor mount again (and lose the caret).
const NONE = [];

export class KnxCodeField extends KnxElement {
    static properties = {
        label: { type: String }, value: { attribute: false }, language: { type: String }, height: { type: Number }, required: { type: Boolean }, help: { type: String }, message: { type: String },
        heading: { type: String }, sources: { attribute: false }, diagnose: { attribute: false }, hover: { attribute: false }, big: { state: true }, full: { state: true }, draft: { state: true }
    };

    constructor() {
        super();
        this.language = 'javascript';
        this.height = 56;
        this.big = false;
        this.draft = '';
    }

    connectedCallback() { ensureCodeFieldStyles(); super.connectedCallback(); }

    get text() { return this.value === undefined || this.value === null ? '' : String(this.value); }

    openBig() { this.draft = this.text; this.big = true; }
    cancel() { this.big = false; }
    async apply() {
        const val = this.draft;
        this.big = false;
        // Let <knx-dialog> (zag.js modal) finish closing and release its page pointer-events/scroll lock
        // BEFORE notifying the parent form (which may close and unmount this field immediately).
        await this.updateComplete;
        const dlg = this.querySelector('knx-dialog');
        if (dlg && dlg.updateComplete) await dlg.updateComplete;
        this.say('knx-code-change', { value: val, fromBig: true });
    }

    /** The first problem the diagnose of the field finds in its text, under the box: on which line, and what. A warning is said as one, in its own colour. */
    problemLine() {
        if (!this.diagnose) return nothing;
        let list = [];
        try { list = this.diagnose(this.text) || []; } catch (error) { list = []; }
        if (!list.length) return nothing;
        const first = list.find((d) => d.severity !== 'warning') || list[0];
        const line = this.text.slice(0, first.from).split('\n').length;
        const more = list.length > 1 ? ' (and ' + (list.length - 1) + ' more)' : '';
        return html`<div class=${first.severity === 'warning' ? 'knx-cf-warning' : 'knx-cf-error'} data-problem>Line ${line}: ${first.message}${more}</div>`;
    }

    /** The problem with the draft, when it can be found without running anything: JSON that does not parse. */
    problem() {
        if (this.language !== 'json' || !this.draft.trim()) return '';
        try { JSON.parse(this.draft); return ''; } catch (error) { return String(error.message || error); }
    }

    format() {
        try { this.draft = JSON.stringify(JSON.parse(this.draft), null, 2); } catch (error) { /* The problem line under the editor already says why it cannot be formatted. */ }
    }

    bigView() {
        if (!this.big) return { body: nothing, actions: nothing };
        const bad = this.problem();
        return {
            body: html`<div class="knx-code knx-code-big"><knx-code-editor language="${this.language}" .sources=${this.sources || NONE} .diagnose=${this.diagnose || null} .hover=${this.hover || null} .value=${this.draft} @knx-change=${(e) => { e.stopPropagation(); this.draft = e.detail.value; }}></knx-code-editor></div>
                ${bad ? html`<div class="knx-cf-error">Not valid JSON yet: ${bad}</div>` : nothing}`,
            actions: html`<button type="button" class="knx-button knx-ghost knx-cf-full" title=${this.full ? 'Back to the dialog' : 'Fill the whole screen'} @click=${() => { this.full = !this.full; }}><i class="fa ${this.full ? 'fa-compress' : 'fa-expand'}"></i> ${this.full ? 'Exit full screen' : 'Full screen'}</button>
                ${this.language === 'json' ? html`<button type="button" class="knx-button knx-ghost knx-cf-format" ?disabled=${!!bad || !this.draft.trim()} @click=${() => this.format()}>Format</button>` : nothing}
                <button type="button" class="knx-button knx-ghost" @click=${() => this.cancel()}>Cancel</button>
                <button type="button" class="knx-button knx-primary" ?disabled=${!!bad} @click=${() => this.apply()}>Apply</button>`
        };
    }

    render() {
        const big = this.bigView();
        return html`<div class="knx-cf"><div class="knx-cf-label">${this.label}${this.required ? html`<em>*</em>` : nothing}<span class="knx-cf-tag">${TAGS[this.language] || 'JS'}</span><span class="knx-cf-space"></span>
                <button type="button" class="${options.iconButtonClass} knx-cf-expand" title="Open in a big editor" @click=${() => this.openBig()}><i class="fa fa-expand"></i></button></div>
            <div class="knx-code" style="height:${this.height}px"><knx-code-editor language="${this.language}" .sources=${this.sources || NONE} .diagnose=${this.diagnose || null} .hover=${this.hover || null} .value=${this.text} @knx-change=${(e) => { e.stopPropagation(); this.say('knx-code-change', { value: e.detail.value }); }}></knx-code-editor></div>
            ${this.help ? html`<div class="knx-cf-help">${this.help}</div>` : nothing}${this.message ? html`<div class="knx-cf-error">${this.message}</div>` : nothing}${this.problemLine()}
            <knx-dialog .open=${this.big} size=${this.full ? 'codefull' : 'code'} heading=${(this.heading || this.label) + ' · ' + (TAGS[this.language] || 'JS')} .body=${big.body} .actions=${big.actions} @knx-close=${() => this.cancel()}></knx-dialog></div>`;
    }
}
if (!customElements.get('knx-code-field')) customElements.define('knx-code-field', KnxCodeField);
