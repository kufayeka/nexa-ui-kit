// The arithmetic of the canvas, as the workspace of Node-RED: a SHEET with a grid of small squares, which starts at (0, 0) (nothing goes left of it or above it) and grows to the right and
// downwards by itself when a node is taken further than its edge. A viewport is { x, y, k } (the pan in screen pixels and the scale); every conversion goes through here.
// It has no page and no host in it, so the API maker Studio and the Nexa logic canvas can share the same numbers. It came from the API maker Studio unchanged.

export const NODE_W = 220;
export const NODE_H = 52;
/** The side of a square of the grid, and what a node snaps to (gridSize of Node-RED). */
export const GRID = 20;
/** The scale that the zoom calls 100 %: the nodes of a flow are big, so "normal" is drawn at 70 %. */
export const BASE_K = 0.7;
/** The workspace of Node-RED is 8000 by 8000: so is the sheet of a flow (it still grows when a node is taken past its edge), with room beyond the furthest node. */
export const SHEET_W = 8000;
export const SHEET_H = 8000;
export const SHEET_ROOM = 600;

// The zoom of Node-RED (view-zoom-constants.js), in its own scale where 1 is 100 %: at most 2, a step of 0.2 for a button or a key, 125 ms for the animation of a button.
// The scale of this canvas is that one times BASE_K.
export const MAX_K = 2 * BASE_K;
export const MIN_K = 0.05 * BASE_K;
/** The least a FLOW may be zoomed out to: 70 % of its 100 %. Smaller than that a node is a smudge, and the sheet is 8000 px wide, so zooming
 *  further out never showed anything useful — only a grey field. The canvases whose 100 % is the real size (a screen) keep MIN_K. */
export const MIN_FLOW_K = 0.7 * BASE_K;
export const ZOOM_STEP = 0.2 * BASE_K;
export const ZOOM_MS = 125;

/** A scale kept inside the limits ({ min, max }; a flow's when none are given: another canvas, a Nexa screen, has its own). */
export const clampK = (k, limits) => Math.min(limits ? limits.max : MAX_K, Math.max(limits ? limits.min : MIN_K, k));

/** The least scale: as Node-RED's calculateMinZoom, the sheet always covers the whole canvas, so nothing is ever seen beyond its edges. */
export const minK = (size, sheet, limits) => Math.max(limits ? limits.min : MIN_K, size.w / sheet.w, size.h / sheet.h);

/**
 * How much a turn of the wheel (with Ctrl, Alt or Space held), or a pinch of a trackpad, changes the scale: calculateZoomDelta of Node-RED's view-zoom-animator.js, in its scale.
 * A trackpad sends small deltas often (smooth, proportional); a mouse wheel large ones (a fixed step, smaller when zooming out); less of either when zoomed in.
 */
export function zoomDelta(scale, delta, trackpad) {
    const normal = trackpad ? delta * 0.005 : (delta > 0 ? 0.06 : -0.08);
    const acceleration = Math.max(0.7, Math.min(1.1, 1 / scale));
    return normal * acceleration;
}

/** The size of the sheet for the boxes on it ({ x, y, w, h } in the world): never smaller than a new sheet, and always SHEET_ROOM beyond the furthest box, on the grid. */
export function sheetOf(boxes) {
    let right = 0;
    let bottom = 0;
    boxes.forEach((b) => { right = Math.max(right, b.x + b.w); bottom = Math.max(bottom, b.y + b.h); });
    const up = (v) => Math.ceil(v / GRID) * GRID;
    return { w: up(Math.max(SHEET_W, right + SHEET_ROOM)), h: up(Math.max(SHEET_H, bottom + SHEET_ROOM)) };
}

/**
 * A viewport kept on the sheet: its left and top edges never come into the screen past the left and top of the canvas, and its right and bottom edges not past the right and bottom.
 * A sheet narrower (or shorter) than the screen sits at the left (or the top).
 */
export function clampViewport(vp, size, sheet, limits) {
    const k = size.w && size.h ? Math.min(limits ? limits.max : MAX_K, Math.max(minK(size, sheet, limits), vp.k)) : clampK(vp.k, limits);
    const axis = (pan, screen, length) => {
        const least = screen - length * k;
        if (least >= 0) return 0;
        return Math.min(0, Math.max(least, pan));
    };
    return { k, x: axis(vp.x, size.w, sheet.w), y: axis(vp.y, size.h, sheet.h) };
}

/** How far a set of boxes may move and stay on the sheet: a move to the left or up stops at 0, as a node of Node-RED stops at the edge of its workspace. */
export function keepOnSheet(boxes, dx, dy) {
    if (!boxes.length) return { dx, dy };
    const left = Math.min.apply(null, boxes.map((b) => b.x));
    const top = Math.min.apply(null, boxes.map((b) => b.y));
    return { dx: Math.max(dx, -left), dy: Math.max(dy, -top) };
}

/** A point of the screen (relative to the canvas element) as a point of the world, and back. */
export const screenToWorld = (vp, sx, sy) => ({ x: (sx - vp.x) / vp.k, y: (sy - vp.y) / vp.k });
export const worldToScreen = (vp, wx, wy) => ({ x: wx * vp.k + vp.x, y: wy * vp.k + vp.y });

/** Zooms to a new scale keeping the world point under (sx, sy) where it is: zoom to the pointer, as in diagrams.net. */
export function zoomAt(vp, k, sx, sy, limits) {
    const next = clampK(k, limits);
    const w = screenToWorld(vp, sx, sy);
    return { k: next, x: sx - w.x * next, y: sy - w.y * next };
}

export const panBy = (vp, dx, dy) => ({ k: vp.k, x: vp.x + dx, y: vp.y + dy });

/**
 * A viewport that shows a box of the world (x, y, w, h) in a canvas of size { w, h }, with some room around; never bigger than 100 % (the
 * limits' base, BASE_K for a flow), so a lone node, or a small screen, is not blown up.
 */
export function fitTo(box, size, padding, limits) {
    const pad = padding === undefined ? 60 : padding;
    const base = limits ? limits.base : BASE_K;
    if (!box || !size.w || !size.h) return { x: 0, y: 0, k: base };
    const k = clampK(Math.min(base, (size.w - 2 * pad) / Math.max(box.w, 1), (size.h - 2 * pad) / Math.max(box.h, 1)), limits);
    return { k, x: (size.w - box.w * k) / 2 - box.x * k, y: (size.h - box.h * k) / 2 - box.y * k };
}

/** The box of the world that is on the screen, for drawing only what can be seen when a flow is big. */
export function visibleBox(vp, size) {
    const a = screenToWorld(vp, 0, 0);
    const b = screenToWorld(vp, size.w, size.h);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}

/** A rectangle dragged from one corner to another, in any direction: { left, top, width, height }. */
export const rectBetween = (a, b) => ({ left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });

/** The node whose input port is nearest to a world point, within `radius` (a wire that is dropped near a port connects to it, as in Nexa). `except` is the node the wire leaves. */
export function nearestInput(layout, ids, point, radius, except) {
    let best = null;
    let bestDistance = radius * radius;
    ids.forEach((id) => {
        if (id === except || !layout[id]) return;
        const dx = layout[id].x - point.x;
        const dy = layout[id].y + NODE_H / 2 - point.y;
        const d = dx * dx + dy * dy;
        if (d <= bestDistance) { best = id; bestDistance = d; }
    });
    return best;
}

/** The points of a wire between an output port and an input port, as the path of an SVG curve. */
export function wirePath(x1, y1, x2, y2) {
    const dx = Math.max(40, Math.abs(x2 - x1) / 2);
    return 'M' + x1 + ',' + y1 + ' C' + (x1 + dx) + ',' + y1 + ' ' + (x2 - dx) + ',' + y2 + ' ' + x2 + ',' + y2;
}

/** The place of the i-th of n output ports of a node at (x, y). */
/** The height of a row of an output (a node with more than one output has one row each under its head, the name of the output next to its port). */
export const OUT_ROW = 22;
/** How tall a node is: the head and its line (NODE_H), and a row for each output when it has more than one. */
export const heightOf = (outputs) => (outputs > 1 ? NODE_H + outputs * OUT_ROW : NODE_H);
/** Where output i of n is: the middle of the node with one output, else the middle of its row. */
export const outputPort = (x, y, i, n) => ({ x: x + NODE_W, y: n > 1 ? y + NODE_H + i * OUT_ROW + OUT_ROW / 2 : y + NODE_H / 2 });
/** The input is beside the head, where the wire comes in, whatever the height of the node. */
export const inputPort = (x, y) => ({ x, y: y + NODE_H / 2 });
