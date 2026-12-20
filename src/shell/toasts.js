// Notifications, as the editor of Node-RED shows them (a port of @node-red/editor-client/src/js/ui/notifications.js, in the style of the kit):
//   a column at the top centre of the window, under the bar; each notification has a thick border on its left in the colour of its type, slides in and out;
//   at most five at once (the oldest that is not fixed goes); a click closes it; it goes by itself after 5 s.
//   A fixed one stays until it is closed. Given an `id`, it is the one notification of that id: notifying again updates it in place and shakes it (the runner that stopped
//   does not pile up five times). A fixed one with an id that is put away comes back from the warning button in the top bar (<knx-notify-button>).
//   Buttons in it; `modal` greys the page behind it.
//
//   toast('Saved')                                    a plain one
//   toast('It failed: ' + error.message, true)        an error
//   notify('The runner stopped', { type: 'error', id: 'runner', fixed: true, buttons: [{ text: 'Open Run', primary: true, click: (n) => { go(); n.close(); } }] })
//
// Anything can show one: it is an event on the window ('knx-notify'), so no component needs a reference to the <knx-toasts> element that shows them.
//
// Host options (this came from the API maker Studio, which styles its buttons with its own classes):
//   setToastOptions({ button, primary, iconButton }) sets the classes of the buttons inside a notification ('button' on each, 'primary' added to a primary one)
//   and of the warning button of <knx-notify-button> ('iconButton'). The kit's own button classes are only styled inside a `.knx-kit` box, and notifications sit
//   at the top of the page, so a host with its own button classes (the Studio says 'knx-button knx-sm', 'knx-primary' and 'am-icon-btn') passes them here once at start.
//
// The CSS of the notifications lives here and is put into the page once, at the START of <head>, so that a host's own stylesheet still wins a tie, as it did when
// these rules sat in the Studio's stylesheet.

import { LitElement, html, nothing } from 'lit';
import { KnxElement } from './element.js';

const MAX_SHOWN = 5;
const SLIDE_MS = 300;

const options = { button: 'knx-btn knx-sm', primary: 'knx-primary', iconButton: 'knx-icon-btn' };

/** Sets the host options of the notifications (see the header of this file). */
export function setToastOptions(next) { Object.assign(options, next || {}); }

const TOASTS_CSS = `
.knx-notifications { position: fixed; z-index: 300; width: 500px; max-width: calc(100vw - 24px); left: 50%; transform: translateX(-50%); top: 50px; }
.knx-notification { box-sizing: border-box; position: relative; margin-bottom: 4px; padding: 8px 18px; border-radius: var(--knx-radius); cursor: default;
  background: var(--knx-bg); color: var(--knx-text-strong); border: 1px solid var(--knx-border); border-left-width: 16px; box-shadow: 0 1px 3px 1px rgba(0, 0, 0, .15);
  overflow: auto; max-height: 80vh; }
.knx-notification p { margin: 0; }
.knx-notification-body p:first-child { font-size: 14px; font-weight: 400; }
.knx-notification-more { margin-top: 4px !important; font-size: 12px; color: var(--knx-text); white-space: pre-wrap; }
.knx-notification-success { border-color: var(--knx-success); }
.knx-notification-warning { border-color: var(--knx-warn); }
.knx-notification-error { border-color: var(--knx-error); }
.knx-notification-buttons { display: flex; justify-content: flex-end; gap: 6px; margin: 12px 0 2px; }
.knx-notification-compact { padding-right: 140px; }
.knx-notification-compact .knx-notification-buttons { position: absolute; top: 6px; right: 10px; margin: 0; }
.knx-notification-shake { animation: knx-notification-shake 0.3s steps(2, end) both; }
@keyframes knx-notification-shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70% { transform: translateX(-1px); }
  20%, 40%, 60% { transform: translateX(1px); }
}
.knx-notify-shade { position: fixed; inset: 0; background: rgba(0, 0, 0, .3); z-index: 299; }
.knx-notify-btn { color: var(--knx-warn); }
`;

/** Puts the CSS of the notifications into the page once. It goes first in <head>, so that the host's own stylesheet, which comes after, still wins a tie. */
export function ensureToastStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-toasts-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-toasts-styles';
    style.textContent = TOASTS_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

/**
 * Shows a notification.
 * @param {string|Node} message the text (or a node made by the caller)
 * @param {{ type?: 'success'|'warning'|'error'|'compact', fixed?: boolean, timeout?: number, id?: string, buttons?: { text: string, primary?: boolean, click: Function }[], modal?: boolean, silent?: boolean }} [options]
 * @returns {{ close: Function, update: Function } | null} the notification (null when no page shows notifications)
 */
export function notify(message, options) {
    const detail = { message, options: options || {}, handle: null };
    window.dispatchEvent(new CustomEvent('knx-notify', { detail }));
    return detail.handle;
}

/** A short message: an error when `isError`. */
export function toast(message, isError) {
    return notify(String(message), isError ? { type: 'error', timeout: 8000 } : {});
}

export class KnxToasts extends KnxElement {
    constructor() {
        super();
        this.shown = [];
        this.persistent = new Map();
        this.shadeUsers = 0;
        this._seq = 0;
        this._on = (event) => { event.detail.handle = this.show(event.detail.message, event.detail.options); };
        this._showPersistent = () => this.persistent.forEach((n) => n.showNotification());
    }
    connectedCallback() {
        ensureToastStyles();
        super.connectedCallback();
        window.addEventListener('knx-notify', this._on);
        window.addEventListener('knx-notify-show-persistent', this._showPersistent);
    }
    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener('knx-notify', this._on);
        window.removeEventListener('knx-notify-show-persistent', this._showPersistent);
    }

    render() { return html`<div class="knx-notifications" role="status" aria-live="polite"></div><div class="knx-notify-shade" hidden></div>`; }

    get column() { return this.querySelector('.knx-notifications'); }

    shade(on) {
        this.shadeUsers += on ? 1 : -1;
        const s = this.querySelector('.knx-notify-shade');
        if (s) s.hidden = this.shadeUsers <= 0;
    }

    /** Tells the warning button of the top bar how many fixed notifications are kept. */
    tellPersistent() { window.dispatchEvent(new CustomEvent('knx-notify-persistent', { detail: { count: this.persistent.size } })); }

    /** Slides an element open or shut, as jQuery's slideDown and slideUp do: its height between 0 and its own. */
    slide(n, open, done) {
        const full = n.scrollHeight;
        n.style.overflow = 'hidden';
        const frames = open ? [{ height: '0px', opacity: 0 }, { height: full + 'px', opacity: 1 }] : [{ height: full + 'px', opacity: 1 }, { height: '0px', opacity: 0 }];
        const run = n.animate(frames, { duration: SLIDE_MS, easing: 'ease' });
        run.onfinish = () => { n.style.overflow = ''; if (done) done(); };
    }

    fill(n, message, opts) {
        n.textContent = '';
        const body = document.createElement('div');
        body.className = 'knx-notification-body';
        if (message instanceof Node) body.appendChild(message);
        else String(message).split('\n').forEach((line, i) => { const p = document.createElement('p'); p.textContent = line; if (i) p.className = 'knx-notification-more'; body.appendChild(p); });
        n.appendChild(body);
        if (opts.buttons && opts.buttons.length) {
            const set = document.createElement('div');
            set.className = 'knx-notification-buttons';
            opts.buttons.forEach((b) => {
                const button = document.createElement('button');
                button.type = 'button';
                // The button classes come from the host options, so the buttons look like every other button of the host page.
                button.className = options.button + (b.primary ? ' ' + options.primary : '');
                button.textContent = b.text;
                // a click on a button is the button's, not the "click closes it" of the notification
                button.addEventListener('click', (e) => { e.stopPropagation(); b.click(n); });
                set.appendChild(button);
            });
            n.appendChild(set);
        }
    }

    show(message, opts) {
        const column = this.column;
        if (!column) return null;
        if (opts.id && this.persistent.has(opts.id)) {
            const kept = this.persistent.get(opts.id);
            kept.update(message, opts);
            return kept;
        }
        if (opts.modal) this.shade(true);
        // at most five: the oldest that is not fixed goes
        for (let i = 0; this.shown.length >= MAX_SHOWN && i < this.shown.length; i++) {
            if (!this.shown[i].fixed) { this.shown[i].close(); i--; }
        }
        const n = document.createElement('div');
        n.id = 'knx-notification-' + (++this._seq);
        n.className = 'knx-notification' + (opts.type ? ' knx-notification-' + opts.type : '');
        n.fixed = !!opts.fixed;
        n.options = opts;
        this.fill(n, message, opts);
        column.appendChild(n);
        this.slide(n, true);
        // one with buttons takes the focus (a passing one must not take it from what is being typed)
        if (opts.modal || (opts.buttons && opts.buttons.length)) setTimeout(() => { const b = n.querySelector('button'); if (b) b.focus(); }, 0);

        const clickTo = (fn) => { n.onclick = () => { clearTimeout(n.timer); fn(); }; };
        n.close = () => {
            if (n.closed) return;
            n.closed = true;
            clearTimeout(n.timer);
            this.shown.splice(this.shown.indexOf(n), 1);
            if (opts.id) { this.persistent.delete(opts.id); this.tellPersistent(); }
            this.slide(n, false, () => n.remove());
            if (n.options.modal) this.shade(false);
        };
        n.hideNotification = () => { if (n.closed || n.putAway) return; n.putAway = true; this.slide(n, false, () => { if (n.putAway) n.style.display = 'none'; }); };
        n.showNotification = () => { if (n.closed || !n.putAway) return; n.putAway = false; n.style.display = ''; this.slide(n, true); };
        n.update = (next, nextOptions) => {
            const o = typeof nextOptions === 'number' ? { timeout: nextOptions } : nextOptions || {};
            if (!n.options.modal && o.modal) { n.options.modal = true; this.shade(true); } else if (n.options.modal && o.modal === false) { n.options.modal = false; this.shade(false); }
            const type = Object.prototype.hasOwnProperty.call(o, 'type') ? o.type : n.options.type;
            n.className = 'knx-notification' + (type ? ' knx-notification-' + type : '');
            this.fill(n, next, Object.assign({}, n.options, o));
            clearTimeout(n.timer);
            const timeout = Object.prototype.hasOwnProperty.call(o, 'timeout') ? o.timeout : (n.fixed && o.fixed !== false ? 0 : 5000);
            if (timeout > 0) { n.timer = setTimeout(n.close, timeout); clickTo(n.close); } else n.onclick = null;
            if (n.putAway) n.showNotification();
            else if (!o.silent) { n.classList.add('knx-notification-shake'); setTimeout(() => n.classList.remove('knx-notification-shake'), 300); }
        };
        if (!n.fixed) { clickTo(n.close); n.timer = setTimeout(n.close, opts.timeout || 5000); } else if (opts.timeout) { clickTo(n.hideNotification); n.timer = setTimeout(n.hideNotification, opts.timeout); }
        this.shown.push(n);
        if (opts.id) { this.persistent.set(opts.id, n); this.tellPersistent(); }
        return n;
    }
}
if (!customElements.get('knx-toasts')) customElements.define('knx-toasts', KnxToasts);

/** The warning button of the top bar: shown while fixed notifications are kept; a click shows them again (those that were put away). */
export class KnxNotifyButton extends LitElement {
    static properties = { count: { state: true } };
    constructor() { super(); this.count = 0; this._on = (e) => { this.count = e.detail.count; }; }
    createRenderRoot() { return this; }
    connectedCallback() { ensureToastStyles(); super.connectedCallback(); window.addEventListener('knx-notify-persistent', this._on); }
    disconnectedCallback() { super.disconnectedCallback(); window.removeEventListener('knx-notify-persistent', this._on); }
    render() {
        if (!this.count) return nothing;
        return html`<button type="button" class="${options.iconButton} knx-notify-btn" title="Show the notifications that need you" @click=${() => window.dispatchEvent(new CustomEvent('knx-notify-show-persistent'))}><i class="fa fa-warning"></i></button>`;
    }
}
if (!customElements.get('knx-notify-button')) customElements.define('knx-notify-button', KnxNotifyButton);
