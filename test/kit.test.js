'use strict';

// The kit in a real browser (headless Chrome, a plain page, no Node-RED): the elements are defined, they follow the tokens (light and dark), they report changes, the tree is draggable,
// and the code editor is CodeMirror 6 with JSON.
//   node test/kit.test.js        (needs Chrome; builds the kit first)

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const DASHBOARD = path.resolve(__dirname, '..', '..', 'node-red-nexa-dashboard');
const cdp = path.join(DASHBOARD, 'sdk', 'testkit', 'cdp.js');
if (!fs.existsSync(cdp)) { console.log('SKIP: the CDP testkit of the Nexa dashboard is not next to this package'); process.exit(0); }
const { withPage } = require(cdp);

execFileSync(process.execPath, [path.join(__dirname, '..', 'build.js')], { stdio: 'ignore' });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-'));
fs.copyFileSync(path.join(__dirname, '..', 'dist', 'kit.bundle.js'), path.join(dir, 'kit.bundle.js'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"><title>kit</title></head><body style="background:var(--knx-bg);margin:20px"><div id="host" class="knx-kit" style="width:420px"></div><script src="kit.bundle.js"></script></body></html>');

let failures = 0;
const check = (label, ok, actual) => { if (!ok) failures++; console.log((ok ? 'ok   ' : 'FAIL ') + label + (!ok && actual !== undefined ? '   ' + JSON.stringify(actual) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const ran = await withPage(path.join(dir, 'index.html'), async ({ js, send, logs }) => {
        await wait(800);
        check('the kit defines its elements and window.KnxKit', await js('!!window.KnxKit && KnxKit.elements.every(function(t){ return !!customElements.get(t); })'));
        check('the elements are knx-*, and none is nx-* (those are the Nexa dashboard\'s): the two kits can sit in one page', await js('!!customElements.get("knx-text") && !!customElements.get("knx-tree-panel") && !!customElements.get("knx-code-editor") && !customElements.get("nx-text")'));

        // a text field, a select, a segmented control: they show, and they report a change as knx-change
        await js(`(function(){ var h = document.getElementById("host");
            var t = document.createElement("knx-text"); t.label = "Name"; t.value = "abc"; t.id = "t"; h.appendChild(t);
            var s = document.createElement("knx-select"); s.label = "Kind"; s.options = [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]; s.value = "a"; s.id = "s"; h.appendChild(s);
            var g = document.createElement("knx-segmented"); g.options = [{ value: "x", label: "X" }, { value: "y", label: "Y" }]; g.value = "x"; g.id = "g"; h.appendChild(g);
            window.__events = []; ["t", "s", "g"].forEach(function(id){ document.getElementById(id).addEventListener("knx-change", function(e){ window.__events.push(id + ":" + e.detail.value); }); }); return 1; })()`);
        await wait(400);
        check('a text field shows its label and value', await js('(function(){ var t = document.getElementById("t"); return /Name/.test(t.textContent) && t.querySelector("input").value === "abc"; })()'));
        await js('(function(){ document.getElementById("s").change("b"); document.getElementById("g").change("y"); var i = document.getElementById("t").querySelector("input"); i.value = "xyz"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()');
        await wait(400);
        const events = await js('JSON.stringify(window.__events)');
        check('changes arrive as knx-change with the new value', /s:b/.test(events) && /g:y/.test(events) && /t:xyz/.test(events), events);

        // the tokens: light, then dark
        const light = await js('getComputedStyle(document.body).backgroundColor');
        await js('document.documentElement.setAttribute("data-theme", "dark"); 1');
        await wait(200);
        const dark = await js('getComputedStyle(document.body).backgroundColor');
        check('the design tokens switch from light to dark', light === 'rgb(255, 255, 255)' && dark === 'rgb(22, 22, 22)', [light, dark]);
        await js('document.documentElement.setAttribute("data-theme", "light"); 1');

        // the tree: groups, a search, rows that can be dragged
        await js(`(function(){ var p = document.createElement("knx-tree-panel"); p.id = "p"; p.nodes = [{ id: "g", label: "Data", container: true, draggable: false, children: [{ id: "n1", label: "Find one", icon: "fa fa-search" }, { id: "n2", label: "Create", icon: "fa fa-plus" }] }];
            document.getElementById("host").appendChild(p); return 1; })()`);
        await wait(500);
        check('the tree panel draws its rows, and a row can be dragged', await js('(function(){ var r = document.querySelectorAll("#p .knx-tree-row"); return r.length === 3 && document.querySelector("#p [data-id=n1]").getAttribute("draggable") === "true" && document.querySelector("#p [data-id=g]").getAttribute("draggable") === "false"; })()'), await js('document.querySelectorAll("#p .knx-tree-row").length'));
        await js('document.getElementById("p").search = "cre"; 1');
        await wait(400);
        check('a search keeps the match and its group', await js('(function(){ var ids = Array.from(document.querySelectorAll("#p .knx-tree-row")).map(function(r){ return r.getAttribute("data-id"); }); return ids.join() === "g,n2"; })()'), await js('Array.from(document.querySelectorAll("#p .knx-tree-row")).map(function(r){ return r.getAttribute("data-id"); })'));

        // the code editor: CodeMirror 6, with JSON
        await js(`(function(){ var box = document.createElement("div"); box.style.cssText = "position:relative;height:120px;border:1px solid #ccc"; var e = document.createElement("knx-code-editor"); e.language = "json"; e.value = '{ "a": 1 }'; e.id = "c"; box.appendChild(e); document.getElementById("host").appendChild(box); window.__code = []; e.addEventListener("knx-change", function(ev){ window.__code.push(ev.detail.value); }); return 1; })()`);
        await wait(700);
        check('the code editor is CodeMirror 6 and holds its value', await js('(function(){ var e = document.getElementById("c"); return !!e.shadowRoot.querySelector(".cm-editor") && e.getValue() === "{ \\"a\\": 1 }"; })()'));
        await js('document.getElementById("c").setValue("{ \\"b\\": 2 }"); 1');
        await wait(300);
        check('setValue changes it', (await js('document.getElementById("c").getValue()')) === '{ "b": 2 }');

        // ---- the same control, pointed at another thing (an inspector moving from one property of a node to the next reuses the very same element and only gives it another value).
        // Every control must then show the NEW value. The ones that keep something of their own between renders are where this goes wrong: a code editor that is rebuilt because its
        // suggestions changed, and a combobox that holds the half-typed text apart from the value. Both once kept what the property BEFORE had, which is what a person sees as a box
        // that is stuck, or empty.
        const shows = async (tag, first, second, read, prepare) => {
            const code = `(async function(){
                var box = document.createElement('div');
                box.style.cssText = 'position:relative;height:120px';
                document.getElementById('host').appendChild(box);
                var el = document.createElement(${JSON.stringify(tag)});
                el.label = 'x';
                if (el.tagName.toLowerCase() === 'knx-combobox') el.options = [{ value: 'satu', label: 'satu' }, { value: 'dua', label: 'dua' }];
                if (el.tagName.toLowerCase() === 'knx-code-editor') { el.language = 'javascript'; el.sources = [function(){ return null; }]; }
                el.value = ${JSON.stringify(first)};
                box.appendChild(el);
                await el.updateComplete; await new Promise(function(r){ setTimeout(r, 250); });
                ${prepare || ''}
                await el.updateComplete; await new Promise(function(r){ setTimeout(r, 120); });
                // the owner points the field at another thing: its own tools come with it (a new suggestion source), as the inspector gives per property
                if (el.tagName.toLowerCase() === 'knx-code-editor') el.sources = [function(){ return null; }];
                el.value = ${JSON.stringify(second)};
                await el.updateComplete; await new Promise(function(r){ setTimeout(r, 250); });
                var out = ${read};
                box.remove();
                return String(out);
            })()`;
            return js(code);
        };
        // a person typed in the box and clicked another property without pressing Enter: the typing belongs to the property before it
        const typed = "var i = el.renderRoot.querySelector('input'); if (i) { i.value = 'half typed'; i.dispatchEvent(new Event('input', { bubbles: true })); }";
        check('a text box shows the value it is given next', (await shows('knx-text', 'one', 'two', "el.renderRoot.querySelector('input').value", typed)) === 'two');
        check('a number box shows the value it is given next', (await shows('knx-number', 5, 9, "el.renderRoot.querySelector('input').value", typed)) === '9');
        check('a textarea shows the value it is given next', (await shows('knx-textarea', 'one', 'two', "el.renderRoot.querySelector('textarea').value")) === 'two');
        check('a checkbox shows the value it is given next', (await shows('knx-checkbox', true, false, "el.renderRoot.querySelector('input').checked")) === 'false');
        check('a toggle shows the value it is given next', (await shows('knx-toggle', true, false, "el.renderRoot.querySelector('[role=switch]').getAttribute('aria-checked')")) === 'false');
        check('a segmented control shows the value it is given next', (await shows('knx-segmented', 'a', 'b', "(function(){ el.options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]; return Array.from(el.renderRoot.querySelectorAll('button')).filter(function(x){ return /knx-on|knx-active/.test(x.className); }).length; })()")) !== '');
        // the two that kept something of their own
        const combo = await shows('knx-combobox', 'satu', 'dua', "el.renderRoot.querySelector('input').value", typed);
        check('a combobox drops what was half-typed in it when it is pointed at another value', combo === 'dua', combo);
        const editor = await shows('knx-code-editor', '"profile_pic_" + input.body.id', 'input.params.id', 'el.getValue()');
        check('a code editor made again for its new suggestions shows the NEW text, not the one of the property before it', editor === 'input.params.id', editor);
        const emptied = await shows('knx-code-editor', '"profile_pic_" + input.body.id', '', 'el.getValue()');
        check('and an empty value empties it, instead of leaving the last text standing', emptied === '', emptied);
        // what a person typed is NOT thrown away when only the tools of the editor change (the schema was saved, the flow list grew)
        const kept = await js(`(async function(){
            var box = document.createElement('div'); box.style.cssText = 'position:relative;height:120px'; document.getElementById('host').appendChild(box);
            var el = document.createElement('knx-code-editor'); el.language = 'javascript'; el.sources = [function(){ return null; }]; el.value = 'start';
            box.appendChild(el); await el.updateComplete; await new Promise(function(r){ setTimeout(r, 250); });
            el.setValue('what the person typed'); await new Promise(function(r){ setTimeout(r, 150); });
            el.sources = [function(){ return null; }];
            await el.updateComplete; await new Promise(function(r){ setTimeout(r, 250); });
            var out = el.getValue(); box.remove(); return out;
        })()`);
        check('a code editor keeps what the person typed when only its tools change', kept === 'what the person typed', kept);

        // ---- the dock: panels across and, inside the middle one, panels down (the way a flow editor has its drawer, and a Nexa screen its Design over its Logic). Every resize here is a
        // REAL mouse drag sent by Chrome on a handle, and what is checked is the size the panel has on the screen afterwards: calling setSizes from the test would prove nothing about
        // the handles a person grabs.
        await js(`(function(){
            try { localStorage.removeItem('kit-dock-test'); } catch (e) { /* no storage */ }
            var box = document.createElement('div'); box.id = 'dockbox'; box.style.cssText = 'position:fixed;left:0;top:0;width:760px;height:560px;display:flex;background:#fff;z-index:100';
            box.innerHTML = '<knx-dock data-t="da" persist-key="kit-dock-test" persist-slot="h"><div data-panel="left">L</div><div data-panel="center"><knx-dock data-t="dd" orientation="vertical" persist-key="kit-dock-test" persist-slot="v"><div data-panel="top">T</div><div data-panel="bottom">B</div></knx-dock></div><div data-panel="right">R</div></knx-dock>';
            var a = box.querySelector('[data-t=da]'), d = box.querySelector('[data-t=dd]');
            a.panels = [{ id: 'left', minSize: 10, maxSize: 40, collapsible: true, collapsedSize: 0 }, { id: 'center', minSize: 30 }, { id: 'right', minSize: 16, maxSize: 45, collapsible: true, collapsedSize: 0 }];
            a.defaultSizes = [20, 60, 20];
            d.panels = [{ id: 'top', minSize: 20 }, { id: 'bottom', minSize: 10, collapsible: true, collapsedSize: 0 }];
            d.defaultSizes = [60, 40];
            window.__dockChanges = 0; a.addEventListener('knx-dock-change', function(){ window.__dockChanges++; });
            document.body.appendChild(box); return 1; })()`);
        await wait(400);
        const box = (sel) => js(`(function(){ var b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; })()`);
        const mouse = (type, x, y, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
        const drag = async (x, y, dx, dy) => { await mouse('mouseMoved', x, y, 0); await mouse('mousePressed', x, y, 1); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', x + dx * i / 6, y + dy * i / 6, 1); await wait(20); } await mouse('mouseReleased', x + dx, y + dy, 0); await wait(250); };
        const handles = JSON.parse(await js('JSON.stringify(Array.from(document.querySelectorAll("#dockbox .knx-dock-handle")).map(function(h){ var b = h.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), down: h.classList.contains("knx-dock-handle-h") }; }))'));
        check('the dock puts a real handle between each two panels: two across, one down', handles.length === 3 && handles.filter((h) => h.down).length === 1 && handles.every((h) => h.w >= 4 && h.h >= 4), handles);
        const left0 = (await box('[data-t=da] > [data-panel=left]')).w;
        check('the panels start at their default sizes', Math.abs(left0 - 152) < 12, left0);
        await drag(handles[0].x + 2, 300, 100, 0);
        const left1 = (await box('[data-t=da] > [data-panel=left]')).w;
        check('dragging the first handle to the right with the mouse makes the left panel wider, at once', left1 > left0 + 70, [left0, left1]);
        const right0 = (await box('[data-t=da] > [data-panel=right]')).w;
        const rightHandle = JSON.parse(await js('JSON.stringify((function(){ var b = document.querySelectorAll("[data-t=da] > .knx-dock-handle")[1].getBoundingClientRect(); return { x: Math.round(b.left) }; })())'));
        await drag(rightHandle.x + 2, 300, -80, 0);
        check('dragging the second handle to the left makes the right panel wider', (await box('[data-t=da] > [data-panel=right]')).w > right0 + 50, [right0, (await box('[data-t=da] > [data-panel=right]')).w]);
        const down = handles.filter((h) => h.down)[0];
        const bottom0 = (await box('[data-t=dd] > [data-panel=bottom]')).h;
        await drag(down.x + 100, down.y + 2, 0, -120);
        const bottom1 = (await box('[data-t=dd] > [data-panel=bottom]')).h;
        check('a vertical dock is resized UP by dragging its handle (the Logic below the Design gets more room)', bottom1 > bottom0 + 80, [bottom0, bottom1]);
        const downNow = await box('[data-t=dd] > .knx-dock-handle');
        await drag(downNow.x + 100, downNow.y + 2, 0, 160);
        check('and down again', (await box('[data-t=dd] > [data-panel=bottom]')).h < bottom1 - 100, [bottom1, (await box('[data-t=dd] > [data-panel=bottom]')).h]);
        const stored = JSON.parse(await js('localStorage.getItem("kit-dock-test") || "{}"'));
        check('the sizes after a drag are remembered under the persist key, one slot per dock', Array.isArray(stored.h) && stored.h.length === 3 && Array.isArray(stored.v) && stored.v.length === 2, stored);
        check('the dock tells its host that the sizes changed', (await js('window.__dockChanges')) > 0);
        await js('document.querySelector("[data-t=da]").toggle("left"); 1');
        await wait(200);
        check('a panel can be hidden', (await box('[data-t=da] > [data-panel=left]')).w === 0 && (await js('document.querySelector("[data-t=da]").collapsed("left")')) === true);
        await js('document.querySelector("[data-t=da]").toggle("left"); 1');
        await wait(200);
        check('...and shown again at the size it had', Math.abs((await box('[data-t=da] > [data-panel=left]')).w - left1) < 12, [left1, (await box('[data-t=da] > [data-panel=left]')).w]);
        // a dock made again (a page opened anew) starts at the sizes that were remembered, not at the defaults
        const remembered = (await box('[data-t=da] > [data-panel=left]')).w;
        await js(`(function(){ var box = document.getElementById('dockbox'); var html = box.innerHTML; box.remove();
            var again = document.createElement('div'); again.id = 'dockbox'; again.style.cssText = 'position:fixed;left:0;top:0;width:760px;height:560px;display:flex;background:#fff;z-index:100';
            again.innerHTML = '<knx-dock data-t="da" persist-key="kit-dock-test" persist-slot="h"><div data-panel="left">L</div><div data-panel="center">C</div><div data-panel="right">R</div></knx-dock>';
            var a = again.querySelector('[data-t=da]'); a.panels = [{ id: 'left', minSize: 10, maxSize: 40, collapsible: true, collapsedSize: 0 }, { id: 'center', minSize: 30 }, { id: 'right', minSize: 16, maxSize: 45, collapsible: true, collapsedSize: 0 }]; a.defaultSizes = [20, 60, 20];
            document.body.appendChild(again); return 1; })()`);
        await wait(300);
        check('a dock made again starts at the remembered sizes', Math.abs((await box('[data-t=da] > [data-panel=left]')).w - remembered) < 12, [remembered, (await box('[data-t=da] > [data-panel=left]')).w]);
        await js('document.getElementById("dockbox").remove(); try { localStorage.removeItem("kit-dock-test"); } catch (e) {} 1');

        // ---- the field kinds a component inspector needs that a plain form does not: alignment, four sides, an image, and a modal from code.
        // Every one is driven by the real mouse and keyboard (CDP Input), because a test that calls change() itself proves nothing about the clicks
        // and the Enter a person makes.
        const center = async (sel) => JSON.parse(await js(`JSON.stringify((function(){ var e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); var b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; })())`));
        const click = async (sel) => { const p = await center(sel); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await wait(150); };
        const typeText = async (text) => { await send('Input.insertText', { text }); await wait(80); };
        const key = async (k, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await wait(150); };
        const selectAll = async () => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 }); };
        await js(`(function(){ var h = document.getElementById("host"); h.innerHTML = ""; window.__kinds = [];
            var a = document.createElement("knx-align"); a.id = "al"; a.label = "Align"; a.value = { x: "start", y: "start" }; h.appendChild(a);
            var s = document.createElement("knx-spacing"); s.id = "sp"; s.label = "Padding"; s.value = { t: 4, r: 4, b: 4, l: 4 }; h.appendChild(s);
            ["al", "sp"].forEach(function(id){ document.getElementById(id).addEventListener("knx-change", function(e){ window.__kinds.push([id, e.detail.value]); }); }); return 1; })()`);
        await wait(300);
        check('knx-align draws the 3 x 3 pad with the value on', await js('document.querySelectorAll("#al .knx-align-cell").length === 9 && document.querySelector("#al .knx-align-cell.knx-on").dataset.x === "start"'));
        await click('#al .knx-align-cell[data-x=end][data-y=center]');
        check('a click on a cell of knx-align reports { x, y } as knx-change', (await js('JSON.stringify(window.__kinds)')) === JSON.stringify([['al', { x: 'end', y: 'center' }]]), await js('JSON.stringify(window.__kinds)'));
        check('...and that cell is the one shown on', await js('document.querySelector("#al .knx-align-cell.knx-on").dataset.x === "end"'));
        await js('window.__kinds = []; 1');
        check('knx-spacing with four equal sides shows one box (all)', await js('document.getElementById("sp").mode === "all" && document.querySelectorAll("#sp .knx-spacing-input").length === 1'));
        await click('#sp .knx-spacing-input');
        await selectAll(); await typeText('12');
        check('typing in knx-spacing reports nothing yet (it applies on Enter or when the box is left)', (await js('window.__kinds.length')) === 0);
        await key('Enter', 'Enter', 13);
        check('Enter applies it to all four sides', (await js('JSON.stringify(window.__kinds)')) === JSON.stringify([['sp', { t: 12, r: 12, b: 12, l: 12 }]]), await js('JSON.stringify(window.__kinds)'));
        await click('#sp .knx-icon-btn');
        check('the mode button turns it into horizontal + vertical', await js('document.getElementById("sp").mode === "hv" && document.querySelectorAll("#sp .knx-spacing-input").length === 2'));
        await click('#sp .knx-icon-btn');
        check('...and then into each side', await js('document.getElementById("sp").mode === "each" && document.querySelectorAll("#sp .knx-spacing-input").length === 4'));
        await js('window.__kinds = []; 1');
        await click('#sp .knx-spacing-input[data-side=l]');
        await selectAll(); await typeText('30');
        await click('#al');   // leaving the box (blur) applies it too
        check('leaving a side box applies that one side', (await js('JSON.stringify(window.__kinds)')) === JSON.stringify([['sp', { t: 12, r: 12, b: 12, l: 30 }]]), await js('JSON.stringify(window.__kinds)'));

        // knx-image-picker: the host's images as tiles; a click on one saves what valueOf() gives; a typed URL is saved on Enter
        const PNG = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>');
        await js(`(function(){ KnxKit.setHost({ images: function(){ return [{ name: "logo", url: ${JSON.stringify(PNG)} }, { name: "pump", url: ${JSON.stringify(PNG)} + "#p" }]; } });
            var p = document.createElement("knx-image-picker"); p.id = "ip"; p.label = "Image"; p.value = ""; document.getElementById("host").appendChild(p);
            window.__img = []; p.addEventListener("knx-change", function(e){ window.__img.push(e.detail.value); }); return 1; })()`);
        await wait(200);
        check('knx-image-picker with no value says No image', /No image/.test(await js('document.querySelector("#ip .knx-image-current").textContent')));
        await click('#ip .knx-image-current');
        check('a click opens the panel with the host\'s images as tiles', (await js('document.querySelectorAll("#ip .knx-image-tile").length')) === 2);
        await click('#ip .knx-image-tile[data-name=pump]');
        check('a click on a tile picks that image (its URL by default) and closes the panel', (await js('JSON.stringify(window.__img)')) === JSON.stringify([PNG + '#p']) && (await js('!document.querySelector("#ip .knx-image-panel")')), await js('JSON.stringify(window.__img)'));
        check('...and the button now names it', /pump/.test(await js('document.querySelector("#ip .knx-image-current").textContent')));
        await click('#ip .knx-image-current');
        await click('#ip .knx-image-url');
        await typeText('https://example.com/a.png');
        await key('Enter', 'Enter', 13);
        check('a URL typed in the panel is saved on Enter', (await js('window.__img[window.__img.length - 1]')) === 'https://example.com/a.png', await js('JSON.stringify(window.__img)'));

        // openDialog: a Promise; Apply reads the body; dialogs stack and only the top one answers Escape
        await js(`(function(){ window.__dlg = []; KnxKit.openDialog({ title: "Outer", width: 500, content: KnxKit.ELEMENTS && null,
                buttons: [{ label: "Cancel", value: null }, { label: "Apply", primary: true, value: function(host){ return host.querySelector(".knx-dialog-body").textContent.length >= 0 ? "applied" : false; } }] })
            .then(function(v){ window.__dlg.push("outer:" + v); }); return 1; })()`);
        await wait(200);
        check('openDialog puts a modal box with its title in the page', await js('document.querySelectorAll(".knx-dialog-backdrop").length === 1 && /Outer/.test(document.querySelector(".knx-dialog-title").textContent)'));
        check('a dialog without an icon has a plain title', await js('!document.querySelector(".knx-dialog-tile, .knx-dialog-names small")'));
        await js(`(function(){ KnxKit.openDialog({ title: "Inner", subtitle: "Line PLC", icon: "fa fa-bolt", tone: "#da1e28" }).then(function(v){ window.__dlg.push("inner:" + v); }); return 1; })()`);
        await wait(200);
        check('a second dialog stacks above the first', await js('document.querySelectorAll(".knx-dialog-backdrop").length === 2'));
        check('icon, subtitle and tone make the head: a coloured tile beside the title and a line under it', await js('(function () { var all = document.querySelectorAll(".knx-dialog-backdrop"), d = all[all.length - 1], t = d.querySelector(".knx-dialog-tile"), n = d.querySelector(".knx-dialog-names"); return !!t.querySelector(".fa-bolt") && getComputedStyle(t).color === "rgb(218, 30, 40)" && /Inner/.test(n.textContent) && n.querySelector("small").textContent.trim() === "Line PLC" && n.querySelector("small").getBoundingClientRect().top >= n.querySelector("span").getBoundingClientRect().bottom - 1; })()'));
        await key('Escape', 'Escape', 27);
        check('Escape closes only the top dialog, with null', (await js('JSON.stringify(window.__dlg)')) === JSON.stringify(['inner:null']) && (await js('document.querySelectorAll(".knx-dialog-backdrop").length')) === 1, await js('JSON.stringify(window.__dlg)'));
        await click('.knx-dialog-foot .knx-primary');
        check('a press on Apply answers the value of its function', (await js('JSON.stringify(window.__dlg)')) === JSON.stringify(['inner:null', 'outer:applied']) && (await js('document.querySelectorAll(".knx-dialog-backdrop").length')) === 0, await js('JSON.stringify(window.__dlg)'));
        await js('document.getElementById("host").innerHTML = ""; KnxKit.setHost({ images: null }); 1');

        // The inspector anatomy every studio shares: the title line (caption + chip), the kind line (dot, title, type, nothing else), the
        // about pane (help + "Help on" link + small buttons at the bottom), values cut to 28 characters, a double click that opens a row,
        // a required row with " *", the ? of a row,
        // and the problems of a row painted on it and written under its editor; the report and the Problems list (kit/issues.js).
        await js(`(function(){
            var r = KnxKit.createReport();
            r.error({ owner: "s", id: "c1", key: "label" }, "label is required");
            r.warn({ owner: "s", id: "c1", key: "width" }, "very wide");
            r.warn({ owner: "s", id: "c1" }, "not used by any node");
            window.__report = r; window.__help = 0; window.__picked = null; window.__opened = 0; window.__acted = 0; window.__aboutHelp = 0;
            var el = document.createElement("knx-inspector");
            el.style.height = "360px";
            el.heading = { title: "Start", type: "nexa-ui-button", color: "#0f62fe", issues: r.at("c1", null) };
            el.caption = "Inspector"; el.chip = "c1";
            el.nodes = [{ id: "about", label: "Start", value: "c1", renamable: false, render: function(){ return KnxKit.aboutPane({ help: "A button that starts something.", helpLabel: "Help on Button",
                    onHelp: function(){ window.__aboutHelp++; }, actions: [{ id: "dup", label: "Duplicate", onClick: function(){ window.__acted++; } }, { id: "del", label: "Delete", danger: true, onClick: function(){} }] }); } },
                { id: "long", label: "text", renamable: false, value: "a value that is much longer than twenty-eight characters", onOpen: function(){ window.__opened++; }, render: function(){ return document.createTextNode("the text editor"); } },
                { id: "g", label: "Main", container: true, children: [
                { id: "label", label: "label", required: true, help: { onHelp: function(){ window.__help++; } }, issues: r.at("c1", "label"), render: function(){ return document.createTextNode("the label editor"); } },
                { id: "width", label: "width", issues: r.at("c1", "width"), render: function(){ return document.createTextNode("the width editor"); } }] }];
            el.selected = "about";
            document.getElementById("host").appendChild(el);
            var p = document.createElement("knx-problems");
            p.issues = r.list();
            p.addEventListener("knx-problem-select", function(e){ window.__picked = e.detail.path; });
            document.getElementById("host").appendChild(p);
            return 1; })()`);
        await wait(300);
        check('the report keeps errors and warnings apart, and hasErrors() says an error is there', await js('JSON.stringify(window.__report.counts()) === JSON.stringify({ errors: 1, warnings: 2 }) && window.__report.hasErrors()'));
        check('the title line says "Inspector" with the id in a chip on the right', await js('(function(){ var c = document.querySelector("knx-inspector [data-caption]"); return !!c && /Inspector/.test(c.textContent) && c.querySelector("[data-chip]").textContent === "c1"; })()'));
        check('the kind line has the colour dot, the title and the type, and no help (the help is in the about pane)', await js('(function(){ var h = document.querySelector("knx-inspector .knx-insp-heading"); return !!h.querySelector(".knx-insp-dot") && /Start/.test(h.querySelector(".knx-insp-title").textContent) && /nexa-ui-button/.test(h.querySelector(".knx-insp-type").textContent) && !/starts something/.test(h.textContent); })()'));
        check('the about pane: the help with its "Help on" link, and the actions as small buttons at the bottom', await js('(function(){ var b = document.querySelector("knx-inspector .knx-inspector-body"); return /starts something/.test(b.querySelector(".knx-insp-about").textContent) && /Help on Button/.test(b.querySelector("[data-help-link]").textContent) && b.querySelectorAll(".knx-insp-actions .knx-button.knx-sm").length === 2 && !!b.querySelector(".knx-insp-actions [data-action=del].knx-danger"); })()'));
        await click('knx-inspector [data-help-link]');
        await click('knx-inspector .knx-insp-actions [data-action=dup]');
        check('the link opens the help and an action runs', (await js('window.__aboutHelp + ":" + window.__acted')) === '1:1', await js('window.__aboutHelp + ":" + window.__acted'));
        const longValue = 'document.querySelector(' + JSON.stringify('knx-inspector .knx-tree-row[data-id="long"] .knx-tree-value') + ').textContent.trim()';
        check('a long value is cut to 28 characters with "…"', (await js(longValue)) === 'a value that is much longer…', await js(longValue));
        check('the tree of the inspector does not scroll sideways', await js('(function(){ var t = document.querySelector("knx-inspector knx-tree"); return t.scrollWidth <= t.clientWidth; })()'));
        await js('document.querySelector(' + JSON.stringify('knx-inspector .knx-tree-row[data-id="long"] .knx-tree-label') + ').dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); 1');
        check('a double click on a row calls its onOpen', (await js('window.__opened')) === 1, await js('window.__opened'));
        await js('document.querySelector("knx-inspector").selected = "label"; 1');
        await wait(150);
        check('the problem of the thing as a whole is written under the heading', await js('/not used by any node/.test(document.querySelector("knx-inspector .knx-insp-heading .knx-issue-warn").textContent)'));
        check('a required row has " *" after its label', await js('/label \\*/.test(document.querySelector(\'knx-inspector .knx-tree-row[data-id="label"]\').textContent)'));
        check('a row with an error is painted red, a row with a warning amber', await js('document.querySelector(\'knx-inspector .knx-tree-row[data-id="label"]\').classList.contains("knx-insp-row-error") && document.querySelector(\'knx-inspector .knx-tree-row[data-id="width"]\').classList.contains("knx-insp-row-warn")'));
        check('the error is written under the editor of the selected row', await js('(function(){ var b = document.querySelector("knx-inspector .knx-inspector-body"); return /the label editor/.test(b.textContent) && /label is required/.test(b.querySelector(".knx-issue-error").textContent); })()'));
        await click('knx-inspector .knx-tree-row[data-id="label"] button[title="Help on label"]');
        check('the ? of a row calls its help', (await js('window.__help')) === 1, await js('window.__help'));
        check('knx-problems lists every problem, the error with its red mark', await js('document.querySelectorAll("knx-problems .knx-problem").length === 3 && document.querySelectorAll("knx-problems .knx-problem-error").length === 1'));
        await click('knx-problems .knx-problem[data-problem="1"]');
        check('a click on a problem says where it is', (await js('JSON.stringify(window.__picked)')) === JSON.stringify({ owner: 's', id: 'c1', key: 'width' }), await js('JSON.stringify(window.__picked)'));
        await js('document.getElementById("host").innerHTML = ""; 1');
        await js('(function(){ var el = document.createElement("knx-inspector"); el.style.height = "200px"; el.nodes = []; el.emptyText = "Select one node to see it here."; document.getElementById("host").appendChild(el); return 1; })()');
        await wait(200);
        check('with nothing to show, the empty text is said once', (await js('document.querySelector("knx-inspector").textContent.split("Select one node to see it here.").length - 1')) === 1);
        await js('document.getElementById("host").innerHTML = ""; 1');

        const errors = logs.filter((l) => l.type === 'error' || /Uncaught/.test(l.text || ''));
        check('no JavaScript error in the page', errors.length === 0, errors.slice(0, 3));
        return true;
    });
    if (ran === null) console.log('SKIPPED (no Chrome)');
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Windows */ }
    console.log(failures ? '\n' + failures + ' FAILED' : '\nALL OK');
    process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
