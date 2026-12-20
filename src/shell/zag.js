// zag.js in Lit: a controller that runs a zag machine for a component, and a directive that puts zag's attributes and listeners on an element.
//   this.dock = new ZagController(this, splitter, () => ({ panels: [...], orientation: 'horizontal' }));
//   html`<div ${spread(this.dock.api.getRootProps())}>`
// This was the API Maker Studio's own copy; it lives in the kit now so that every Studio built on the kit shares one implementation.
// It has the same shape as the Nexa SDK's, written again here so that the kit does not depend on the Nexa dashboard.

import { directive, Directive, PartType } from 'lit/directive.js';
import { noChange } from 'lit';
import { VanillaMachine, normalizeProps, spreadProps } from '@zag-js/vanilla';

let seq = 0;

export class ZagController {
    /** host: the Lit element; def: a zag module ({ machine, connect }); props: () => the machine's props, read again on every render. */
    constructor(host, def, props) {
        this.host = host;
        this.def = def;
        this.props = props || (() => ({}));
        this.id = 'knx-zag-' + (++seq);
        this.machine = null;
        this._unsubscribe = null;
        host.addController(this);
    }

    hostConnected() {
        if (this.machine) return;
        this.machine = new VanillaMachine(this.def.machine, () => Object.assign({ id: this.id, getRootNode: () => (this.host.getRootNode ? this.host.getRootNode() : document) }, this.props()));
        this._unsubscribe = this.machine.subscribe(() => this.host.requestUpdate());
        this.machine.start();
    }

    hostDisconnected() {
        if (this._unsubscribe) this._unsubscribe();
        if (this.machine) this.machine.stop();
        this.machine = null;
        this._unsubscribe = null;
    }

    /** Tells the machine that a prop it was given has changed (zag.js does not see a change of a controlled prop by itself: `open` of a dialog, for example). */
    update(props) { if (this.machine) this.machine.updateProps(props); }

    /** The machine's api for this render (open, sizes, getRootProps() ...). */
    get api() {
        if (!this.machine) this.hostConnected();
        return this.def.connect(this.machine.service, normalizeProps);
    }
}

class SpreadDirective extends Directive {
    constructor(part) {
        super(part);
        if (part.type !== PartType.ELEMENT) throw new Error('spread() goes on an element: <div ${spread(api.getRootProps())}>');
    }
    render() { return noChange; }
    update(part, args) { spreadProps(part.element, args[0] || {}); return noChange; }
}
export const spread = directive(SpreadDirective);
