'use strict';

// The numbers of the shared view controls (src/canvas/view-controls.js, src/canvas/canvas-math.js) with limits of their own, as the Nexa
// Studio's designer uses them (100 % is the real size), next to a flow's limits, which must not change (the API Maker's canvas uses those).
//   node test/view-controls.test.js
// Node loads the kit's ES modules by their syntax (Node 22.7 and later), so no browser is needed for the arithmetic.

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

(async () => {
    const M = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'canvas', 'canvas-math.js')).href);
    let passed = 0;
    const ok = (label) => { passed++; console.log('ok   ' + label); };

    // a flow: unchanged, 100 % is 0.7 and fit never goes past it
    const box = { x: 0, y: 0, w: 100, h: 50 };
    assert.strictEqual(M.fitTo(box, { w: 2000, h: 2000 }).k, M.BASE_K);
    assert.strictEqual(M.clampK(10), M.MAX_K);
    ok('a flow without limits keeps its 70 % base and its maximum');

    const REAL = { base: 1, min: 0.05, max: 4, step: 0.2 };
    assert.strictEqual(M.fitTo(box, { w: 2000, h: 2000 }, 40, REAL).k, 1, 'a small screen is fitted at 100 %, never bigger');
    const big = M.fitTo({ x: 0, y: 0, w: 4000, h: 2000 }, { w: 1000, h: 600 }, 40, REAL);
    assert.ok(big.k < 1 && Math.abs(big.k - 920 / 4000) < 1e-9, 'a big screen is made smaller to fit: ' + big.k);
    assert.strictEqual(M.clampK(10, REAL), 4);
    assert.strictEqual(M.zoomAt({ x: 0, y: 0, k: 1 }, 9, 0, 0, REAL).k, 4);
    assert.strictEqual(M.clampViewport({ x: 0, y: 0, k: 3.5 }, { w: 800, h: 600 }, { w: 3000, h: 3000 }, REAL).k, 3.5, 'a screen may zoom past a flow\'s maximum');
    ok('limits of their own: fit stops at 100 %, the zoom range is the canvas\'s');

    const V = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'canvas', 'view-controls.js')).href).catch((error) => ({ error }));
    if (V.error) {
        // view-controls imports lit by its bare name, which Node finds through the kit's node_modules
        throw V.error;
    }
    const zoomed = V.wheelViewport({ x: 0, y: 0, k: 1 }, { ctrlKey: true, deltaY: -100, deltaX: 0 }, { x: 100, y: 100 }, V.REAL_SIZE_LIMITS, false);
    assert.ok(zoomed.k > 1, 'Ctrl + wheel up zooms in: ' + zoomed.k);
    assert.ok(Math.abs((100 - zoomed.x) / zoomed.k - 100) < 1e-9, 'the point under the pointer stays where it is');
    const panned = V.wheelViewport({ x: 0, y: 0, k: 1 }, { deltaY: 40, deltaX: 0 }, { x: 0, y: 0 }, V.REAL_SIZE_LIMITS, false);
    assert.deepStrictEqual(panned, { k: 1, x: 0, y: -40 });
    const sideways = V.wheelViewport({ x: 0, y: 0, k: 1 }, { deltaY: 40, deltaX: 0, shiftKey: true }, { x: 0, y: 0 }, V.REAL_SIZE_LIMITS, false);
    assert.deepStrictEqual(sideways, { k: 1, x: -40, y: 0 });
    ok('the wheel pans (Shift: sideways) and Ctrl + wheel zooms to the pointer');

    // The options a flow canvas passes on (its viewTools property, the Nexa Logic canvas): the percentage of a flow is measured against the
    // flow's own 100 % (k 0.7), and 'right' moves the controls to the bottom right. Without options the Node-RED controls stay as they were.
    const host = { vp: { x: 0, y: 0, k: 0.7 }, nav: 'off', zoomStep() {}, reset() {}, fit() {} };
    const flat = (t) => t.strings.join('|') + '|' + t.values.map((v) => (v && v.strings ? flat(v) : String(v))).join('|');
    const plain = flat(V.viewToolsView(host, ''));
    assert.ok(plain.indexOf('knx-view-tools-right') === -1 && plain.indexOf('fa-circle-o') !== -1 && plain.indexOf('data-zoom-percent') === -1, 'no options: bottom left, the 100 % circle');
    const right = flat(V.viewToolsView(host, '', { percent: true, place: 'right' }));
    assert.ok(right.indexOf('knx-view-tools-right') !== -1 && right.indexOf('100 %') !== -1, 'percent + right: "100 %" at k 0.7, bottom right');
    ok('a flow canvas can show its zoom in % at the bottom right (viewTools), the default stays Node-RED\'s');

    console.log('ALL OK (' + passed + ')');
})().catch((error) => { console.error(error); process.exit(1); });
