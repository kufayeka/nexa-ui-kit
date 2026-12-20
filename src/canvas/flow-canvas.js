// <knx-flow-canvas>: the canvas of a flow, as the workspace of Node-RED: a sheet with a grid of small squares that starts at (0, 0) and grows to the right and downwards when a node is
// taken past its edge (nothing goes left of it or above it, and the view does not pan off it). 100 % draws the nodes at 70 %. With everything the Nexa and Node-RED canvases do with nodes.
// It came from the API maker Studio (studio/src/flow/am-canvas.js) and lives in the kit now, so that every Studio built on the kit (the API maker's flows, a Nexa screen's Logic) draws
// and edits a flow the same way, with the same view controls.
//   Pointer: click selects; Shift or Ctrl/Cmd click adds or removes; drag on the empty canvas draws a marquee (Shift adds to the selection); drag a selected node moves the whole selection;
//            drag from a right port to another node wires them (the wire snaps to the nearest input port; an output may be wired to many nodes, and a node may have many wires in); the middle button, or Space and a drag, pans; the wheel pans; Ctrl/Cmd and the wheel
//            (or a pinch) zooms to the pointer; a node dragged in from the Nodes tree is added where it is dropped (the drag carries the text 'node:<type>').
//   Groups:  a frame around nodes is a group; click its name to select it, drag its name to move the nodes in it; Ctrl+G groups the selected nodes, Ctrl+Shift+G takes the group away.
//   Wires:   click a wire to select it; Delete, Backspace or the x on it removes it.
//   View:    as the workspace of Node-RED (its view.js, view-navigator.js and view-zoom-animator.js): white with a grid of #eee lines; the wheel scrolls (Shift: sideways), Ctrl, Alt or
//            Space with the wheel (or a pinch) zooms to the pointer; bottom left, the navigator (a map of the sheet: drag its frame) and zoom out, 100 %, zoom in, fit, animated;
//            thin scroll bars on the right and the bottom. The view controls are part of the canvas, so every host gets the same ones.
//   Keys:    Delete, Ctrl+A, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D, arrows (Shift: 10 steps), Escape, F (fit), 0 or Ctrl+0 (100 %), Ctrl+= and Ctrl+- (zoom).
// The canvas does not change the flow. It says what the author did and shows what it is given:
//   props:  flow, catalog, groupKinds ([{ type, label, color }]), statuses ({ '<flow id>:<node id>': { text, fill, shape } }), lit ([ids]), selection ([ids]), bad ({ id: true }),
//           trace ({ flow, steps: [{ node, ms, value }] } or null)
//   events: canvas-select { ids }, canvas-move { ids, dx, dy }, canvas-connect { from, port, to } (port: the number of the output), canvas-drop { type, x, y }, canvas-command { name, ... }, canvas-viewport { k }
//
// What only the host knows is given to the canvas as properties (the API maker gives all of these; a host that leaves one out gets the plain behaviour written after it):
//   graph            the graph functions of the flow, made by createGraph of ./graph.js (the API maker passes its own wrapper, editor/graph.js). Its IN, when it has one, is the start node,
//                    which is drawn as a node but is not in flow.nodes. Default: createGraph() with no start.
//   startNode        (flow) -> { label, icon, color, summary, tag, title, traceText }: how the start node looks (its name, its Font Awesome icon, its colour, the line under the name,
//                    the small text on its right and that text's tooltip, and the badge it shows in a trace). Default: the start's id, in blue.
//   summary          (node) -> the one line a node shows under its name. Default: nothing.
//   outputLabels     (node, ports) -> one text for each output, shown in the rows under a node that has several outputs. Default: the port's label, else 'output N'.
//   nodeButtons      (node) -> [{ className, title, icon, command }]: small buttons drawn on a node; pressing one says canvas-command { name: command, id }. Every button also carries
//                    .knx-node-btn, which the canvas does not style (the host places and styles its own buttons) but uses to know that a press is not the start of a drag.
//   nodeOff          (node) -> true when a node is switched off and drawn dimmed (.knx-off). Default: never.
//   nodeClass        (node) -> more class names for a node's box. A host with several entry nodes and no single start node (the Logic of a Nexa
//                    screen: Inject, a component's event, Catch ...) gives its entries 'knx-start', so they get the tint of the start. Default: none.
//   viewTools        { percent, place }: how the view controls are drawn (view-controls.js viewToolsView). percent: true shows the zoom in % instead
//                    of the 100 % circle; place: 'right' puts them at the bottom right. Default: the Node-RED ones, bottom left.
// And for every canvas of the page, setFlowCanvasOptions({ iconButtonClass }) sets the class of the buttons of the align bar (the API maker styles them with its own `am-icon-btn`).
// The CSS is put once at the START of <head>, like the frame's, so that the host's own stylesheet still wins a tie (the Help of the API maker draws pictures of nodes with
// these classes and changes a few of them).

import { html, svg, nothing } from 'lit';
import { KnxElement } from '../shell/element.js';
import { createGraph } from './graph.js';
import * as M from './canvas-math.js';
import { FLOW_LIMITS, wheelViewport, animateViewport, navigatorView, scrollbarsView, viewToolsView, ensureViewStyles } from './view-controls.js';

const SNAP = M.GRID;
/** World units for each pixel of the navigator (nav_scale of Node-RED). */
const NAV_SCALE = 60;
const DRAG_START = 4;
const WIRE_SNAP = 40;
const ALIGN_BUTTONS = [
    ['left', 'fa-align-left', 'Align left edges'], ['center', 'fa-align-center', 'Align centres'], ['right', 'fa-align-right', 'Align right edges'],
    ['top', 'fa-long-arrow-up', 'Align top edges'], ['middle', 'fa-arrows-v', 'Align middles'], ['bottom', 'fa-long-arrow-down', 'Align bottom edges'],
    ['distribute-h', 'fa-ellipsis-h', 'Spread evenly, sideways'], ['distribute-v', 'fa-ellipsis-v', 'Spread evenly, up and down']
];

const options = { iconButtonClass: 'knx-icon-btn' };

/** Sets the host options of every flow canvas (see the header of this file). */
export function setFlowCanvasOptions(next) { Object.assign(options, next || {}); }

// The graph a canvas uses when its host gives none: a flow that is only its nodes, with no start node.
const PLAIN_GRAPH = createGraph();

/** What a row of an output says when the host has nothing better: the name the node gives the output, else its number. */
const plainOutputLabels = (node, ports) => ports.map((p) => p.label || 'output ' + (Number(p.id) + 1));

const CANVAS_CSS = `
knx-flow-canvas { display: block; position: relative; height: 100%; min-height: 0; }
/* outside the sheet is the colour of the frame, as the area past the workspace of Node-RED */
.knx-canvas { position: absolute; inset: 0; overflow: hidden; background: var(--knx-view-bg); outline: none; touch-action: none; user-select: none; cursor: default; }
.knx-canvas-empty { display: grid; place-items: center; background-image: none; }
.knx-canvas.knx-space { cursor: grab; } .knx-canvas.knx-panning { cursor: grabbing; }
.knx-canvas.knx-over { box-shadow: inset 0 0 0 2px var(--knx-accent); }
.knx-world { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
/* the sheet: a grid of small squares (lines every GRID, as the grid of Node-RED), from (0, 0) */
/* the workspace of Node-RED: white, with grid lines of #eee every 20 (the colours of its colors.scss; the dark ones of its dark theme) */
.knx-sheet { position: absolute; left: 0; top: 0; background-color: var(--knx-view-bg); background-image: linear-gradient(to right, var(--knx-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--knx-grid-line) 1px, transparent 1px); pointer-events: none; }
.knx-wires { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
.knx-wires path { fill: none; stroke: var(--knx-text-faint); stroke-width: 1.6; } .knx-wires path.knx-hit { stroke: transparent; stroke-width: 14; pointer-events: stroke; cursor: pointer; } .knx-wires path.knx-picked { stroke: var(--knx-accent); stroke-width: 3; } .knx-wires path.knx-live { stroke: var(--knx-accent); stroke-width: 2.4; } .knx-wires path.knx-temp { stroke: var(--knx-accent); stroke-dasharray: 5 4; }
.knx-node { position: absolute; width: 220px; height: 52px; background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: 4px; box-shadow: 0 1px 2px rgba(0, 0, 0, .1); cursor: grab; }
.knx-node::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--c, #888); border-radius: 4px 0 0 4px; }
.knx-node:hover { border-color: var(--knx-text-faint); }
.knx-node.knx-sel { border-color: var(--knx-accent); box-shadow: 0 0 0 2px var(--knx-accent), var(--knx-shadow); z-index: 5; }
.knx-node.knx-bad { border-color: var(--knx-error); } .knx-node.knx-start { background: color-mix(in srgb, var(--c) 6%, var(--knx-bg)); }
.knx-node-head { display: flex; align-items: center; gap: 6px; padding: 7px 10px 1px 14px; font-weight: 600; white-space: nowrap; overflow: hidden; color: var(--knx-text-strong); } .knx-node-head i { color: var(--c, #888); width: 14px; text-align: center; }
.knx-node-head span { flex: 0 0 auto; max-width: 78%; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.knx-node-head small { margin-left: auto; flex: 1 1 0; text-align: right; min-width: 0; overflow: hidden; text-overflow: ellipsis; font: 400 10.5px var(--knx-mono); color: var(--knx-text-faint); }
.knx-node-outs { position: absolute; left: 0; right: 0; top: 52px; border-top: 1px solid var(--knx-border); }
.knx-node-out { height: 22px; line-height: 22px; padding: 0 14px 0 10px; display: flex; justify-content: flex-end; font: 11px var(--knx-mono); color: var(--knx-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px solid var(--knx-border-subtle, var(--knx-border)); }
.knx-node-out span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-node-out:last-child { border-bottom: 0; }
.knx-node-sub { padding: 0 10px 0 14px; color: var(--knx-text-muted); font: 11.5px var(--knx-mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.knx-port { position: absolute; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: var(--knx-bg); border: 2px solid var(--knx-text-faint); z-index: 2; }
.knx-port-in { left: -6px; top: 26px; } .knx-port-out { right: -6px; cursor: crosshair; }
.knx-port-out:hover, .knx-port-out.knx-active, .knx-node:hover .knx-port { border-color: var(--knx-accent); } .knx-port-out.knx-linked { background: var(--knx-accent); border-color: var(--knx-accent); }
.knx-frame { position: absolute; border: 1.5px dashed color-mix(in srgb, var(--c, #888) 60%, var(--knx-border)); background: color-mix(in srgb, var(--c, #888) 6%, transparent); border-radius: 6px; pointer-events: none; }
.knx-frame-label { position: absolute; left: 10px; top: 5px; padding: 0 8px; border-radius: 9px; font-size: 11px; font-weight: 600; color: var(--c, #888); background: var(--knx-bg); border: 1px solid color-mix(in srgb, var(--c, #888) 50%, var(--knx-border)); cursor: grab; pointer-events: auto; user-select: none; white-space: nowrap; }
.knx-frame.knx-sel { border-style: solid; border-color: var(--knx-accent); } .knx-frame.knx-bad { border-color: var(--knx-error); }
/* the comment of a node: a pencil on its corner, the text in a card while the pointer is on it */
.knx-node-note { position: absolute; right: -7px; left: auto; top: -9px; background: #f1c21b !important; color: #161616 !important; border-color: #d2a106 !important; width: 16px; height: 16px; border-radius: 8px; background: var(--knx-surface, #fff); border: 1px solid var(--knx-border, #c6c6c6); color: var(--knx-text-secondary, #525252); font-size: 9px; display: flex; align-items: center; justify-content: center; z-index: 7; cursor: help; }
.knx-node-note-card { display: none; position: absolute; right: 0; left: auto; bottom: 20px; width: max-content; max-width: 280px; white-space: pre-wrap; padding: 6px 8px; border-radius: 4px; background: var(--knx-surface, #fff); color: var(--knx-text, #161616); border: 1px solid var(--knx-border, #c6c6c6); box-shadow: 0 2px 8px rgba(0,0,0,.18); font: 12px/1.45 var(--knx-font, 'IBM Plex Sans', sans-serif); text-align: left; }
.knx-node-note:hover .knx-node-note-card { display: block; }
.knx-node-trace { position: absolute; right: -2px; top: -12px; background: var(--knx-success); color: #fff; font: 500 10px var(--knx-mono); padding: 1px 6px; border-radius: 8px; z-index: 6; }
.knx-marquee { position: absolute; border: 1px dashed #2196f3; background: rgba(33, 150, 243, .1); pointer-events: none; z-index: 20; }
.knx-alignbar { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); display: flex; align-items: center; gap: 2px; padding: 3px 8px; background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: 6px; box-shadow: var(--knx-shadow); z-index: 30; }
.knx-wire-del { position: absolute; transform: translate(-50%, -50%); width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--knx-accent); background: var(--knx-bg); color: var(--knx-accent); cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; z-index: 20; }
.knx-wire-del:hover { background: var(--knx-accent); color: #fff; }
.knx-node.knx-off { opacity: 0.55; }
/* a disabled node is drawn dimmed with a dashed border: it is not run, the message passes straight through its first output */
.knx-node.knx-disabled { opacity: 0.5; border-style: dashed; }
.knx-node.knx-lit { outline: 2px solid var(--knx-accent); outline-offset: 2px; }
.knx-node-status { position: absolute; left: 8px; top: 100%; margin-top: 2px; max-width: 260px; font-size: 11px; color: var(--knx-text-muted); white-space: nowrap; pointer-events: none; display: flex; align-items: center; gap: 4px; }
.knx-status-shape { display: inline-block; width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; background: #999; border: 2px solid #999; flex: none; }
.knx-status-shape.knx-ring { background: transparent; }
.knx-status-shape.knx-fill-red { background: #da1e28; border-color: #da1e28; } .knx-status-shape.knx-fill-green { background: #198038; border-color: #198038; } .knx-status-shape.knx-fill-yellow { background: #f1c21b; border-color: #f1c21b; }
.knx-status-shape.knx-fill-blue { background: #0f62fe; border-color: #0f62fe; } .knx-status-shape.knx-fill-grey, .knx-status-shape.knx-fill-gray { background: #8d8d8d; border-color: #8d8d8d; }
.knx-status-shape.knx-ring.knx-fill-red, .knx-status-shape.knx-ring.knx-fill-green, .knx-status-shape.knx-ring.knx-fill-yellow, .knx-status-shape.knx-ring.knx-fill-blue, .knx-status-shape.knx-ring.knx-fill-grey { background: transparent; }
/* the quiet texts of the canvas: what an empty canvas says, and how many nodes the align bar has */
.knx-canvas-muted { color: var(--knx-text-muted); }
`;

/** Puts the CSS of the canvas into the page once, at the start of <head> (see the header of this file for why there). */
export function ensureFlowCanvasStyles(doc) {
    doc = doc || document;
    // the view controls (wheel, zoom buttons, navigator, scroll bars) are shared with other canvases of the kit and bring their own CSS
    ensureViewStyles(doc);
    if (doc.getElementById('knx-flow-canvas-styles')) return;
    const style = doc.createElement('style');
    style.id = 'knx-flow-canvas-styles';
    style.textContent = CANVAS_CSS;
    const head = doc.head || doc.documentElement;
    head.insertBefore(style, head.firstChild);
}

export class KnxFlowCanvas extends KnxElement {
    static properties = {
        flow: { attribute: false }, rev: { attribute: false }, catalog: { attribute: false }, groupKinds: { attribute: false }, statuses: { attribute: false }, lit: { attribute: false }, selection: { attribute: false }, bad: { attribute: false }, trace: { attribute: false },
        graph: { attribute: false }, startNode: { attribute: false }, summary: { attribute: false }, outputLabels: { attribute: false }, nodeButtons: { attribute: false }, nodeOff: { attribute: false }, nodeClass: { attribute: false }, viewTools: { attribute: false }, idTitle: { attribute: false },
        vp: { state: true }, preview: { state: true }, wire: { state: true }, marquee: { state: true }, panning: { state: true }, over: { state: true }, wireSel: { state: true }, nav: { state: true }
    };

    constructor() {
        super();
        // the canvas brings its own CSS, so a host does not have to remember to put it in the page
        ensureFlowCanvasStyles();
        this.selection = [];
        this.bad = {};
        this.vp = { x: 0, y: 0, k: M.BASE_K };
        this.preview = null;      // { dx, dy }: the selection is being moved by this much (world units)
        this.wire = null;         // { from, port, x, y, target }: a wire is being drawn
        this.marquee = null;      // { a, b } in screen pixels of the canvas
        this.over = false;        // something is being dragged over from the tree
        this.space = false;
        // the navigator: shown only while its button is on (it does not show itself when the view moves: it was in the way)
        this.nav = 'off';
        this.wireSel = null;      // { from, port, to }: the wire that is selected
        this._fitted = null;
    }

    /** The graph functions of the flow: the host's, or the plain one without a start node. */
    get G() { return this.graph || PLAIN_GRAPH; }
    /** True when the flow has a start node and `id` is it. */
    isStart(id) { return this.G.IN !== undefined && id === this.G.IN; }
    /** How the start node looks: what the host says, over a plain blue box named after the start's id. */
    startLook() {
        const plain = { label: String(this.G.IN), icon: 'fa-sign-in', color: '#0f62fe', summary: '', tag: 'in', title: 'The start of the flow', traceText: 'in' };
        return Object.assign(plain, this.startNode ? this.startNode(this.flow) : {});
    }

    willUpdate(changed) {
        // choosing nodes lets go of the wire, and a wire that is gone (another flow, a node taken out) is not selected any more
        if (this.wireSel && ((changed.has('selection') && this.selection.length) || !this.flow || !this.G.edgesOf(this.flow, this.catalog).some((e) => e.from === this.wireSel.from && e.port === this.wireSel.port && e.to === this.wireSel.to))) this.wireSel = null;
    }

    /* ---- the viewport ---- */
    get size() { const r = this.getBoundingClientRect(); return { w: r.width, h: r.height }; }
    /** The sheet under the flow: as big as a new one, or as far as the nodes go (while they are dragged too), with room beyond. */
    sheet() {
        if (!this.flow) return { w: M.SHEET_W, h: M.SHEET_H };
        return M.sheetOf(this.ids().filter((id) => this.nodeOf(id)).map((id) => { const at = this.place(id); return { x: at.x, y: at.y, w: M.NODE_W, h: M.NODE_H }; }));
    }
    /** Every change of the view goes through here, so the view stays on the sheet. */
    setViewport(vp) { this.vp = M.clampViewport(vp, this.size, this.sheet(), FLOW_LIMITS); this.say('canvas-viewport', { k: this.vp.k }); }
    /** How far the nodes `ids` may move by (dx, dy) and stay on the sheet. */
    keep(ids, dx, dy) {
        const boxes = ids.map((id) => this.flow.layout && this.flow.layout[id]).filter(Boolean).map((at) => ({ x: at.x, y: at.y }));
        return M.keepOnSheet(boxes, dx, dy);
    }
    /** Eases the view to another one in ZOOM_MS (the buttons and keys of Node-RED animate; the wheel does not). */
    animateTo(target) { animateViewport(this, target); }
    /** A zoom by a step of Node-RED (+ or - 20 %), about the middle of the canvas. */
    zoomStep(sign) { const s = this.size; this.animateTo(M.clampViewport(M.zoomAt(this.vp, this.vp.k + sign * M.ZOOM_STEP, s.w / 2, s.h / 2), s, this.sheet(), FLOW_LIMITS)); }
    /** Puts the middle of the flow in the middle of the canvas, at the zoom it has. */
    center() {
        const box = this.flow ? this.G.boundsOf(this.flow, this.ids()) : null;
        if (!box) return;
        const s = this.size;
        this.setViewport({ k: this.vp.k, x: s.w / 2 - (box.x + box.w / 2) * this.vp.k, y: s.h / 2 - (box.y + box.h / 2) * this.vp.k });
    }
    /**
     * Back to where a flow starts: 100 % at the top left corner of the sheet, the very view the canvas opens with.
     * Zooming about the middle of the screen (what this used to do) left the view wherever it happened to be panned to, so "100 %" did not
     * take anyone back to anywhere they recognised.
     */
    reset() { this.animateTo(M.clampViewport({ k: M.BASE_K, x: 0, y: 0 }, this.size, this.sheet(), FLOW_LIMITS)); }
    fit(ids, now) {
        const box = this.flow ? this.G.boundsOf(this.flow, ids && ids.length ? ids : this.ids()) : null;
        // Fit stops at the flow's own least zoom too: a sheet far larger than the canvas would otherwise be fitted down to a grey field.
        const target = M.clampViewport(M.fitTo(box, this.size), this.size, this.sheet(), FLOW_LIMITS);
        if (now) this.setViewport(target); else this.animateTo(target);
    }
    /** Brings a node into view without moving the viewport when it is on the screen already. */
    reveal(id) {
        const at = this.flow && this.flow.layout && this.flow.layout[id];
        if (!at) return;
        const s = M.worldToScreen(this.vp, at.x, at.y);
        const size = this.size;
        if (s.x < 0 || s.y < 0 || s.x + M.NODE_W * this.vp.k > size.w || s.y + M.NODE_H * this.vp.k > size.h) this.setViewport({ k: this.vp.k, x: size.w / 2 - (at.x + M.NODE_W / 2) * this.vp.k, y: size.h / 2 - (at.y + M.NODE_H / 2) * this.vp.k });
    }

    updated(changed) {
        // A flow that has just been opened starts at its top left corner, at 100 %, as Node-RED's workspace does — the same view every time,
        // and the one "100 %" goes back to. Fitting to the nodes (what this used to do) put the view somewhere different for every flow, at
        // whatever zoom their spread happened to need, so nobody could tell where they were.
        if (changed.has('flow') && this.flow && this._fitted !== this.flow.id) {
            this._fitted = this.flow.id;
            requestAnimationFrame(() => this.setViewport({ k: M.BASE_K, x: 0, y: 0 }));
        }
    }

    firstUpdated() {
        this.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
        this.addEventListener('keyup', (e) => { if (e.code === 'Space') { this.space = false; this.panning = false; } });
    }

    local(e) { const r = this.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    world(e) { const p = this.local(e); return M.screenToWorld(this.vp, p.x, p.y); }

    /* ---- what the layout says ---- */
    place(id) {
        const at = (this.flow.layout && this.flow.layout[id]) || { x: 0, y: 0 };
        if (this.preview && (this.preview.ids ? this.preview.ids.indexOf(id) !== -1 : this.selection.indexOf(id) !== -1)) return { x: at.x + this.preview.dx, y: at.y + this.preview.dy };
        return at;
    }
    /** Every box of the canvas: the start of the flow, and the nodes. */
    ids() { return (this.G.IN !== undefined ? [this.G.IN] : []).concat((this.flow.nodes || []).map((n) => n.id)); }
    nodeOf(id) { return this.G.byId(this.flow, id); }
    defOf(type) { return (this.catalog || []).filter((d) => d.type === type)[0]; }

    /* ---- the wheel ---- */
    onWheel(e) {
        e.preventDefault();
        if (this.panning) return;
        this.setViewport(wheelViewport(this.vp, e, this.local(e), FLOW_LIMITS, this.space));
    }

    /* ---- the pointer ---- */
    onPointerDown(e) {
        if (!this.flow) return;
        this.focus();
        const node = e.target.closest && e.target.closest('.knx-node');
        const port = e.target.closest && e.target.closest('.knx-port-out');
        if (e.target.closest && e.target.closest('.knx-wire-del, .knx-view-tools, .knx-scrollbar, .knx-alignbar, .knx-node-btn')) return;
        const label = e.target.closest && e.target.closest('.knx-frame-label');
        if (e.button === 1 || (e.button === 0 && this.space)) { e.preventDefault(); return this.beginPan(e); }
        if (e.button !== 0) return;
        const hit = e.target.closest && e.target.closest('[data-wire]');
        if (hit && !port) {
            this.wireSel = { from: hit.dataset.from, port: hit.dataset.port, to: hit.dataset.to };
            if (this.selection.length) this.say('canvas-select', { ids: [] });
            return;
        }
        if (this.wireSel && !node) this.wireSel = null;
        if (label) return this.beginGroupMove(e, label.dataset.group);
        if (port && node) return this.beginWire(e, node.dataset.id, port.dataset.port);
        if (node) return this.beginMove(e, node.dataset.id);
        this.beginMarquee(e);
    }

    /** A drag: the moves and the release are heard on the window, so the drag goes on when the pointer leaves the canvas; `up` runs once, at the end. */
    drag(e, move, up) {
        try { this.setPointerCapture(e.pointerId); } catch (error) { /* a pointer that is not active (a test): the window listeners are enough */ }
        const onMove = (m) => move(m);
        const onUp = (u) => {
            window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
            try { this.releasePointerCapture(u.pointerId); } catch (error) { /* gone */ }
            up(u);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    }

    beginPan(e) {
        const start = { x: e.clientX, y: e.clientY };
        const origin = this.vp;
        this.panning = true;
        this.drag(e, (m) => { this.setViewport(M.panBy(origin, m.clientX - start.x, m.clientY - start.y)); }, () => { this.panning = false; });
    }

    /** A group's name was pressed: the group is selected, and a drag moves the nodes in it. */
    beginGroupMove(e, groupId) {
        const key = this.G.GROUP + groupId;
        if (this.selection.join() !== key) this.say('canvas-select', { ids: [key] });
        const members = this.G.membersOfGroup(this.flow, groupId);
        const start = { x: e.clientX, y: e.clientY };
        let moved = false;
        this.drag(e, (m) => {
            if (!moved && Math.hypot(m.clientX - start.x, m.clientY - start.y) < DRAG_START) return;
            moved = true;
            const kept = this.keep(members, Math.round((m.clientX - start.x) / this.vp.k / SNAP) * SNAP, Math.round((m.clientY - start.y) / this.vp.k / SNAP) * SNAP);
            this.preview = { dx: kept.dx, dy: kept.dy, ids: members };
        }, () => {
            const p = this.preview;
            this.preview = null;
            if (moved && p && (p.dx || p.dy)) this.say('canvas-move', { ids: members, dx: p.dx, dy: p.dy });
        });
    }

    beginMove(e, id) {
        const additive = e.shiftKey || e.ctrlKey || e.metaKey;
        let ids = this.selection.filter((x) => !this.G.isGroupId(x));
        if (additive) {
            ids = ids.indexOf(id) === -1 ? ids.concat(id) : ids.filter((x) => x !== id);
            this.say('canvas-select', { ids });
            if (ids.indexOf(id) === -1) return;       // it was taken out of the selection: no drag
        } else if (ids.indexOf(id) === -1) {
            ids = [id];
            this.say('canvas-select', { ids });
        }
        const start = { x: e.clientX, y: e.clientY };
        let moved = false;
        this.drag(e, (m) => {
            const dx = (m.clientX - start.x) / this.vp.k;
            const dy = (m.clientY - start.y) / this.vp.k;
            if (!moved && Math.hypot(m.clientX - start.x, m.clientY - start.y) < DRAG_START) return;
            moved = true;
            this.preview = this.keep(ids.length ? ids : this.selection, Math.round(dx / SNAP) * SNAP, Math.round(dy / SNAP) * SNAP);
        }, () => {
            const p = this.preview;
            this.preview = null;
            if (moved && p && (p.dx || p.dy)) this.say('canvas-move', { ids: this.selection.indexOf(id) === -1 ? ids : this.selection, dx: p.dx, dy: p.dy });
            else if (!moved && !additive && this.selection.length > 1) this.say('canvas-select', { ids: [id] });     // a click on one of several selects only it
        });
    }

    beginWire(e, from, port) {
        this.wire = { from, port, x: 0, y: 0, target: null };
        const update = (m) => {
            const w = this.world(m);
            const target = M.nearestInput(this.flow.layout, this.ids(), w, WIRE_SNAP, from);
            this.wire = { from, port, x: w.x, y: w.y, target: target === this.G.IN || this.refusesWires(target) ? null : target };
        };
        update(e);
        this.drag(e, update, (u) => {
            const hit = document.elementFromPoint(u.clientX, u.clientY);
            const over = hit && hit.closest && hit.closest('.knx-node');
            const to = this.wire && this.wire.target || (over && over.dataset.id !== from && over.dataset.id !== this.G.IN && !this.refusesWires(over.dataset.id) ? over.dataset.id : null);
            this.wire = null;
            if (to) this.say('canvas-connect', { from, port, to });
        });
    }

    /** A catch and a link in start a chain of their own: nothing is wired to them. */
    refusesWires(id) {
        const n = id && this.G.byId(this.flow, id);
        const d = n && this.defOf(n.type);
        return !!d && d.inputs === 0;
    }

    beginMarquee(e) {
        const additive = e.shiftKey || e.ctrlKey || e.metaKey;
        const base = additive ? this.selection.slice() : [];
        const a = this.local(e);
        let moved = false;
        this.drag(e, (m) => {
            const b = this.local(m);
            if (!moved && Math.hypot(b.x - a.x, b.y - a.y) < DRAG_START) return;
            moved = true;
            this.marquee = { a, b };
            const box = M.rectBetween(M.screenToWorld(this.vp, a.x, a.y), M.screenToWorld(this.vp, b.x, b.y));
            const inside = this.G.nodesInBox(this.flow, box);
            const ids = base.concat(inside.filter((id) => base.indexOf(id) === -1));
            if (ids.join() !== this.selection.join()) this.say('canvas-select', { ids });
        }, () => {
            this.marquee = null;
            if (!moved && !additive && this.selection.length) this.say('canvas-select', { ids: [] });
        });
    }

    /* ---- the tree: a node dragged in ---- */
    onDragOver(e) { if (!this.flow) return; e.preventDefault(); this.over = true; }
    onDrop(e) {
        e.preventDefault();
        this.over = false;
        const id = e.dataTransfer && e.dataTransfer.getData('text/plain');
        if (!this.flow || !id || id.indexOf('node:') !== 0) return;
        const w = this.world(e);
        // on the grid, and never left of the sheet or above it
        const snap = (v) => Math.max(0, Math.round(v / SNAP) * SNAP);
        this.say('canvas-drop', { type: id.slice(5), x: snap(w.x - M.NODE_W / 2), y: snap(w.y - M.NODE_H / 2) });
    }

    /* ---- the keys ---- */
    onKeyDown(e) {
        if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') || (e.target && e.target.isContentEditable)) return;
        const mod = e.ctrlKey || e.metaKey;
        const key = e.key.toLowerCase();
        const command = (name, extra) => { e.preventDefault(); this.say('canvas-command', Object.assign({ name }, extra)); };
        if (e.code === 'Space') { e.preventDefault(); this.space = true; return; }
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.wireSel) { const w = this.wireSel; this.wireSel = null; return command('delete-wire', { from: w.from, port: w.port, to: w.to }); }
        if (e.key === 'Delete' || e.key === 'Backspace') return command('delete');
        if (e.key === 'Escape') { this.wireSel = null; return command('escape'); }
        if (mod && key === 'g') return command(e.shiftKey ? 'ungroup' : 'group');
        if (mod && key === 'a') return command('select-all');
        if (mod && key === 'c') return command('copy');
        if (mod && key === 'x') return command('cut');
        if (mod && key === 'v') return command('paste');
        if (mod && key === 'd') return command('duplicate');
        if (mod && key === 's') return command('save');
        if (!mod && key === 'f') { e.preventDefault(); return this.fit(this.selection.length > 1 ? this.selection : null); }
        if (key === '0') { e.preventDefault(); return this.reset(); }
        if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); return this.zoomStep(1); }
        if (mod && e.key === '-') { e.preventDefault(); return this.zoomStep(-1); }
        if (e.key.indexOf('Arrow') === 0 && this.selection.length) {
            const step = e.shiftKey ? 10 : 1;
            return command('nudge', { dx: e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy: e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0 });
        }
    }

    /* ---- the picture ---- */
    nodeView(id) {
        const f = this.flow;
        const n = this.nodeOf(id);
        const at = this.place(id);
        const isStart = this.isStart(id);
        const d = isStart ? null : this.defOf(n.type);
        // the start node is drawn the way the host describes it; every other node by its definition in the catalog
        const look = isStart ? this.startLook() : null;
        const ports = this.G.portsOf(f, n, this.catalog);
        const step = this.trace && this.trace.steps.filter((s) => s.node === id)[0];
        const off = !isStart && !!n && !!this.nodeOff && this.nodeOff(n);
        const cls = ['knx-node', isStart ? 'knx-start' : '', this.selection.indexOf(id) !== -1 ? 'knx-sel' : '', this.bad[id] ? 'knx-bad' : '', step ? 'knx-ran' : '', off ? 'knx-off' : '', n && n.disabled ? 'knx-disabled' : '', (this.lit || []).indexOf(id) !== -1 ? 'knx-lit' : '', !isStart && n && this.nodeClass ? (this.nodeClass(n) || '') : ''].filter(Boolean).join(' ');
        const status = this.statuses && this.flow && this.statuses[this.flow.id + ':' + id];
        const color = isStart ? look.color : (d ? d.color : '#888');
        const kindLabel = isStart ? look.label : (d ? d.label : n.type);
        const icon = isStart ? look.icon : (d ? d.icon : 'fa-question');
        const hasInput = !isStart && !(d && d.inputs === 0);
        // the head: the name of the node (else the label of its kind) and, on the right, its id
        const label = !isStart && n.name ? n.name : kindLabel;
        const many = ports.length > 1;
        const buttons = !isStart && n && this.nodeButtons ? (this.nodeButtons(n) || []) : [];
        const outLabels = many ? (this.outputLabels || plainOutputLabels)(n, ports) : [];
        return html`<div class="${cls}" data-id="${id}" style="left:${at.x}px;top:${at.y}px;height:${M.heightOf(ports.length)}px;--c:${color}">
            <div class="knx-node-head"><i class="fa ${icon}"></i><span>${label}</span><small title=${isStart ? look.title : (this.idTitle || 'The id of this node')}>${isStart ? look.tag : id}</small></div>
            <div class="knx-node-sub">${isStart ? look.summary : (this.summary ? this.summary(n) : '')}</div>
            ${hasInput ? html`<span class="knx-port knx-port-in"></span>` : nothing}
            ${buttons.map((b) => html`<button type="button" class="knx-node-btn ${b.className || ''}" title="${b.title || ''}" @click=${(e) => { e.stopPropagation(); this.say('canvas-command', { name: b.command, id }); }}><i class="fa ${b.icon}"></i></button>`)}
            ${n && n.comment ? html`<span class="knx-node-note" data-note="${id}"><i class="fa fa-pencil"></i><span class="knx-node-note-card">${n.comment}</span></span>` : nothing}
            ${step ? html`<span class="knx-node-trace">${isStart ? look.traceText : step.ms + ' ms'}</span>` : nothing}
            ${ports.map((p, i) => html`<span class="knx-port knx-port-out ${p.targets.length ? 'knx-linked' : ''} ${this.wire && this.wire.from === id && this.wire.port === p.id ? 'knx-active' : ''}" data-port="${p.id}" title="${p.label || 'output'}" style="top:${many ? M.NODE_H + i * M.OUT_ROW + M.OUT_ROW / 2 : M.NODE_H / 2}px"></span>`)}
            ${status && status.text !== undefined && (status.text !== '' || status.fill) ? html`<div class="knx-node-status"><span class="knx-status-shape knx-fill-${status.fill || 'grey'} ${status.shape === 'ring' ? 'knx-ring' : ''}"></span><span>${status.text}</span></div>` : nothing}
            ${many ? html`<div class="knx-node-outs">${ports.map((p, i) => html`<div class="knx-node-out" data-out=${p.id} title=${outLabels[i]}><span>→ ${outLabels[i]}</span></div>`)}</div>` : nothing}
        </div>`;
    }

    wiresView() {
        const f = this.flow;
        const paths = [];
        const labels = [];
        const ran = {};
        if (this.trace) this.trace.steps.forEach((s) => { ran[s.node] = true; });
        this.G.edgesOf(f, this.catalog).forEach((e) => {
            const from = this.place(e.from);
            const to = this.place(e.to);
            const count = this.G.portsOf(f, this.G.byId(f, e.from), this.catalog).length;
            const a = M.outputPort(from.x, from.y, Number(e.port), count || 1);
            const b = M.inputPort(to.x, to.y);
            const d = M.wirePath(a.x, a.y, b.x, b.y);
            const picked = this.wireSel && this.wireSel.from === e.from && this.wireSel.port === e.port && this.wireSel.to === e.to;
            paths.push(svg`<path class="${(ran[e.from] && ran[e.to] ? 'knx-live ' : '') + (picked ? 'knx-picked' : '')}" d="${d}"></path><path class="knx-hit" data-wire="1" data-from="${e.from}" data-port="${e.port}" data-to="${e.to}" d="${d}"></path>`);
            if (picked) labels.push(html`<button type="button" class="knx-wire-del" title="Remove this wire (Delete)" style="left:${(a.x + b.x) / 2}px;top:${(a.y + b.y) / 2}px" @click=${() => this.say('canvas-command', { name: 'delete-wire', from: e.from, port: e.port, to: e.to })}><i class="fa fa-times"></i></button>`);
        });
        let temp = nothing;
        if (this.wire) {
            const from = this.place(this.wire.from);
            const count = this.G.portsOf(f, this.G.byId(f, this.wire.from), this.catalog).length;
            const a = M.outputPort(from.x, from.y, Number(this.wire.port), count || 1);
            const target = this.wire.target && this.place(this.wire.target);
            const b = target ? M.inputPort(target.x, target.y) : { x: this.wire.x, y: this.wire.y };
            temp = svg`<path class="knx-temp" d="${M.wirePath(a.x, a.y, b.x, b.y)}"></path>`;
        }
        return { svg: svg`${paths}${temp}`, labels };
    }

    /** The frames of the groups, the biggest first (so that the one inside is drawn over the one around it), each with its name: pressing the name selects the group. */
    boxes() {
        const f = this.flow;
        return (f.groups || []).map((g) => ({ g, box: this.G.boxOfGroup(f, g.id) })).filter((x) => x.box).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h).map(({ g, box }) => {
            const kind = (this.groupKinds || []).filter((k) => k.type === g.type)[0];
            const sel = this.selection.indexOf(this.G.GROUP + g.id) !== -1;
            const shift = this.preview && this.preview.ids && this.G.membersOfGroup(f, g.id).every((m) => this.preview.ids.indexOf(m) !== -1) ? this.preview : (this.preview && !this.preview.ids && this.G.membersOfGroup(f, g.id).every((m) => this.selection.indexOf(m) !== -1) ? this.preview : { dx: 0, dy: 0 });
            return html`<div class="knx-frame ${sel ? 'knx-sel' : ''} ${this.bad[this.G.GROUP + g.id] ? 'knx-bad' : ''}" style="left:${box.x + shift.dx}px;top:${box.y + shift.dy}px;width:${box.w}px;height:${box.h}px;--c:${(kind && kind.color) || '#007d79'}"><span class="knx-frame-label" data-group="${g.id}" title="Press to select the group, drag to move its nodes">${g.name || (kind ? kind.label : g.type)} · ${g.id}</span></div>`;
        });
    }

    /** The navigator (view-controls.js): the start and every node, each a small box in its colour. */
    navigator(sheet) {
        const boxes = this.ids().filter((id) => this.nodeOf(id)).map((id) => {
            const at = this.place(id);
            const def = this.isStart(id) ? null : this.defOf(this.nodeOf(id).type);
            return { x: at.x, y: at.y, w: M.NODE_W, h: M.NODE_H, color: this.isStart(id) ? this.startLook().color : (def ? def.color : '#888') };
        });
        return navigatorView(this, sheet, boxes, NAV_SCALE);
    }

    scrollbars(sheet) { return scrollbarsView(this, sheet); }

    render() {
        if (!this.flow) return html`<div class="knx-canvas knx-canvas-empty"><div class="knx-canvas-muted">Open a flow, or make one, to see it here.</div></div>`;
        const { x, y, k } = this.vp;
        const wires = this.wiresView();
        const m = this.marquee;
        const rect = m ? M.rectBetween(m.a, m.b) : null;
        const many = this.selection.length > 1;
        const sheet = this.sheet();
        return html`<div class="knx-canvas ${this.over ? 'knx-over' : ''} ${this.panning ? 'knx-panning' : ''} ${this.space ? 'knx-space' : ''}" tabindex="0"
            @pointerdown=${(e) => this.onPointerDown(e)} @keydown=${(e) => this.onKeyDown(e)} @dragover=${(e) => this.onDragOver(e)} @dragleave=${() => { this.over = false; }} @drop=${(e) => this.onDrop(e)}
            @contextmenu=${(e) => e.preventDefault()}>
            <div class="knx-world" style="transform:translate(${x}px,${y}px) scale(${k})">
                <div class="knx-sheet" style="width:${sheet.w}px;height:${sheet.h}px;background-size:${M.GRID}px ${M.GRID}px"></div>
                <svg class="knx-wires" width="1" height="1" overflow="visible">${wires.svg}</svg>
                ${this.boxes()}${wires.labels}
                ${this.ids().filter((id) => this.nodeOf(id)).map((id) => this.nodeView(id))}
            </div>
            ${rect ? html`<div class="knx-marquee" style="left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px"></div>` : nothing}
            ${many ? html`<div class="knx-alignbar">${ALIGN_BUTTONS.map(([mode, icon, title]) => html`<button type="button" class="${options.iconButtonClass}" title="${title}" ?disabled=${mode.indexOf('distribute') === 0 && this.selection.length < 3} @click=${() => this.say('canvas-command', { name: 'align', mode })}><i class="fa ${icon}"></i></button>`)}<span class="knx-canvas-muted">${this.selection.length} selected</span></div>` : nothing}
            ${this.scrollbars(sheet)}
            ${viewToolsView(this, this.navigator(sheet), this.viewTools)}
        </div>`;
    }
}
if (!customElements.get('knx-flow-canvas')) customElements.define('knx-flow-canvas', KnxFlowCanvas);
