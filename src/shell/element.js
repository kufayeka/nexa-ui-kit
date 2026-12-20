// The base of every Studio component built on the kit: a Lit element that renders into itself (light DOM), so the kit's global stylesheet,
// the host application's own stylesheet and Font Awesome all reach it. This was the API Maker Studio's AmElement; it moved here unchanged.

import { LitElement } from 'lit';

export class KnxElement extends LitElement {
    createRenderRoot() { return this; }

    /** Tells whoever listens above (the app) that something happened: an event that bubbles. */
    say(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })); }
}
