// @ts-check
// The view controls of a canvas of the kit, as the workspace of Node-RED has them (its view.js, view-navigator.js and view-zoom-animator.js):
// the wheel (it pans; Ctrl, Alt or Space with it zooms to the pointer), the zoom buttons (out, 100 % or the percentage, in, fit), the navigator
// (a small map of the sheet whose dashed frame is the screen) and the thin scroll bars on the right and the bottom.
//
// WHY THIS IS A MODULE OF ITS OWN: <knx-flow-canvas> had all of this inside it. The Nexa Studio's designer canvas needs exactly the same
// controls around a screen (decision 6 of NEXA_STUDIO_PLAN.md: "the AM view controls - exactly AM"), and a second copy would drift from the
// first one. So the pieces are here, and each canvas only says what its sheet is and what is on it.
//
// A canvas that uses these is a HOST with:
//   vp                       { x, y, k }, the pan in screen pixels and the scale
//   size                     { w, h } of the canvas element in pixels
//   nav                      'on' | 'off', whether the navigator is shown (the host keeps it as Lit state)
//   setViewport(vp)          puts the view there, kept on the sheet (the host clamps with clampViewport and its limits)
//   drag(e, move, up)        a pointer drag heard on the window (the host already has one for its own gestures)
//   zoomStep(sign), reset(), fit()   what the buttons do; animateViewport() below eases between two views for them
// The limits are { base, min, max, step }: `base` is the scale the buttons call 100 % (a flow draws its big nodes at 70 %, a screen at 100 %).

import { html, svg, nothing } from 'lit';
import * as M from './canvas-math.js';

/** The limits of a flow (the API Maker's and the Nexa Logic canvas): 100 % draws the nodes at 70 %, from 70 % to 200 %. */
export const FLOW_LIMITS = Object.freeze({ base: M.BASE_K, min: M.MIN_FLOW_K, max: M.MAX_K, step: M.ZOOM_STEP });

/** Limits for a canvas whose 100 % is the real size (a Nexa screen): the same steps and range as a flow, around 1. */
export const REAL_SIZE_LIMITS = Object.freeze({ base: 1, min: 0.05, max: 4, step: 0.2 });

/**
 * The view after one turn of the wheel at `point` (canvas pixels): a zoom to the pointer with Ctrl / Cmd / Alt / Space (or a pinch, which the
 * browser sends as a wheel with Ctrl and small deltas), else a pan (Shift: sideways, for the systems that do not swap the deltas themselves).
 * Not clamped: the host's setViewport keeps it on the sheet.
 */
export function wheelViewport(vp, e, point, limits, spaceHeld) {
    const L = limits || FLOW_LIMITS;
    if (e.ctrlKey || e.metaKey || e.altKey || spaceHeld) {
        const scale = vp.k / L.base;
        const next = (scale + M.zoomDelta(scale, -e.deltaY, Math.abs(e.deltaY) < 50)) * L.base;
        return M.zoomAt(vp, next, point.x, point.y, L);
    }
    let dx = e.deltaX;
    let dy = e.deltaY;
    if (e.shiftKey && dx === 0 && dy !== 0) { dx = dy; dy = 0; }
    return M.panBy(vp, -dx, -dy);
}

/**
 * Eases the host's view to `target` in ZOOM_MS (the buttons and keys of Node-RED animate; the wheel does not). The frame handle and the
 * landing timer are kept on the host (host._viewAnim, host._viewLand), so a second animation cancels the first one.
 *
 * The frames only make the move look smooth; they are not what brings the view to its target. Frames can come late or not at all: the
 * GPU of the machine may hold the next frame back for a few hundred milliseconds (measured in headless Chrome on Windows: the swap chain's
 * Present blocked for 270 ms right in the middle of a zoom), and a tab in the background gets no frames. Before this timer, such a stall
 * left the view half way for as long as it lasted, so a second press of + started from a scale in between (0.69 instead of 0.70) and the
 * steps no longer fell on Node-RED's 20 %. So a plain timer also lands the view exactly on the target when ZOOM_MS is over, whatever the
 * frames did; a frame that still comes after it changes nothing.
 */
export function animateViewport(host, target) {
    cancelAnimationFrame(host._viewAnim);
    clearTimeout(host._viewLand);
    const from = host.vp;
    const start = performance.now();
    const land = () => {
        cancelAnimationFrame(host._viewAnim);
        clearTimeout(host._viewLand);
        host.setViewport(target);
    };
    const step = (now) => {
        const t = Math.min(1, (now - start) / M.ZOOM_MS);
        if (t >= 1) { land(); return; }
        const e = 1 - Math.pow(1 - t, 3);
        host.setViewport({ k: from.k + (target.k - from.k) * e, x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e });
        host._viewAnim = requestAnimationFrame(step);
    };
    host._viewAnim = requestAnimationFrame(step);
    host._viewLand = setTimeout(land, M.ZOOM_MS);
}

/**
 * The navigator of Node-RED: the whole sheet at 1 / `scale`, a small box for each of `boxes` ({ x, y, w, h, color } in the world) and a dashed
 * frame for what is on the screen. A press puts the middle of the frame there, a drag moves it.
 */
export function navigatorView(host, sheet, boxes, scale) {
    const w = sheet.w / scale + 6;
    const h = sheet.h / scale + 6;
    const s = host.size;
    const k = host.vp.k;
    const frame = { x: 3 + -host.vp.x / k / scale, y: 3 + -host.vp.y / k / scale, w: s.w / k / scale, h: s.h / k / scale };
    const press = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        const go = (m) => {
            const fx = Math.max(3, Math.min(m.clientX - box.left + frame.w / 2, w - 3) - frame.w) - 3;
            const fy = Math.max(3, Math.min(m.clientY - box.top + frame.h / 2, h - 3) - frame.h) - 3;
            host.setViewport({ k: host.vp.k, x: -fx * scale * host.vp.k, y: -fy * scale * host.vp.k });
        };
        go(e);
        host.drag(e, go, () => {});
    };
    const rects = boxes.map((b) => svg`<rect class="knx-navmap-node" x=${3 + b.x / scale} y=${3 + b.y / scale} width=${Math.max(4, b.w / scale)} height=${Math.max(2, b.h / scale)} fill=${b.color || '#888'}></rect>`);
    return html`<div class="knx-navmap ${host.nav !== 'off' ? 'knx-navmap-shown' : ''}">
        <svg width=${w} height=${h} @pointerdown=${press}>${rects}<rect class="knx-navmap-frame" x=${frame.x} y=${frame.y} width=${frame.w} height=${frame.h}></rect></svg>
    </div>`;
}

/** Thin scroll bars on the right and the bottom (Node-RED hides the bars of its chart and shows its own): where the screen is on the sheet. */
export function scrollbarsView(host, sheet) {
    const s = host.size;
    const k = host.vp.k;
    const bar = (axis) => {
        const screen = axis === 'x' ? s.w : s.h;
        const length = (axis === 'x' ? sheet.w : sheet.h) * k;
        if (!screen || length <= screen + 1) return nothing;
        const size = Math.max(24, screen * screen / length);
        const at = (-host.vp[axis] / (length - screen)) * (screen - size);
        const press = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const start = axis === 'x' ? e.clientX : e.clientY;
            const origin = host.vp[axis];
            host.drag(e, (m) => {
                const moved = (axis === 'x' ? m.clientX : m.clientY) - start;
                host.setViewport(Object.assign({}, host.vp, { [axis]: origin - moved * (length - screen) / (screen - size) }));
            }, () => {});
        };
        return html`<div class="knx-scrollbar knx-scrollbar-${axis}" style=${axis === 'x' ? 'left:' + at + 'px;width:' + size + 'px' : 'top:' + at + 'px;height:' + size + 'px'} @pointerdown=${press}></div>`;
    };
    return html`${bar('x')}${bar('y')}`;
}

/**
 * The buttons of the view: the navigator's toggle, then zoom out, the middle one, zoom in and fit, as one group. `opts.percent` (with the
 * limits' base) makes the middle button show the zoom as a percentage ("100 %", a click goes back to it) instead of Node-RED's circle;
 * `opts.place` 'right' puts the controls at the bottom right (the Nexa Studio's two canvases) instead of Node-RED's bottom left.
 * `opts.extra` is a template put in a group of its own before them, for a canvas that has a switch of its own to offer.
 */
export function viewToolsView(host, navigator, opts) {
    const o = opts || {};
    const pct = o.percent ? Math.round(host.vp.k / ((o.limits || FLOW_LIMITS).base) * 100) + ' %' : '';
    return html`<div class="knx-view-tools ${o.place === 'right' ? 'knx-view-tools-right' : ''}">
        ${o.extra ? html`<span class="knx-view-group">${o.extra}</span>` : nothing}
        <span class="knx-nav-widget">
            ${navigator}
            <button type="button" class="knx-view-btn knx-view-toggle ${host.nav === 'on' ? 'knx-on' : ''}" title="Navigator" aria-label="Navigator" @click=${() => { host.nav = host.nav === 'on' ? 'off' : 'on'; }}><i class="fa fa-map-o"></i></button>
        </span>
        <span class="knx-view-group">
            <button type="button" class="knx-view-btn" title="Zoom out (Ctrl+-)" aria-label="Zoom out" @click=${() => host.zoomStep(-1)}><i class="fa fa-minus"></i></button>
            ${o.percent
                ? html`<button type="button" class="knx-view-btn knx-view-pct" data-zoom-percent title="Back to 100 % (Ctrl+0)" aria-label="Reset zoom" @click=${() => host.reset()}>${pct}</button>`
                : html`<button type="button" class="knx-view-btn" title="Reset zoom (Ctrl+0)" aria-label="Reset zoom" @click=${() => host.reset()}><i class="fa fa-circle-o"></i></button>`}
            <button type="button" class="knx-view-btn" title="Zoom in (Ctrl+=)" aria-label="Zoom in" @click=${() => host.zoomStep(1)}><i class="fa fa-plus"></i></button>
            <button type="button" class="knx-view-btn" title="Zoom to fit (F)" aria-label="Zoom to fit" @click=${() => host.fit()}><i class="fa fa-compress"></i></button>
        </span>
    </div>`;
}

/** The CSS of the view controls (measured on Node-RED: 28 px buttons, white, a #cecece border, 4 px corners, 8 px from the bottom). */
export const VIEW_CSS = `
:root { --knx-view-bg: #fff; --knx-grid-line: #eee; --knx-view-btn-bg: #fff; --knx-view-btn-hover: #f3f3f3; --knx-view-btn-border: #cecece; --knx-view-btn-color: #646464; --knx-view-btn-on: #838383; --knx-nav-bg: rgba(245, 245, 245, 0.8); --knx-scrollbar: rgba(0, 0, 0, 0.22); }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --knx-view-bg: #1e1e1e; --knx-grid-line: #2a2a2a; --knx-view-btn-bg: #262626; --knx-view-btn-hover: #333; --knx-view-btn-border: #444; --knx-view-btn-color: #ccc; --knx-view-btn-on: #777; --knx-nav-bg: rgba(40, 40, 40, 0.85); --knx-scrollbar: rgba(255, 255, 255, 0.22); } }
:root[data-theme="dark"] { --knx-view-bg: #1e1e1e; --knx-grid-line: #2a2a2a; --knx-view-btn-bg: #262626; --knx-view-btn-hover: #333; --knx-view-btn-border: #444; --knx-view-btn-color: #ccc; --knx-view-btn-on: #777; --knx-nav-bg: rgba(40, 40, 40, 0.85); --knx-scrollbar: rgba(255, 255, 255, 0.22); }
.knx-view-tools { position: absolute; left: 7px; bottom: 8px; display: flex; gap: 4px; align-items: center; z-index: 30; }
.knx-view-tools.knx-view-tools-right { left: auto; right: 14px; bottom: 14px; flex-direction: row-reverse; }
.knx-view-tools-right .knx-navmap { left: auto; right: 0; }
.knx-view-btn { width: 28px; height: 28px; padding: 0; display: inline-grid; place-items: center; font-size: 12px; color: var(--knx-view-btn-color); background: var(--knx-view-btn-bg); border: 1px solid var(--knx-view-btn-border); border-radius: 4px; cursor: pointer; }
.knx-view-btn.knx-view-pct { width: auto; min-width: 52px; padding: 0 6px; font: 11px var(--knx-mono, monospace); }
.knx-view-btn:hover { background: var(--knx-view-btn-hover); }
.knx-view-btn.knx-on { background: var(--knx-view-btn-on); border-color: var(--knx-view-btn-on); color: #fff; }
.knx-view-group { display: inline-flex; }
.knx-view-group .knx-view-btn { border-radius: 0; }
.knx-view-group .knx-view-btn:not(:last-child) { border-right: none; }
.knx-view-group .knx-view-btn:first-child { border-radius: 4px 0 0 4px; }
.knx-view-group .knx-view-btn:last-child { border-radius: 0 4px 4px 0; }
.knx-nav-widget { position: relative; display: inline-flex; }
.knx-navmap { position: absolute; left: 0; bottom: 35px; opacity: 0; pointer-events: none; transition: opacity 0.3s ease; }
.knx-navmap.knx-navmap-shown { opacity: 1; pointer-events: auto; }
.knx-navmap svg { display: block; background: var(--knx-nav-bg); border: 1px solid #d9d9d9; border-radius: 4px; box-shadow: -1px 0 3px rgba(0, 0, 0, 0.1); cursor: grab; }
.knx-navmap-node { opacity: 0.8; pointer-events: none; }
.knx-navmap-frame { fill: none; stroke: #0070f0; stroke-width: 1; stroke-dasharray: 5, 2; pointer-events: none; }
.knx-scrollbar { position: absolute; z-index: 25; background: var(--knx-scrollbar); border-radius: 4px; cursor: default; }
.knx-scrollbar:hover { background: rgba(0, 0, 0, 0.35); }
.knx-scrollbar-x { bottom: 2px; height: 8px; }
.knx-scrollbar-y { right: 2px; width: 8px; }
`;

/** Puts VIEW_CSS into the page once, at the start of <head> (so the host's own stylesheet still wins a tie, as with the flow canvas's CSS). */
export function ensureViewStyles(doc) {
    doc = doc || document;
    if (doc.getElementById('knx-view-controls-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-view-controls-styles';
    style.textContent = VIEW_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}
