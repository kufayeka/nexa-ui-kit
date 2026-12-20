'use strict';

// knx-virtual-list in a real browser, with the real mouse wheel and keys: ten thousand rows (and a hundred thousand) keep a few dozen in the page; the rows in sight are the right
// ones after scrolling; the end asks for more, once; rows added above do not move the ones in sight; a click and the arrow keys choose a row.
//   node test/virtual-list.test.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const DASHBOARD = path.resolve(__dirname, '..', '..', 'node-red-nexa-dashboard');
const { withPage } = require(path.join(DASHBOARD, 'sdk', 'testkit', 'cdp.js'));

execFileSync(process.execPath, [path.join(__dirname, '..', 'build.js')], { stdio: 'ignore' });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-vlist-'));
fs.copyFileSync(path.join(__dirname, '..', 'dist', 'kit.bundle.js'), path.join(dir, 'kit.bundle.js'));
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:var(--knx-bg)">
<knx-virtual-list id="list" row-height="32" style="height:400px;width:500px"></knx-virtual-list>
<script src="kit.bundle.js"></script>
<script>
  var list = document.getElementById('list');
  window.events = { ends: [], tops: [], selects: [] };
  list.addEventListener('knx-list-end', function (e) { events.ends.push(e.detail.length); });
  list.addEventListener('knx-list-top', function (e) { events.tops.push(e.detail.atTop); });
  list.addEventListener('knx-row-select', function (e) { events.selects.push(e.detail.key); });
  list.keyOf = function (item) { return item.id; };
  list.renderRow = function (item) { return 'Row ' + item.id; };
  window.make = function (from, n) { var a = []; for (var i = 0; i < n; i++) a.push({ id: from + i }); return a; };
  list.items = make(0, 10000);
  /** The rows the eye sees: those whose box is inside the list. */
  window.inSight = function () { var r = list.getBoundingClientRect(); return Array.from(list.querySelectorAll('.knx-vlist-row')).filter(function (x) { var b = x.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map(function (x) { return x.textContent.trim(); }); };
</script></body></html>`);

let failures = 0;
const check = (label, ok, actual) => { if (!ok) failures++; console.log((ok ? 'ok   ' : 'FAIL ') + label + (!ok && actual !== undefined ? '   ' + JSON.stringify(actual) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    await withPage(path.join(dir, 'index.html'), async ({ js, send }) => {
        await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 600, deviceScaleFactor: 1, mobile: false });
        await wait(600);
        const wheel = async (deltaY, times) => { for (let i = 0; i < times; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 250, y: 200, deltaX: 0, deltaY }); await wait(30); } await wait(150); };
        const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await wait(150); };
        const key = async (k, code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code }); await wait(120); };

        // ---- ten thousand rows, a few in the page
        check('10,000 rows: the list is as tall as all of them (320,000 px)', (await js('list.querySelector(".knx-vlist-space").style.height')) === '320000px');
        const first = await js('list.renderedCount');
        check('but only the rows in sight and a few around them are in the page (' + first + ')', first > 12 && first < 40, first);
        check('the rows in sight are 0 to 11', JSON.stringify((await js('inSight()')).slice(0, 2)) === '["Row 0","Row 1"]' && (await js('inSight()')).length >= 12);

        // ---- the real mouse wheel
        await wheel(1000, 20);
        const top = await js('list.scrollTop');
        const sight = await js('inSight()');
        const expected = 'Row ' + Math.ceil(top / 32);
        check('scrolled with the wheel to ' + top + ' px: the first row in sight is ' + expected, sight[0] === expected, [top, sight.slice(0, 3)]);
        check('still only a few rows in the page', (await js('list.renderedCount')) < 40, await js('list.renderedCount'));
        check('it told once that it left its top', JSON.stringify(await js('events.tops')) === '[false]', await js('events.tops'));

        // ---- the end asks for more, once; more rows come, and it can ask again
        await js('list.scrollTop = list.scrollHeight; 1');
        await wait(300);
        await wheel(200, 3);
        check('the end in sight asks for more once (for 10,000 rows)', JSON.stringify(await js('events.ends')) === '[10000]', await js('events.ends'));
        await js('list.items = list.items.concat(make(10000, 1000)); 1');
        await wait(200);
        await js('list.scrollTop = list.scrollHeight; 1');
        await wait(300);
        check('after 1,000 more, the new end asks again', JSON.stringify(await js('events.ends')) === '[10000,11000]', await js('events.ends'));

        // ---- rows added above: the rows in sight stay where they are
        await js('list.scrollTop = 32 * 5000; 1');
        await wait(300);
        const before = await js('inSight()');
        await js('list.items = make(-50, 50).concat(list.items); 1');
        await wait(300);
        const after = await js('inSight()');
        check('50 newer rows added on top: the rows in sight do not move', JSON.stringify(before) === JSON.stringify(after), [before.slice(0, 2), after.slice(0, 2)]);

        // ---- a click and the keys
        await js('list.scrollTop = 0; 1');
        await wait(300);
        check('back at its top it says so', (await js('events.tops')).slice(-1)[0] === true, await js('events.tops'));
        await click(100, 32 * 2 + 10);
        check('a click on a row chooses it (its key)', JSON.stringify(await js('events.selects')) === '[-48]', await js('events.selects'));
        for (let i = 0; i < 15; i++) await key('ArrowDown', 40);
        const chosen = await js('events.selects.slice(-1)[0]');
        check('15 times the down arrow: the row 15 further is chosen, and scrolled into sight', chosen === -33 && (await js('inSight()')).indexOf('Row -33') !== -1, [chosen, await js('inSight()')]);
        check('the chosen row is marked', (await js('list.querySelector(".knx-vlist-row.knx-on").textContent.trim()')) === 'Row -33');
        await key('End', 35);
        check('End goes to the last row', (await js('events.selects.slice(-1)[0]')) === 10999 && (await js('inSight()')).slice(-1)[0] === 'Row 10999', await js('inSight()'));

        // ---- a hundred thousand
        const started = await js('performance.now()');
        // (a host jumps after the new rows are made: before, the browser holds the scroll to the height of the old list)
        await js('list.items = make(0, 100000); list.updateComplete.then(function(){ list.scrollTop = 32 * 70000; }); 1');
        await wait(300);
        const took = Math.round((await js('performance.now()')) - started);
        check('100,000 rows: still a few dozen in the page, the right ones (' + took + ' ms with the wait)', (await js('list.renderedCount')) < 40 && (await js('inSight()'))[0] === 'Row 70000', [await js('list.renderedCount'), (await js('inSight()'))[0]]);
    });
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(failures ? '\n' + failures + ' FAILED' : '\nALL OK');
    if (failures) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
