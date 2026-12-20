// The PAGE FRAME of an application built on the kit (the API maker Studio first), the same for every page that edits something, so that the person finds everything where
// she found it on the last page:
//   1  the header     the title of the section and the badges that say its state
//   2  the toolbar    one line: a hint on the left; on the right the unsaved mark, Undo, Redo, Discard and Save (nowhere else)
//   3  the body       the tree and the inspector (or the list and the detail): it takes the height that is left, and what grows scrolls inside its own box
// The page itself does not scroll. The height comes from the box the page is in (a banner of the shell above it takes its own room): never from a number.
//   import { frame, saveBar } from '@kufayeka/nexa-kit/src/shell/frame.js';
//   render() { return frame({ title: 'Security', badges: html`<knx-badge text="on"></knx-badge>`, hint: '...', bar: saveBar({ dirty, onSave }), body: html`<knx-inspector ...></knx-inspector>` }); }
//
// This file also holds the CSS that the frame and every page of such an application share, under .knx-* names:
//   .knx-pf*                       the frame itself (and .knx-pf-scroll, a body that scrolls as one column)
//   .knx-button + .knx-primary, .knx-ghost, .knx-sm, .knx-danger, .knx-danger-solid    the buttons of the shell. They are NOT .knx-btn: the widgets of the kit already
//                                  style .knx-btn inside .knx-kit with a stronger selector, and a shell button that sits inside a kit widget must keep its own look.
//   .knx-chip, -ok, -busy, -bad    small state chips;  .knx-mini-badge   a small count (not .knx-badge, which is the <knx-badge> widget of the kit)
//   .knx-topbar, .knx-brand        the bar at the top of the application and its mark
//   .knx-nav, -compact, -back, -project, -item, -toggle    the navigation on the left of a project; the page that is open has .knx-on
//   .knx-pane-left, .knx-pane-right, .knx-pane-head        a side pane in a dock panel and its title line
//   .knx-tabstrip                  a line of plain tab buttons (the one that is open has .knx-on); not .knx-tabs, which is the <knx-tabs> widget
// The CSS is put once at the START of <head> (by ensureFrameStyles, which frame() calls itself; the host calls it once at start for the pages that have no frame), so that
// the host's own stylesheet, added later, still wins a tie, as it did when these rules sat in the host's stylesheet.

import { html, nothing } from 'lit';

const FRAME_CSS = `
.knx-button { height: var(--knx-control-h); padding: 0 14px; border: 1px solid transparent; border-radius: var(--knx-radius); background: var(--knx-bg-subtle); color: var(--knx-text-strong); font: inherit; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; text-decoration: none; }
.knx-button:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-button:disabled { opacity: .5; cursor: default; }
.knx-button.knx-primary { background: var(--knx-accent); color: var(--knx-accent-text); }
.knx-button.knx-primary:hover:not(:disabled) { background: var(--knx-accent); filter: brightness(1.12); }
.knx-button.knx-ghost { background: transparent; border-color: var(--knx-border); }
.knx-button.knx-sm { height: 24px; padding: 0 9px; font-size: 12px; }
.knx-button.knx-danger { color: var(--knx-error); }
.knx-button.knx-danger-solid { background: var(--knx-error); color: #fff; }
.knx-chip { font-size: 11px; padding: 1px 8px; border-radius: 10px; background: var(--knx-bg-subtle); color: var(--knx-text-muted); white-space: nowrap; }
.knx-chip-ok { background: color-mix(in srgb, var(--knx-success) 16%, transparent); color: var(--knx-success); }
.knx-chip-busy { background: color-mix(in srgb, var(--knx-interactive, #0f62fe) 14%, transparent); color: var(--knx-interactive, #0f62fe); }
.knx-chip-bad { background: color-mix(in srgb, var(--knx-error) 14%, transparent); color: var(--knx-error); cursor: help; }
.knx-mini-badge { font-size: 10px; padding: 0 6px; border-radius: 8px; background: var(--knx-bg-hover); color: var(--knx-text-muted); }
.knx-topbar { flex: 0 0 auto; height: 44px; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-bottom: 1px solid var(--knx-border-subtle); background: var(--knx-bg); }
.knx-brand { display: flex; align-items: center; gap: 8px; font-weight: 600; color: var(--knx-text-strong); text-decoration: none; }
.knx-brand i { width: 20px; height: 20px; border-radius: 4px; background: var(--knx-accent); position: relative; display: inline-block; }
.knx-brand i::after { content: ""; position: absolute; inset: 5px; border: 2px solid var(--knx-accent-text); border-radius: 2px; }
button.knx-chip { cursor: pointer; border: 0; font: inherit; }
.knx-nav { flex: 0 0 220px; border-right: 1px solid var(--knx-border-subtle); padding: 12px 10px; display: flex; flex-direction: column; gap: 2px; background: var(--knx-bg-subtle); }
.knx-nav-compact { flex-basis: 48px; align-items: center; padding: 8px 0; }
.knx-nav-back { color: var(--knx-text-muted); text-decoration: none; padding: 4px 8px; display: flex; gap: 6px; align-items: center; }
.knx-nav-project { padding: 8px 10px 12px; display: flex; flex-direction: column; } .knx-nav-project b { color: var(--knx-text-strong); overflow: hidden; text-overflow: ellipsis; }
.knx-nav-item { display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; border: 0; border-radius: var(--knx-radius); background: transparent; color: var(--knx-text); font: inherit; cursor: pointer; text-align: left; }
.knx-nav-compact .knx-nav-item { width: 40px; justify-content: center; padding: 0; }
.knx-nav-item i { width: 16px; text-align: center; color: var(--knx-text-muted); }
.knx-nav-item:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-nav-item.knx-on { background: var(--knx-bg); box-shadow: inset 2px 0 0 var(--knx-accent); color: var(--knx-text-strong); } .knx-nav-item.knx-on i { color: var(--knx-accent); }
.knx-nav-item:disabled { opacity: .55; cursor: default; } .knx-nav-item em { margin-left: auto; font-size: 10px; font-style: normal; color: var(--knx-text-faint); }
/* a pane takes exactly the room of its dock panel (never the height of its content: that is what made a long tree be cut instead of scrolled) */
.knx-pane-left, .knx-pane-right { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; background: var(--knx-bg); }
.knx-pane-left knx-tree-panel { flex: 1 1 auto; min-height: 0; overflow: auto; display: block; padding: 0 8px 8px; }
.knx-pane-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px 6px; font-weight: 600; color: var(--knx-text-strong); }
/* the buttons of a narrow pane go on to a second line instead of out of the pane (where the canvas covered them and no click reached them) */
.knx-pane-left .knx-pane-head { flex-wrap: wrap; row-gap: 4px; }
/* a line of tabs that does not fit its pane scrolls sideways (a thin bar under it): a tab is never cut in half and never squeezed, so every
   title can be read whole. The wheel over the line scrolls it sideways too (wheelSideways in this file). */
.knx-tabstrip { display: flex; border-bottom: 1px solid var(--knx-border-subtle); flex: 0 0 auto; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; overscroll-behavior-x: contain; }
.knx-tabstrip button { flex: 0 0 auto; white-space: nowrap; border: 0; background: transparent; height: 32px; padding: 0 14px; color: var(--knx-text-muted); border-bottom: 2px solid transparent; cursor: pointer; font: inherit; }
.knx-tabstrip button.knx-on { color: var(--knx-text-strong); border-bottom-color: var(--knx-accent); font-weight: 600; }
/* the FRAME of a page (shell/frame.js): the header, one toolbar, and a body that takes the height that is left */
.knx-pf { flex: 1 1 auto; min-height: 520px; width: 100%; box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 24px 12px; }
.knx-pf-head { flex: none; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding-bottom: 4px; }
.knx-pf-head h1 { margin: 0; font-size: 22px; font-weight: 500; color: var(--knx-text-strong); }
.knx-pf-bar { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 0 10px; min-height: 30px; }
.knx-pf-hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-pf-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.knx-pf-body > knx-inspector { flex: 1 1 auto; min-height: 0; height: auto; }
.knx-pf-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 4px; }
.knx-nav-toggle { margin-bottom: 6px; }
/* the small marks the frame writes itself: the space that pushes the rest to the right, the muted hint, what is wrong with the draft, and the unsaved mark */
.knx-pf-grow { flex: 1 1 auto; }
.knx-pf-hint { color: var(--knx-text-muted); }
.knx-pf-error { color: var(--knx-error); margin-top: 6px; }
.knx-pf-dirty { color: var(--knx-warn); font-size: 11px; }
`;

/** Puts the shared CSS of the frame into the page once, at the start of <head> (see the header of this file for why there). */
export function ensureFrameStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-frame-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-frame-styles';
    style.textContent = FRAME_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
    wheelSideways(doc);
}

/**
 * A line of tabs that is wider than its pane scrolls sideways; a mouse has only an up-and-down wheel, so the wheel over such a line moves
 * it sideways (the way a browser's own tab bar does). Once per document, for every .knx-tabstrip and .knx-tabs-bar, now and later ones.
 * A wheel that already goes sideways (a touchpad), or a line that fits, is left alone.
 */
function wheelSideways(doc) {
    if (doc.__knxWheelSideways) return;
    doc.__knxWheelSideways = true;
    doc.addEventListener('wheel', (e) => {
        const line = e.target && e.target.closest ? e.target.closest('.knx-tabstrip, .knx-tabs-bar') : null;
        if (!line || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        if (line.scrollWidth <= line.clientWidth + 1) return;
        line.scrollLeft += e.deltaY;
        e.preventDefault();
    }, { passive: false, capture: true });
}

/**
 * @param {{ title: string, badges?: any, help?: any, hint?: any, left?: any, bar?: any, body: any, className?: string }} parts `help`: a button on the right of the header; `left`: what goes on the left of the toolbar instead of the hint (a choice of view); `bar`: what goes on the right of it
 */
export function frame(parts) {
    ensureFrameStyles();
    return html`<div class="knx-pf ${parts.className || ''}">
        <div class="knx-pf-head"><h1>${parts.title}</h1>${parts.badges || nothing}<span class="knx-pf-grow"></span>${parts.help || nothing}</div>
        <div class="knx-pf-bar">${parts.left || html`<span class="knx-pf-hint">${parts.hint || ''}</span>`}<span class="knx-pf-grow"></span>${parts.bar || nothing}</div>
        <div class="knx-pf-body">${parts.body}</div>
    </div>`;
}

/**
 * The right of the toolbar: what is wrong with the draft or the unsaved mark, then Undo and Redo (only where the page has them), Discard and Save.
 * @param {{ dirty: boolean, bad?: string, busy?: boolean|string, canUndo?: boolean, canRedo?: boolean, onUndo?: Function, onRedo?: Function, onDiscard?: Function, onSave: Function, saveLabel?: string, savingLabel?: string, shortcuts?: { undo?: string, redo?: string } | null }} o
 *   `shortcuts`: the keys named in the tooltips of Undo and Redo. A page that has these keys (the API maker) leaves it out and keeps "Ctrl+Z" and "Ctrl+Y";
 *   a page where the buttons are the only way (the Nexa Studio, whose history is saved steps of the project, not keystrokes) passes null, so the tooltip
 *   does not promise a key that does nothing.
 */
export function saveBar(o) {
    const keys = o.shortcuts === undefined ? { undo: 'Ctrl+Z', redo: 'Ctrl+Y' } : (o.shortcuts || {});
    const tip = (label, key) => key ? label + ' (' + key + ')' : label;
    return html`${o.bad ? html`<span class="knx-pf-error"><i class="fa fa-exclamation-circle"></i> ${o.bad}</span>` : o.dirty ? html`<span class="knx-pf-dirty">● unsaved</span>` : nothing}
        ${o.onUndo ? html`<button type="button" class="knx-button" title=${tip('Undo', keys.undo)} ?disabled=${!o.canUndo} @click=${o.onUndo}><i class="fa fa-undo"></i> Undo</button>` : nothing}
        ${o.onRedo ? html`<button type="button" class="knx-button" title=${tip('Redo', keys.redo)} ?disabled=${!o.canRedo} @click=${o.onRedo}><i class="fa fa-repeat"></i> Redo</button>` : nothing}
        ${o.onDiscard ? html`<button type="button" class="knx-button" ?disabled=${!o.dirty || !!o.busy} @click=${o.onDiscard}>Discard</button>` : nothing}
        <button type="button" class="knx-button knx-primary" ?disabled=${!o.dirty || !!o.bad || !!o.busy} @click=${o.onSave}>${o.busy ? (o.savingLabel || 'Saving…') : (o.saveLabel || 'Save')}</button>`;
}
