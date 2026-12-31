// A dialog (zag.js `dialog` machine: focus is kept inside, Escape and a click outside close it, the page behind cannot be used). It is controlled: the owner says `open`, and hears `knx-close`.
//   html`<knx-dialog .open=${this.open} heading="New project" .body=${html`...`} .actions=${html`<button>...</button>`} @knx-close=${...}></knx-dialog>`
//   icon, subtitle, .status: optional, for the header: a Font Awesome class in a small tile (its colour is --knx-dialog-tone), a line under the title, and what
//   stands at the right (a state).
//   size: "sm" | "md" (the default) | "xl". The box gets the class `knx-dialog-<size>`, so a host can add sizes of its own with one CSS rule.
//
// Host options (this came from the API maker Studio, which styles its buttons with its own classes):
//   setDialogOptions({ closeButtonClass }) sets the class of the small X button in the header. The kit's own `knx-icon-btn` is only styled inside a `.knx-kit`
//   box, and a dialog sits at the top of the page, so a host that has its own icon button class (the Studio says 'am-icon-btn') passes it here once at start.
//
// The CSS of the dialog lives here and is put into the page once, at the START of <head>. It used to sit early in the Studio's own stylesheet, and the host's
// rules for what is inside a dialog (the paragraphs of a help page, say) must keep winning over it when both have the same weight, so it has to come first.

import { html, nothing } from 'lit';
import * as dialog from '@zag-js/dialog';
import { KnxElement } from './element.js';
import { ZagController, spread } from './zag.js';

const options = { closeButtonClass: 'knx-icon-btn' };

/** Sets the host options of every dialog (see the header of this file). */
export function setDialogOptions(next) { Object.assign(options, next || {}); }

const DIALOG_CSS = `
.knx-backdrop { position: fixed; inset: 0; background: rgba(22, 22, 22, .5); z-index: 90; }
.knx-backdrop[hidden], .knx-positioner[hidden] { display: none; }
knx-dialog .knx-positioner { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; z-index: 100; pointer-events: none; }
.knx-dialog { pointer-events: auto; width: min(560px, 94vw); max-height: 88vh; background: var(--knx-bg); color: var(--knx-text); border-radius: 6px; box-shadow: var(--knx-shadow); display: flex; flex-direction: column; outline: none; }
.knx-dialog.knx-dialog-sm { width: min(440px, 94vw); }
.knx-ask-text { color: var(--knx-text); line-height: 1.5; }
.knx-dialog header { padding: 14px 20px; border-bottom: 1px solid var(--knx-border-subtle); display: flex; align-items: center; }
.knx-dialog header h3 { margin: 0; flex: 1; font-size: 16px; color: var(--knx-text-strong); }
.knx-dialog header .knx-dialog-tile { flex: 0 0 auto; width: 32px; height: 32px; margin-right: 12px; border-radius: 3px; display: grid; place-items: center; font-size: 15px; color: var(--knx-dialog-tone, var(--knx-accent)); background: color-mix(in srgb, var(--knx-dialog-tone, var(--knx-accent)) 14%, transparent); }
.knx-dialog header .knx-dialog-head { flex: 1; min-width: 0; padding: 0; border: 0; font-weight: 400; }
.knx-dialog header .knx-dialog-head h3 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-dialog header .knx-dialog-head span { font-size: 12px; color: var(--knx-text-muted); }
.knx-dialog-body { padding: 16px 20px; overflow: auto; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
.knx-dialog-body p { margin: 0; }
.knx-dialog footer { padding: 12px 20px; border-top: 1px solid var(--knx-border-subtle); display: flex; justify-content: flex-end; gap: 8px; }
.knx-dialog-xl { width: min(1100px, 96vw); }
`;

/** Puts the CSS of the dialog into the page once. It goes first in <head>, so that the host's own stylesheet, which comes after, still wins a tie. */
export function ensureDialogStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-dialog-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-dialog-styles';
    style.textContent = DIALOG_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

export class KnxDialog extends KnxElement {
    static properties = {
        open: { type: Boolean },
        heading: { type: String },
        icon: { type: String },
        subtitle: { type: String },
        status: { attribute: false },
        size: { type: String },
        body: { attribute: false },
        actions: { attribute: false }
    };

    constructor() {
        super();
        this.open = false;
        this.size = 'md';
        this.zag = new ZagController(this, dialog, () => ({ open: this.open, modal: true, onOpenChange: (details) => { if (!details.open) this.say('knx-close'); } }));
    }

    connectedCallback() { ensureDialogStyles(); super.connectedCallback(); }

    /** A dialog taken away from the page while it is open (the page under it changed) is closed first, so that its lock of the page behind it (no clicks, no scroll) is let go. */
    disconnectedCallback() {
        if (this.zag.machine && this.zag.api.open) this.zag.update({ open: false });
        super.disconnectedCallback();
    }

    updated(changed) { if (changed.has('open')) this.zag.update({ open: this.open }); }

    render() {
        const api = this.zag.api;
        if (!api.open) return nothing;
        return html`
            <div ${spread(api.getBackdropProps())} class="knx-backdrop"></div>
            <div ${spread(api.getPositionerProps())} class="knx-positioner">
                <div ${spread(api.getContentProps())} class="knx-dialog knx-dialog-${this.size}">
                    <header>
                        ${this.icon ? html`<span class="knx-dialog-tile"><i class=${'fa ' + this.icon}></i></span>` : nothing}
                        ${this.subtitle ? html`<div class="knx-dialog-head"><h3 ${spread(api.getTitleProps())}>${this.heading}</h3><span>${this.subtitle}</span></div>` : html`<h3 ${spread(api.getTitleProps())}>${this.heading}</h3>`}
                        ${this.status || nothing}
                        <button type="button" class=${options.closeButtonClass} title="Close" ${spread(api.getCloseTriggerProps())}><i class="fa fa-times"></i></button>
                    </header>
                    <div class="knx-dialog-body">${this.body}</div>
                    ${this.actions ? html`<footer>${this.actions}</footer>` : nothing}
                </div>
            </div>`;
    }
}
if (!customElements.get('knx-dialog')) customElements.define('knx-dialog', KnxDialog);
