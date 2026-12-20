'use strict';

// Browser tests for <knx-menu> across all 4 variants: cascading, tree, rich, columns.
//   node test/menu.test.js

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const DASHBOARD = path.resolve(__dirname, '..', '..', 'node-red-nexa-dashboard');
const cdp = path.join(DASHBOARD, 'sdk', 'testkit', 'cdp.js');
if (!fs.existsSync(cdp)) { console.log('SKIP: the CDP testkit of the Nexa dashboard is not next to this package'); process.exit(0); }
const { withPage } = require(cdp);

execFileSync(process.execPath, [path.join(__dirname, '..', 'build.js')], { stdio: 'ignore' });
const tmpRoot = path.join(__dirname, '..', '.tmp-menu-test');
fs.mkdirSync(tmpRoot, { recursive: true });
const dir = fs.mkdtempSync(path.join(tmpRoot, 'run-'));
fs.copyFileSync(path.join(__dirname, '..', 'dist', 'kit.bundle.js'), path.join(dir, 'kit.bundle.js'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"><title>knx-menu test</title></head><body style="background:var(--knx-bg);margin:24px"><div id="host" class="knx-kit"></div><script src="kit.bundle.js"></script></body></html>');

let failures = 0;
const check = (label, ok, actual) => { if (!ok) failures++; console.log((ok ? 'ok   ' : 'FAIL ') + label + (!ok && actual !== undefined ? '   ' + JSON.stringify(actual) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SAMPLE_ITEMS = [
    { id: 'new', label: 'New Screen', description: 'Blank canvas or template', icon: 'fa fa-plus', shortcut: 'Ctrl+N' },
    { id: 'dup', label: 'Duplicate', description: 'Clone current screen', icon: 'fa fa-clone', shortcut: 'Ctrl+D' },
    { type: 'separator' },
    {
        id: 'export', label: 'Export', description: 'CSV, Excel, PDF or ZIP', icon: 'fa fa-share-square-o', badge: '4',
        children: [
            { type: 'group', label: 'Export Target' },
            {
                id: 'format', label: 'Data Format', description: 'CSV, XLSX, JSON', icon: 'fa fa-table',
                children: [
                    { id: 'csv', label: 'CSV (UTF-8)', icon: 'fa fa-file-text-o' },
                    { id: 'xlsx', label: 'Excel (.xlsx)', icon: 'fa fa-file-excel-o' },
                    { id: 'json', label: 'JSON (Pretty)', icon: 'fa fa-code' }
                ]
            },
            { id: 'pdf', label: 'Print / PDF', description: 'A4 landscape snapshot', icon: 'fa fa-file-pdf-o', shortcut: 'Ctrl+P' },
            { id: 'zip', label: 'Standalone ZIP', description: 'HTML + runtime bundle', icon: 'fa fa-archive' }
        ]
    },
    { id: 'revert', label: 'Revert Changes', icon: 'fa fa-history', disabled: true },
    { type: 'separator' },
    { id: 'del', label: 'Delete Screen', description: 'Remove permanently', icon: 'fa fa-trash-o', danger: true, footer: true, shortcut: 'Del' }
];

(async () => {
    try {
        const ran = await withPage(path.join(dir, 'index.html'), async ({ js, key, logs }) => {
            await wait(300);
            check('knx-menu is registered on customElements and KnxKit', await js('!!customElements.get("knx-menu") && typeof KnxKit.KnxMenu === "function"'));

            await js(`window.__ITEMS = ${JSON.stringify(SAMPLE_ITEMS)}; window.__events = []; 1`);

            // 1. Cascading variant: click open -> 3-level nested flyout -> select leaf -> closes & fires knx-select + knx-change
            await js(`(function(){
                var m = document.createElement("knx-menu");
                m.id = "m1"; m.variant = "cascading"; m.label = "Actions"; m.icon = "fa fa-bars";
                m.items = window.__ITEMS;
                m.addEventListener("knx-select", function(e){ window.__events.push({ type: "select", id: e.detail.id, path: e.detail.path.map(function(x){ return x.id; }) }); });
                m.addEventListener("knx-change", function(e){ window.__events.push({ type: "change", value: e.detail.value }); });
                document.getElementById("host").appendChild(m);
                return 1;
            })()`);
            await wait(120);
            check('cascading starts closed', await js('!document.getElementById("m1").open && !document.querySelector("#m1 .knx-menu-popover")'));

            await js('document.querySelector("#m1 .knx-menu-trigger").click(); 1');
            await wait(100);
            check('clicking trigger opens cascading popover (level 0)', await js('document.getElementById("m1").open && document.querySelectorAll("#m1 [data-depth]").length === 1'));

            // Open level 1 (export) -> level 2 (format) -> click csv
            await js('document.querySelector("#m1 [data-id=export]").click(); 1');
            await wait(100);
            check('clicking branch opens level 1 submenu', await js('document.querySelectorAll("#m1 [data-depth]").length === 2 && !!document.querySelector("#m1 [data-id=format]")'));

            await js('document.querySelector("#m1 [data-id=format]").click(); 1');
            await wait(100);
            check('clicking nested branch opens level 2 submenu (3 levels deep)', await js('document.querySelectorAll("#m1 [data-depth]").length === 3 && !!document.querySelector("#m1 [data-id=csv]")'));

            await js('document.querySelector("#m1 [data-id=csv]").click(); 1');
            await wait(100);
            const ev1 = await js('JSON.stringify(window.__events)');
            check('selecting 3rd-level leaf emits knx-select with full path & knx-change and closes menu',
                await js('!document.getElementById("m1").open && document.getElementById("m1").value === "csv"') &&
                /"id":"csv"/.test(ev1) && /"path":\["export","format","csv"\]/.test(ev1) && /"type":"change","value":"csv"/.test(ev1),
                ev1);

            // Disabled item does not fire
            await js('window.__events = []; document.getElementById("m1").show(); 1');
            await wait(80);
            await js('document.querySelector("#m1 [data-id=revert]").click(); 1');
            await wait(80);
            check('disabled item cannot be selected', await js('window.__events.length === 0 && document.getElementById("m1").open'));

            // Escape closes menu
            await key('Escape');
            await wait(80);
            check('Escape closes cascading menu', await js('!document.getElementById("m1").open'));

            // 2. Tree variant: expand inline, filter search, footer item
            await js(`(function(){
                var m = document.createElement("knx-menu");
                m.id = "m3"; m.variant = "tree"; m.label = "Tree Menu"; m.icon = "fa fa-sitemap";
                m.items = window.__ITEMS;
                m.addEventListener("knx-select", function(e){ window.__events.push(e.detail.id); });
                document.getElementById("host").appendChild(m);
                m.show();
                return 1;
            })()`);
            await wait(120);
            check('tree variant renders search input and pinned footer', await js('!!document.querySelector("#m3 .knx-menu-search input") && !!document.querySelector("#m3 .knx-menu-tree-foot [data-id=del]")'));

            await js('document.querySelector("#m3 [data-id=export]").click(); 1');
            await wait(80);
            await js('document.querySelector("#m3 [data-id=format]").click(); 1');
            await wait(80);
            check('tree expands nested branches inline with children containers', await js('document.querySelectorAll("#m3 .knx-menu-tree-children").length === 2 && !!document.querySelector("#m3 [data-id=xlsx]")'));

            // Filter search auto-expands matching deep leaf
            await js('(function(){ var i = document.querySelector("#m3 .knx-menu-search input"); i.value = "json"; i.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()');
            await wait(100);
            check('tree search filters and auto-reveals deep matching leaf', await js('!!document.querySelector("#m3 [data-id=json]") && !document.querySelector("#m3 [data-id=new]")'));
            await js('document.querySelector("#m3 [data-id=json]").click(); 1');
            await wait(80);
            check('tree leaf selection fires knx-select and closes', await js('!document.getElementById("m3").open && document.getElementById("m3").value === "json"'));

            // 3. Rich variant: icon tiles, descriptions, cascading 3 levels
            await js(`(function(){
                var m = document.createElement("knx-menu");
                m.id = "m4"; m.variant = "rich"; m.buttonVariant = "primary"; m.label = "Quick Actions"; m.icon = "fa fa-bolt";
                m.items = window.__ITEMS;
                document.getElementById("host").appendChild(m);
                m.show();
                return 1;
            })()`);
            await wait(100);
            check('rich variant renders icon tiles, descriptions, and primary trigger', await js('document.querySelector("#m4 .knx-menu-trigger").classList.contains("knx-primary") && document.querySelectorAll("#m4 .knx-menu-rich-ico").length >= 3 && document.querySelectorAll("#m4 .knx-menu-rich-desc").length >= 3'));
            await js('document.querySelector("#m4 [data-id=export]").click(); 1');
            await wait(80);
            await js('document.querySelector("#m4 [data-id=format]").click(); 1');
            await wait(80);
            check('rich variant cascades to level 3', await js('document.querySelectorAll("#m4 .knx-menu-rich-panel").length === 3'));
            await js('document.getElementById("m4").close(); 1');

            // 4. Columns (Miller) variant: dynamic columns + breadcrumb + keyboard navigation
            await js(`(function(){
                var m = document.createElement("knx-menu");
                m.id = "m5"; m.variant = "columns"; m.label = "Navigate"; m.icon = "fa fa-columns";
                m.items = window.__ITEMS;
                m.addEventListener("knx-select", function(e){ window.__colPicked = e.detail.path.map(function(x){ return x.id; }).join(">"); });
                document.getElementById("host").appendChild(m);
                m.show();
                return 1;
            })()`);
            await wait(100);
            check('columns variant starts with 1 column', await js('document.querySelectorAll("#m5 .knx-menu-col").length === 1'));
            await js('document.querySelector("#m5 [data-id=export]").click(); 1');
            await wait(80);
            await js('document.querySelector("#m5 [data-id=format]").click(); 1');
            await wait(80);
            check('columns expands to 3 columns inside one unified card with breadcrumb', await js('document.querySelectorAll("#m5 .knx-menu-col").length === 3 && /Export/.test(document.querySelector("#m5 .knx-menu-cols-bar").textContent) && /Data Format/.test(document.querySelector("#m5 .knx-menu-cols-bar").textContent)'));
            await js('document.querySelector("#m5 [data-id=xlsx]").click(); 1');
            await wait(80);
            check('columns leaf click reports full path and closes', await js('window.__colPicked === "export>format>xlsx" && !document.getElementById("m5").open'), await js('window.__colPicked'));

            // Click outside closes menu
            await js('document.getElementById("m5").show(); 1');
            await wait(80);
            await js('document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true })); 1');
            await wait(80);
            check('clicking outside closes open menu', await js('!document.getElementById("m5").open'));

            // Dark mode tokens apply
            await js('document.documentElement.setAttribute("data-theme", "dark"); document.getElementById("m1").show(); 1');
            await wait(100);
            const darkBg = await js('getComputedStyle(document.querySelector("#m1 .knx-menu-panel")).backgroundColor');
            check('dark theme updates menu panel surface token (Carbon layer 01)', darkBg === 'rgb(38, 38, 38)', darkBg);

            check('zero browser console errors', logs.length === 0, logs);
        }, { ready: "document.readyState === 'complete'" });

        if (ran === null) process.exit(0);
    } finally {
        try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (e) { /* best effort */ }
    }
    if (failures > 0) { console.log('\n' + failures + ' failure(s)'); process.exit(1); }
    console.log('\nALL OK');
})();
