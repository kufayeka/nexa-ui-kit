'use strict';

// knx-tree with many rows and with children loaded on demand, in a real browser with the real mouse wheel and clicks: ten thousand rows keep a few dozen in the page, the right ones;
// the guides of the levels, a caret, a click, a rename and a drag still work; a lazy row shows "Loading..." and then its children; a small tree is not virtual.
//   node test/tree-virtual.test.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const DASHBOARD = path.resolve(__dirname, '..', '..', 'node-red-nexa-dashboard');
const { withPage } = require(path.join(DASHBOARD, 'sdk', 'testkit', 'cdp.js'));

execFileSync(process.execPath, [path.join(__dirname, '..', 'build.js')], { stdio: 'ignore' });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-tree-'));
fs.copyFileSync(path.join(__dirname, '..', 'dist', 'kit.bundle.js'), path.join(dir, 'kit.bundle.js'));
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:var(--knx-bg)">
<div id="box" class="knx-kit" style="height:400px;width:500px;overflow:auto"><knx-tree id="tree"></knx-tree></div>
<knx-tree id="own" class="knx-kit" style="display:block;height:300px;width:400px;overflow:auto"></knx-tree>
<div id="small" class="knx-kit" style="height:300px;width:400px;overflow:auto"><knx-tree id="little"></knx-tree></div>
<script src="kit.bundle.js"></script>
<script>
  var tree = document.getElementById('tree'), box = document.getElementById('box');
  window.events = { selects: [], renames: [], moves: [], loads: [] };
  tree.addEventListener('knx-tree-select', function (e) { events.selects.push(e.detail.id); });
  tree.addEventListener('knx-tree-rename', function (e) { events.renames.push(e.detail); });
  tree.addEventListener('knx-tree-move', function (e) { events.moves.push(e.detail); });
  tree.addEventListener('knx-tree-load', function (e) { events.loads.push(e.detail.id); });
  // 100 folders of 100 rows: 10,100 rows; and two lazy folders, one loaded by loadChildren and one by the host
  window.build = function () {
    var nodes = [];
    for (var f = 0; f < 100; f++) {
      var kids = [];
      for (var i = 0; i < 100; i++) kids.push({ id: 'r' + f + '-' + i, label: 'row ' + f + '-' + i, icon: 'fa fa-file-o' });
      nodes.push({ id: 'f' + f, label: 'folder ' + f, icon: 'fa fa-folder', container: true, children: kids });
    }
    nodes.push({ id: 'lazy', label: 'lazy folder', icon: 'fa fa-folder', container: true, lazy: true });
    nodes.push({ id: 'host', label: 'host folder', icon: 'fa fa-folder', container: true, lazy: true });
    return nodes;
  };
  window.loadCalls = 0;
  tree.loadChildren = function (node) {
    if (node.id !== 'lazy') return null;
    loadCalls++;
    return new Promise(function (resolve) { setTimeout(function () { var a = []; for (var i = 0; i < 5000; i++) a.push({ id: 'z' + i, label: 'loaded ' + i }); resolve(a); }, 400); });
  };
  tree.nodes = build();
  // a tree that scrolls itself (as the tree of a tree panel does), not inside a parent that scrolls
  var own = document.getElementById('own');
  own.nodes = build().slice(0, 50);
  var little = document.getElementById('little');
  little.nodes = [{ id: 'a', label: 'a', children: [{ id: 'a1', label: 'a1' }, { id: 'a2', label: 'a2' }] }, { id: 'b', label: 'b' }];
  window.inSight = function () { var r = box.getBoundingClientRect(); return Array.from(tree.querySelectorAll('.knx-tree-row')).filter(function (x) { var b = x.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map(function (x) { return x.textContent.replace(/\\s+/g, ' ').trim(); }); };
  window.centreOfRow = function (label) { var row = Array.from(tree.querySelectorAll('.knx-tree-row')).find(function (x) { var l = x.querySelector('.knx-tree-label'); return l && l.textContent.trim() === label; }); if (!row) return null; var r = row.getBoundingClientRect(); return { x: Math.round(r.x + 120), y: Math.round(r.y + r.height / 2), caretX: Math.round(row.querySelector('.knx-tree-caret').getBoundingClientRect().x + 5), labelX: Math.round(row.querySelector('.knx-tree-label').getBoundingClientRect().x + 10) }; };
</script></body></html>`);

let failures = 0;
const check = (label, ok, actual) => { if (!ok) failures++; console.log((ok ? 'ok   ' : 'FAIL ') + label + (!ok && actual !== undefined ? '   ' + JSON.stringify(actual) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    await withPage(path.join(dir, 'index.html'), async ({ js, send }) => {
        await send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 900, deviceScaleFactor: 1, mobile: false });
        await wait(700);
        const wheel = async (deltaY, times) => { for (let i = 0; i < times; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 250, y: 200, deltaX: 0, deltaY }); await wait(30); } await wait(200); };
        const click = async (x, y, count) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: count || 1 }); await wait(200); };

        // ---- ten thousand rows
        check('10,102 rows showing: the tree is virtual, as tall as all of them', (await js('!!tree.querySelector(".knx-tree-virtual")')) && Math.abs((await js('tree.getBoundingClientRect().height')) - 10102 * 24) < 30, await js('tree.getBoundingClientRect().height'));
        const count = await js('tree.renderedCount');
        check('only the rows in sight and a few more are in the page (' + count + ')', count > 15 && count < 50, count);
        await wheel(1200, 30);
        const top = await js('box.scrollTop');
        const first = (await js('inSight()'))[0];
        const at = Math.ceil(top / 24);
        const want = at % 101 === 0 ? 'folder ' + (at / 101) : 'row ' + Math.floor(at / 101) + '-' + (at % 101 - 1);
        check('scrolled with the wheel to ' + top + ' px: the first row in sight is ' + want, first === want, [top, (await js('inSight()')).slice(0, 2)]);
        check('still a few dozen rows in the page', (await js('tree.renderedCount')) < 50);
        check('a row of a folder draws the dotted guide of its level', await js('(function(){ var r = Array.from(tree.querySelectorAll(".knx-tree-row")).find(function(x){ return /row /.test(x.textContent); }); return !!r && r.querySelectorAll(".knx-tree-guide").length === 1; })()'));

        // ---- a click, a caret, a rename, a drag
        const target = (await js('inSight()')).find((t) => /^row /.test(t));
        const p = await js('centreOfRow(' + JSON.stringify(target) + ')');
        await click(p.x, p.y);
        check('a click selects the row (' + target + ')', (await js('events.selects.slice(-1)[0]')) === 'r' + target.slice(4) && (await js('!!tree.querySelector(".knx-tree-row.knx-on")')));
        await click(p.labelX, p.y, 1); await click(p.labelX, p.y, 2);
        await js('(function(){ var i = tree.querySelector(".knx-tree-rename"); if (i) { i.value = "renamed"; i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); } return 1; })()');
        await wait(200);
        check('a double click on its label renames it', JSON.stringify(await js('events.renames.slice(-1)[0]')) === JSON.stringify({ id: 'r' + target.slice(4), name: 'renamed' }), await js('events.renames'));
        const moved = await js(`(function(){
            var rows = Array.from(tree.querySelectorAll('.knx-tree-row')).filter(function(x){ return /^row /.test(x.textContent.trim()); });
            var a = rows[0], b = rows[3]; var dt = new DataTransfer();
            a.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
            var r = b.getBoundingClientRect();
            b.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: r.bottom - 2 }));
            b.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientY: r.bottom - 2 }));
            return [a.dataset.id, b.dataset.id]; })()`);
        await wait(200);
        const move = await js('events.moves.slice(-1)[0]');
        check('a row dragged under another is a move', move && move.id === moved[0] && move.targetId === moved[1] && move.position === 'after', move);
        const folderRow = (await js('inSight()')).find((t) => /^folder /.test(t)) || null;
        await js('box.scrollTop = 0; 1'); await wait(300);
        const f0 = await js('centreOfRow("folder 0")');
        await click(f0.caretX, f0.y);
        check('a click on the caret of folder 0 closes it: 100 rows fewer', Math.abs((await js('tree.getBoundingClientRect().height')) - 10002 * 24) < 30 && (await js('inSight()'))[1] === 'folder 1', [await js('tree.getBoundingClientRect().height'), (await js('inSight()')).slice(0, 2), folderRow]);

        // ---- children loaded on demand
        await js('box.scrollTop = box.scrollHeight; 1'); await wait(300);
        const lazy = await js('centreOfRow("lazy folder")');
        check('a lazy folder has a caret before its children are there', await js('(function(){ var r = Array.from(tree.querySelectorAll(".knx-tree-row")).find(function(x){ return /lazy folder/.test(x.textContent); }); return !!r.querySelector(".knx-tree-caret .fa-caret-right"); })()'));
        await click(lazy.caretX, lazy.y);
        check('opened, it shows "Loading..." while its children come', /Loading/.test(await js('tree.textContent')));
        await wait(700);
        check('then its 5,000 children, made only where they are in sight', (await js('tree.renderedCount')) < 50 && Math.abs((await js('tree.getBoundingClientRect().height')) - (10002 + 5000) * 24) < 30, [await js('tree.renderedCount'), await js('tree.getBoundingClientRect().height')]);
        await click(lazy.caretX, lazy.y); await click(lazy.caretX, lazy.y);
        check('closed and opened again it does not load again', (await js('loadCalls')) === 1, await js('loadCalls'));
        await js('box.scrollTop = box.scrollHeight; 1'); await wait(300);
        const host = await js('centreOfRow("host folder")');
        await click(host.caretX, host.y);
        check('without loadChildren the host is asked (knx-tree-load)', JSON.stringify(await js('events.loads')) === '["host"]', await js('events.loads'));

        // ---- a tree that scrolls itself
        const ownBox = await js('(function(){ var r = own.getBoundingClientRect(); return { x: Math.round(r.x + 150), y: Math.round(r.y + 150) }; })()');
        check('a tree that scrolls itself is virtual too', (await js('!!own.querySelector(".knx-tree-virtual")')) && (await js('own.renderedCount')) < 50, await js('own.renderedCount'));
        for (let i = 0; i < 10; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: ownBox.x, y: ownBox.y, deltaX: 0, deltaY: 800 }); await wait(30); }
        await wait(300);
        const ownSight = await js('(function(){ var r = own.getBoundingClientRect(); var rows = Array.from(own.querySelectorAll(".knx-tree-row")).filter(function(x){ var b = x.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }); return { top: own.scrollTop, first: rows.length ? rows[0].textContent.replace(/\s+/g, " ").trim() : null, n: rows.length }; })()');
        const ownAt = Math.ceil(ownSight.top / 24);
        const ownWant = ownAt % 101 === 0 ? 'folder ' + (ownAt / 101) : 'row ' + Math.floor(ownAt / 101) + '-' + (ownAt % 101 - 1);
        check('scrolled with the wheel inside it, the rows in sight are the right ones (' + ownWant + ')', ownSight.n >= 10 && ownSight.first === ownWant, ownSight);

        // ---- scrolling to a row; a small tree
        await js('tree.scrollToRow("r87-50"); 1'); await wait(400);
        check('scrollToRow brings a far row into sight', (await js('inSight()')).indexOf('row 87-50') !== -1, (await js('inSight()')).slice(0, 3));
        check('a small tree is not virtual: rows inside their parents, as before', !(await js('!!document.getElementById("little").querySelector(".knx-tree-virtual")')) && (await js('document.getElementById("little").querySelectorAll(".knx-tree-children .knx-tree-row").length')) === 2);
    });
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(failures ? '\n' + failures + ' FAILED' : '\nALL OK');
    if (failures) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
