// The questions an app asks in the middle of an action: a name to type, or "are you sure?". They are kit dialogs (knx-dialog with knx fields), never the
// prompt and confirm windows of the browser, which look foreign, cannot be styled and stop the whole page. Anything can ask, through an event on the window,
// so no component needs a reference to the one <knx-ask> the app puts on its page (next to its toasts, say):
//
//   const name = await askText({ heading: 'New role', label: 'Name', placeholder: 'MANAGER', check: (v) => (/^[A-Z]/.test(v) ? '' : 'Starts with a letter') });
//   if (name === null) return;          // Cancel, Escape or a click outside
//   if (!(await askConfirm({ heading: 'Remove the role', text: 'Its rules go with it.', ok: 'Remove', danger: true }))) return;
//
// Host options (this came from the API maker Studio, which styles its buttons with its own classes):
//   setAskOptions({ button, ghost, primary, danger }) sets the classes of the buttons: `button` is on every one, `ghost` is added to Cancel, `primary` to OK,
//   and `danger` to OK when the question says danger. The defaults are the kit's own knx-btn classes; the Studio passes its knx-button ones (the shell buttons of frame.js) once at start.

import { html, nothing } from 'lit';
import { KnxElement } from './element.js';
import './dialog.js';

const buttons = { button: 'knx-btn', ghost: 'knx-ghost', primary: 'knx-primary', danger: 'knx-danger' };

/** Sets the host options of the questions (see the header of this file). */
export function setAskOptions(next) { Object.assign(buttons, next || {}); }

const ask = (kind, options) => new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent('knx-ask', { detail: Object.assign({ kind, resolve }, options) }));
});

/**
 * Asks for a text. Resolves with what was typed (trimmed), or null when the dialog was closed without OK.
 * @param {{ heading: string, label?: string, text?: string, value?: string, placeholder?: string, help?: string, ok?: string, check?: (value: string) => string }} options
 *   check: a mistake to show under the field (OK stays off while there is one), or '' when the value is fine.
 */
export const askText = (options) => ask('text', options);

/**
 * Asks to be sure. Resolves true for OK, false for Cancel, Escape or a click outside.
 * @param {{ heading: string, text: string, ok?: string, danger?: boolean }} options
 */
export const askConfirm = (options) => ask('confirm', options);

export class KnxAsk extends KnxElement {
    static properties = { question: { state: true }, value: { state: true } };

    constructor() {
        super();
        this.question = null;
        this.value = '';
        this._on = (event) => {
            // a second question while one is open answers the first as cancelled: only one dialog of this kind is on the screen
            if (this.question) this.question.resolve(this.question.kind === 'text' ? null : false);
            this.question = event.detail;
            this.value = event.detail.value || '';
        };
    }
    connectedCallback() { super.connectedCallback(); window.addEventListener('knx-ask', this._on); }
    disconnectedCallback() { window.removeEventListener('knx-ask', this._on); super.disconnectedCallback(); }

    /** Closes the dialog and gives the asker its answer. */
    answer(result) {
        const q = this.question;
        if (!q) return;
        this.question = null;
        q.resolve(result);
    }

    /** The mistake of the typed value, if the asker gave a check (an empty value is never OK). */
    mistake(value) {
        const q = this.question;
        if (!value.trim()) return '';
        return q.check ? q.check(value.trim()) || '' : '';
    }

    /** OK of a text question: the value is read from the field itself, so a click on OK right after typing (before the field was left) still has it. */
    submitText() {
        const input = this.querySelector('.knx-ask-field input');
        const value = (input ? input.value : this.value).trim();
        if (!value || this.mistake(value)) { this.value = value; return; }
        this.answer(value);
    }

    updated(changed) {
        if (changed.has('question') && this.question && this.question.kind === 'text') {
            // the field gets the focus once the dialog is on the screen, so the person can type at once
            requestAnimationFrame(() => { const input = this.querySelector('.knx-ask-field input'); if (input) { input.focus(); input.select(); } });
        }
    }

    render() {
        // ONE knx-dialog, always there, whose `open` changes: a modal dialog of zag.js that is closed (not thrown away) gives the page back its pointer and its focus.
        // (A dialog element replaced by another template while open left the whole page unable to take a click.)
        const q = this.question;
        const content = q ? this.content(q) : { heading: '', body: nothing, actions: nothing };
        return html`<knx-dialog .open=${!!q} size="sm" heading=${content.heading} .body=${content.body} .actions=${content.actions}
            @knx-close=${() => this.answer(q && q.kind === 'text' ? null : false)}></knx-dialog>`;
    }

    /** The heading, the body and the buttons of a question. */
    content(q) {
        const cancel = html`<button type="button" class=${buttons.button + ' ' + buttons.ghost} @click=${() => this.answer(q.kind === 'text' ? null : false)}>Cancel</button>`;
        if (q.kind === 'confirm') {
            return { heading: q.heading, body: html`<p class="knx-ask-text">${q.text}</p>`,
                actions: html`${cancel}<button type="button" class=${buttons.button + ' ' + (q.danger ? buttons.danger : buttons.primary)} @click=${() => this.answer(true)}>${q.ok || 'OK'}</button>` };
        }
        const wrong = this.mistake(this.value);
        return { heading: q.heading,
            body: html`${q.text ? html`<p class="knx-ask-text">${q.text}</p>` : nothing}
                <knx-text class="knx-ask-field" label=${q.label || 'Name'} .value=${this.value} placeholder=${q.placeholder || ''} help=${q.help || ''}
                    ?invalid=${!!wrong} message=${wrong}
                    @input=${(e) => { this.value = e.target.value || ''; }}
                    @keydown=${(e) => { if (e.key === 'Enter') { e.preventDefault(); this.submitText(); } }}
                    @knx-change=${(e) => { this.value = e.detail.value || ''; }}></knx-text>`,
            actions: html`${cancel}<button type="button" class=${buttons.button + ' ' + buttons.primary} ?disabled=${!this.value.trim() || !!wrong} @click=${() => this.submitText()}>${q.ok || 'OK'}</button>` };
    }
}
if (!customElements.get('knx-ask')) customElements.define('knx-ask', KnxAsk);
