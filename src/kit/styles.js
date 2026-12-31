// --- Nexa kit: the tokens and the one stylesheet that every knx-* widget uses ---
// Widgets render in the LIGHT DOM, so they are styled by this global sheet, injected once. Every rule is scoped under .knx-kit.
// Colours are tokens (--knx-*): light by default, dark with <html data-theme="dark"> (or the system, unless data-theme="light"). A host can override any of them.
var CSS = `
:root, :root[data-theme="light"] {
  --knx-font: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
  --knx-font-size: 13px;
  --knx-mono: "IBM Plex Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace;
  --knx-text: #393939; --knx-text-strong: #161616; --knx-text-muted: #6f6f6f; --knx-text-faint: #8d8d8d;
  --knx-bg: #ffffff; --knx-bg-disabled: #f4f4f4; --knx-bg-subtle: #f4f4f4; --knx-bg-hover: #e8e8e8; --knx-bg-selected: #e0e0e0;
  --knx-border: #c6c6c6; --knx-border-subtle: #e0e0e0; --knx-focus: #0f62fe; --knx-accent: #0f62fe; --knx-accent-text: #ffffff;
  --knx-error: #da1e28; --knx-warn: #b28600; --knx-success: #198038; --knx-placeholder: #a8a8a8;
  --knx-radius: 4px; --knx-control-h: 28px; --knx-gap: 8px; --knx-shadow: 0 4px 16px rgba(0, 0, 0, .18);
  color-scheme: light;
}
:root[data-theme="dark"] {
  --knx-text: #c6c6c6; --knx-text-strong: #f4f4f4; --knx-text-muted: #a8a8a8; --knx-text-faint: #8d8d8d;
  --knx-bg: #161616; --knx-bg-disabled: #262626; --knx-bg-subtle: #262626; --knx-bg-hover: #333333; --knx-bg-selected: #393939;
  --knx-border: #525252; --knx-border-subtle: #393939; --knx-focus: #ffffff; --knx-accent: #78a9ff; --knx-accent-text: #161616;
  --knx-error: #ff8389; --knx-warn: #f1c21b; --knx-success: #42be65; --knx-placeholder: #6f6f6f; --knx-shadow: 0 4px 16px rgba(0, 0, 0, .6);
  /* the browser draws the scroll bars, the native pickers and the autofill in the dark too: without this they stay white on a dark page */
  color-scheme: dark;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
  --knx-text: #c6c6c6; --knx-text-strong: #f4f4f4; --knx-text-muted: #a8a8a8; --knx-text-faint: #8d8d8d;
  --knx-bg: #161616; --knx-bg-disabled: #262626; --knx-bg-subtle: #262626; --knx-bg-hover: #333333; --knx-bg-selected: #393939;
  --knx-border: #525252; --knx-border-subtle: #393939; --knx-focus: #ffffff; --knx-accent: #78a9ff; --knx-accent-text: #161616;
  --knx-error: #ff8389; --knx-warn: #f1c21b; --knx-success: #42be65; --knx-placeholder: #6f6f6f; --knx-shadow: 0 4px 16px rgba(0, 0, 0, .6);
  color-scheme: dark;
  }
}

.knx-kit { font-family: var(--knx-font); font-size: var(--knx-font-size); color: var(--knx-text); line-height: 1.4; }
.knx-kit *, .knx-kit *::before, .knx-kit *::after { box-sizing: border-box; }

/* ---- field frame: label / control / help / message ---- */
.knx-kit .knx-field { display: block; margin: 0 0 10px; min-width: 0; }
.knx-kit .knx-field-head { display: flex; align-items: center; gap: 4px; min-height: 16px; margin-bottom: 3px; }
.knx-kit .knx-label { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: var(--knx-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.knx-kit .knx-label i { color: var(--knx-text-faint); }
.knx-kit .knx-req { color: var(--knx-error); font-weight: 700; }
.knx-kit .knx-dot { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: var(--knx-accent); }
.knx-kit .knx-help { font-size: 10.5px; line-height: 1.35; color: var(--knx-text-faint); margin-top: 3px; }
.knx-kit .knx-message { font-size: 10.5px; line-height: 1.35; color: var(--knx-error); margin-top: 3px; }
.knx-kit .knx-inline { display: flex; align-items: center; gap: 6px; }

/* ---- controls ---- */
.knx-kit.knx-kit .knx-control, .knx-kit.knx-kit input.knx-control, .knx-kit.knx-kit select.knx-control, .knx-kit.knx-kit textarea.knx-control {
  display: block; width: 100%; height: var(--knx-control-h); min-height: var(--knx-control-h); margin: 0; padding: 0 7px;
  font-family: inherit; font-size: 12px; line-height: normal; color: var(--knx-text-strong);
  background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: var(--knx-radius);
  box-shadow: none; outline: none; transition: border-color 80ms ease, box-shadow 80ms ease;
}
.knx-kit.knx-kit textarea.knx-control { height: auto; padding: 5px 7px; resize: vertical; line-height: 1.4; }
.knx-kit.knx-kit select.knx-control { padding: 0 4px; }
.knx-kit.knx-kit .knx-control::placeholder { color: var(--knx-placeholder); }
.knx-kit.knx-kit .knx-control:focus { border-color: var(--knx-focus); box-shadow: 0 0 0 1px var(--knx-focus); }
.knx-kit.knx-kit .knx-control:disabled, .knx-kit.knx-kit .knx-control[readonly] { background: var(--knx-bg-disabled); color: var(--knx-text-muted); }
.knx-kit.knx-kit .knx-invalid .knx-control, .knx-kit.knx-kit .knx-invalid .knx-group, .knx-kit.knx-kit .knx-invalid .knx-seg { border-color: var(--knx-error); }
.knx-kit.knx-kit .knx-mono, .knx-kit.knx-kit .knx-control.knx-mono { font-family: var(--knx-mono); font-size: 11px; }

/* input group: [addon][control][addon / button] */
.knx-kit .knx-group { display: flex; align-items: stretch; min-width: 0; border: 1px solid var(--knx-border); border-radius: var(--knx-radius); background: var(--knx-bg); }
.knx-kit .knx-group:focus-within { border-color: var(--knx-focus); box-shadow: 0 0 0 1px var(--knx-focus); }
.knx-kit.knx-kit .knx-group > .knx-control { flex: 1 1 auto; min-width: 0; width: auto; border: none; box-shadow: none; border-radius: 0; background: transparent; }
.knx-kit .knx-addon { flex: 0 0 auto; display: flex; align-items: center; padding: 0 7px; font-size: 11px; color: var(--knx-text-muted); background: var(--knx-bg-subtle); white-space: nowrap; }
/* a unit that is a choice (knx-number units): the select fills the addon, no box of its own */
.knx-kit .knx-addon-select { padding: 0; }
.knx-kit .knx-addon-select .knx-unit-select { border: 0; background: transparent; height: 100%; width: auto; min-width: 44px; padding: 0 4px 0 8px; font-size: 11px; color: var(--knx-text-muted); box-shadow: none; cursor: pointer; }
.knx-kit .knx-addon:first-child { border-right: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-addon:last-child { border-left: 1px solid var(--knx-border-subtle); }

/* ---- buttons ---- */
.knx-kit.knx-kit .knx-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: var(--knx-control-h); margin: 0; padding: 0 10px;
  font-family: inherit; font-size: 11px; font-weight: 600; color: var(--knx-text); background: var(--knx-bg-subtle);
  border: 1px solid var(--knx-border); border-radius: var(--knx-radius); cursor: pointer; white-space: nowrap; box-shadow: none;
}
.knx-kit.knx-kit .knx-btn:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-btn:disabled { opacity: 0.5; cursor: default; }
.knx-kit.knx-kit .knx-btn.knx-block { width: 100%; }
.knx-kit.knx-kit .knx-icon-btn {
  display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 16px; margin: 0; padding: 0;
  border: none; background: transparent; color: var(--knx-text-faint); font-size: 11px; cursor: pointer; border-radius: 2px; box-shadow: none;
}
.knx-kit.knx-kit .knx-icon-btn:hover { color: var(--knx-text); background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-icon-btn.knx-on { color: var(--knx-accent); }
.knx-kit.knx-kit .knx-group > .knx-icon-btn { width: 24px; height: auto; border-radius: 0; border-left: 1px solid var(--knx-border-subtle); }

/* ---- checkbox / toggle ---- */
.knx-kit .knx-check { display: flex; align-items: flex-start; gap: 7px; cursor: pointer; font-size: 12px; color: var(--knx-text-strong); user-select: none; }
.knx-kit.knx-kit .knx-check input[type=checkbox] { flex: 0 0 auto; width: 13px; height: 13px; margin: 1px 0 0; accent-color: var(--knx-accent); cursor: pointer; }
.knx-kit .knx-check.knx-disabled { opacity: 0.55; cursor: default; }
.knx-kit .knx-switch { position: relative; flex: 0 0 auto; width: 28px; height: 16px; margin-top: 0; border-radius: 8px; background: var(--knx-border); transition: background 120ms ease; }
.knx-kit .knx-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.25); transition: left 120ms ease; }
.knx-kit .knx-switch.knx-on { background: var(--knx-accent); }
.knx-kit .knx-switch.knx-on::after { left: 14px; }

/* ---- segmented ---- */
.knx-kit .knx-seg { display: flex; min-width: 0; border: 1px solid var(--knx-border); border-radius: var(--knx-radius); overflow: hidden; background: var(--knx-bg); }
.knx-kit.knx-kit .knx-seg-item {
  flex: 1 1 0; min-width: 0; height: calc(var(--knx-control-h) - 2px); margin: 0; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  font-family: inherit; font-size: 11px; color: var(--knx-text-muted); background: transparent; border: none; border-right: 1px solid var(--knx-border-subtle);
  border-radius: 0; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: none;
}
.knx-kit.knx-kit .knx-seg-item:last-child { border-right: none; }
.knx-kit.knx-kit .knx-seg-item:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-seg-item.knx-on { background: var(--knx-bg-selected); color: var(--knx-text-strong); font-weight: 600; box-shadow: inset 0 -2px 0 var(--knx-accent); }

/* ---- slider ---- */
.knx-kit .knx-slider { display: flex; align-items: center; gap: 8px; }
.knx-kit.knx-kit .knx-slider input[type=range] { flex: 1 1 auto; min-width: 0; margin: 0; accent-color: var(--knx-accent); }
.knx-kit.knx-kit .knx-slider .knx-control { flex: 0 0 58px; width: 58px; }

/* ---- color ---- */
.knx-kit .knx-swatch { position: relative; flex: 0 0 auto; width: 26px; border-right: 1px solid var(--knx-border-subtle); cursor: pointer; overflow: hidden;
  background-image: linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%);
  background-size: 8px 8px; background-position: 0 0, 0 4px, 4px -4px, -4px 0; background-color: #fff; }
.knx-kit .knx-swatch-fill { position: absolute; inset: 0; }
.knx-kit.knx-kit .knx-swatch input[type=color] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; border: none; padding: 0; }

/* ---- combobox ---- */
.knx-kit .knx-combo { position: relative; }
.knx-kit .knx-menu { position: absolute; z-index: 1000; left: 0; right: 0; top: calc(100% + 2px); max-height: 220px; overflow-y: auto;
  background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: var(--knx-radius); box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 2px 0; }
.knx-kit .knx-menu-item { display: flex; flex-direction: column; padding: 4px 8px; cursor: pointer; font-size: 11.5px; color: var(--knx-text-strong); }
.knx-kit .knx-menu-item small { font-family: var(--knx-mono); font-size: 10px; color: var(--knx-text-faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-menu-item.knx-active, .knx-kit .knx-menu-item:hover { background: var(--knx-bg-selected); }
.knx-kit .knx-menu-empty { padding: 6px 8px; font-size: 11px; color: var(--knx-text-faint); }

/* ---- code launcher ---- */
.knx-kit .knx-code { display: flex; gap: 4px; }
.knx-kit .knx-code-preview { flex: 1 1 auto; min-width: 0; height: var(--knx-control-h); padding: 0 7px; display: flex; align-items: center; gap: 6px;
  font-family: var(--knx-mono); font-size: 11px; color: var(--knx-text-muted); background: var(--knx-bg-subtle); border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); overflow: hidden; }
.knx-kit .knx-code-preview span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-code-preview .knx-empty-text { font-family: var(--knx-font); font-style: italic; color: var(--knx-text-faint); }

/* ---- tag ---- */
.knx-kit .knx-tag-status { display: flex; align-items: center; gap: 5px; margin-top: 3px; font-size: 10.5px; color: var(--knx-text-faint); min-width: 0; }
.knx-kit .knx-tag-status span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-tag-status.knx-ok { color: var(--knx-success); }
.knx-kit .knx-tag-status.knx-bad { color: var(--knx-error); }

/* ---- list ---- */
.knx-kit .knx-list { border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); background: var(--knx-bg); }
.knx-kit .knx-list-row { display: flex; align-items: flex-start; gap: 6px; padding: 6px 6px 0; border-bottom: 1px solid var(--knx-border-subtle); background: var(--knx-bg); }
.knx-kit .knx-list-row.knx-dragging { opacity: 0.4; }
.knx-kit .knx-list-row.knx-drop-before { box-shadow: inset 0 2px 0 var(--knx-accent); }
.knx-kit .knx-list-grip { flex: 0 0 auto; width: 12px; padding-top: 5px; color: var(--knx-text-faint); cursor: grab; text-align: center; }
.knx-kit .knx-list-body { flex: 1 1 auto; min-width: 0; }
.knx-kit .knx-list-body .knx-field { margin-bottom: 6px; }
.knx-kit .knx-list-foot { display: flex; align-items: center; justify-content: space-between; padding: 5px 6px; }
.knx-kit .knx-list-empty { padding: 8px; font-size: 11px; color: var(--knx-text-faint); text-align: center; border-bottom: 1px solid var(--knx-border-subtle); }

/* ---- knx-inspector: the property tree over one editor pane ---- */
knx-inspector, knx-editable-list { display: block; min-height: 0; }
.knx-inspector { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.knx-inspector-bar { display: flex; justify-content: flex-end; gap: 2px; flex: 0 0 auto; }
.knx-insp-bar-sep { width: 1px; height: 14px; background: var(--knx-border-subtle); margin: 0 2px; flex: 0 0 auto; }
.knx-kit.knx-kit .knx-tree-panel-bar .knx-icon-btn.knx-on { background: var(--knx-accent-tint); color: var(--knx-accent); }
.knx-inspector-main { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
/* two columns: the tree on the left, the line between them dragged sideways, the pane on the right */
.knx-inspector-columns .knx-inspector-main { flex-direction: row; }
.knx-inspector-columns .knx-inspector-tree { height: auto; min-width: 160px; }
.knx-inspector-columns .knx-inspector-split { flex: 0 0 9px; cursor: col-resize; margin: 0 2px; }
.knx-inspector-columns .knx-inspector-split::after { left: 4px; right: auto; top: 0; bottom: 0; width: 1px; height: auto; }
.knx-inspector-columns .knx-inspector-split:hover::after { width: 2px; left: 3px; height: auto; top: 0; }
.knx-inspector-columns .knx-inspector-pane { min-width: 0; padding-left: 4px; }
.knx-inspector-tree { flex: 0 0 auto; min-height: 60px; overflow: hidden; display: flex; flex-direction: column; }
.knx-inspector-tree knx-tree-panel { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.knx-inspector-tree knx-tree-panel > .knx-tree-panel { flex: 1 1 auto; min-height: 0; }
.knx-inspector-tree knx-tree { flex: 1 1 auto; min-height: 0; overflow: auto; }
/* The tree never scrolls sideways, as in the API Maker: a row's value is already short (shortValue, 28 characters and "…", the whole text in
   its tooltip), the label keeps its room and a value that still does not fit is cut with "…" by the browser at the edge of the box. */
.knx-kit .knx-inspector-tree knx-tree { overflow-x: hidden; }
/* an inspector's tree is exactly as wide as its pane: the values sit on the right edge and are cut with "…" there. Left to the tree's own
   width (max-content), the rows were only as wide as their longest text and stopped in the middle of a wide pane. */
.knx-kit .knx-inspector-tree .knx-tree { min-width: 0; width: 100%; }
/* the wheel over an inspector's tree or pane scrolls that part only, never the dialog or page around it (scroll chaining): a short tree
   used to hand the wheel on, and the whole dialog moved with the tree in it */
.knx-inspector-tree knx-tree, .knx-inspector-pane { overscroll-behavior: contain; }
.knx-kit .knx-inspector-tree .knx-tree-label { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-inspector-tree .knx-tree-value { flex: 1 1 0; min-width: 0; max-width: none; overflow: hidden; text-overflow: ellipsis; text-align: right; padding-left: 14px; white-space: nowrap; color: var(--knx-text-muted); font-size: 12px; }
.knx-kit .knx-inspector-tree .knx-tree-empty { white-space: normal; }
/* the buttons of a row (+, pencil, bin) stay at the right edge while the tree is scrolled sideways: a button that scrolled out of sight is a button nobody can press */
.knx-kit .knx-inspector-tree .knx-tree-actions { opacity: 1; position: sticky; right: 0; background: var(--knx-bg); }
.knx-kit .knx-inspector-tree .knx-tree-actions > * { opacity: 0.45; }
.knx-kit .knx-inspector-tree .knx-tree-row:hover .knx-tree-actions > *, .knx-kit .knx-inspector-tree .knx-tree-row.knx-on .knx-tree-actions > *, .knx-kit .knx-inspector-tree .knx-tree-actions .knx-on { opacity: 1; }
.knx-kit .knx-inspector-tree .knx-tree-row:hover .knx-tree-actions { background: var(--knx-bg-hover); }
.knx-kit .knx-inspector-tree .knx-tree-row.knx-on .knx-tree-actions { background: var(--knx-bg-selected); }
.knx-inspector-split { flex: 0 0 7px; cursor: row-resize; position: relative; margin: 2px 0; }
.knx-inspector-split::after { content: ""; position: absolute; left: 0; right: 0; top: 3px; height: 1px; background: var(--knx-border-subtle); }
.knx-inspector-split:hover::after { background: var(--knx-accent); height: 2px; top: 2px; }
.knx-inspector-pane { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; }
.knx-inspector-head { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; padding: 4px 2px 8px; border-bottom: 1px solid var(--knx-border-subtle); margin-bottom: 8px; color: var(--knx-text-strong); }
.knx-inspector-crumbs { color: var(--knx-text-faint); font-size: 12px; }
.knx-inspector-value { margin-left: auto; color: var(--knx-text-muted); font-size: 12px; font-family: var(--knx-font-mono, monospace); }
/* ---- the heading of an inspector (the kind line), and the problems of a row (kit/issues.js): the same in every studio ---- */
.knx-insp-heading { flex: 0 0 auto; min-height: 34px; padding: 5px 2px; border-bottom: 1px solid var(--knx-border-subtle); margin-bottom: 6px; display: flex; flex-direction: column; justify-content: center; box-sizing: border-box; }
.knx-insp-kind { display: flex; align-items: center; gap: 6px; min-width: 0; }
.knx-insp-kind > i { color: var(--knx-text-muted); font-size: 13px; flex: 0 0 auto; }
.knx-insp-dot { flex: 0 0 auto; width: 10px; height: 10px; border-radius: 2px; background: var(--c, var(--knx-accent)); }
.knx-insp-title { color: var(--knx-text-strong); font-size: 13px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-insp-type { flex: 0 0 auto; font-size: 11px; font-weight: 400; color: var(--knx-text-faint); white-space: nowrap; }
/* the title line: the kit frame's .knx-pane-head look, with no side padding of its own (the inspector sits in its host's padded box) */
.knx-inspector > .knx-insp-caption { flex: 0 0 auto; padding: 10px 0 6px; }
.knx-insp-sp { flex: 1 1 auto; }
.knx-insp-head-actions { display: inline-flex; align-items: center; gap: 2px; flex: 0 0 auto; }
.knx-insp-head-act { width: 22px; height: 22px; padding: 0; border: 1px solid transparent; border-radius: var(--knx-radius); background: transparent; color: var(--knx-text-muted); font-size: 12px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.knx-insp-head-act:hover:not(:disabled) { background: var(--knx-bg-hover); border-color: var(--knx-border-subtle); color: var(--knx-text-strong); }
.knx-insp-head-act:focus-visible { outline: 2px solid var(--knx-accent); outline-offset: -1px; }
.knx-insp-head-act:disabled { opacity: .35; cursor: not-allowed; }
.knx-insp-about { color: var(--knx-text-muted); font-size: 12px; margin: 0 0 8px; }
.knx-insp-help-link { margin-left: 4px; white-space: nowrap; }
.knx-insp-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
.knx-insp-group { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--knx-text-faint); margin: 16px 0 8px; display: flex; align-items: center; gap: 8px; }
.knx-insp-group::after { content: ""; flex: 1; height: 1px; background: var(--knx-border-subtle); }
.knx-issue { display: flex; gap: 6px; align-items: baseline; font-size: 12px; margin: 6px 0 0; }
.knx-issue-error { color: var(--knx-error); }
.knx-issue-warn { color: var(--knx-warn, #b28600); }
.knx-kit .knx-tree-row.knx-insp-row-error .knx-tree-label { color: var(--knx-error); }
.knx-kit .knx-tree-row.knx-insp-row-error .knx-tree-label::after { content: "\\f06a"; font-family: FontAwesome; margin-left: 6px; color: var(--knx-error); }
.knx-kit .knx-tree-row.knx-insp-row-warn .knx-tree-label::after { content: "\\f071"; font-family: FontAwesome; margin-left: 6px; color: var(--knx-warn, #b28600); }
knx-problems { display: block; }
.knx-problem { display: flex; gap: 8px; padding: 3px 6px; cursor: pointer; border-radius: 3px; }
.knx-problem:hover, .knx-problem:focus-visible { background: var(--knx-bg-subtle); outline: none; }
.knx-problem i { margin-top: 3px; }
.knx-problem-error i { color: var(--knx-error); }
.knx-problem-warn i { color: var(--knx-warn, #b28600); }
.knx-problems-ok { color: var(--knx-success); padding: 3px 6px; }
.knx-inspector-body { display: flex; flex-direction: column; gap: 10px; }
/* the pane of the editor has a minimum width too: narrower than that, it scrolls sideways (the pane scrolls both ways) instead of squeezing its fields */
.knx-inspector-pane > .knx-inspector-head, .knx-inspector-pane > .knx-inspector-body { min-width: var(--knx-pane-min-width, 420px); }
.knx-inspector-empty, .knx-inspector-list-empty { color: var(--knx-text-muted); font-size: 13px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }

/* ---- layout: knx-section, knx-tabs / knx-tab, knx-row (the elements carry these classes) ---- */
knx-section, knx-tabs, knx-tab, knx-row { display: block; }
.knx-section { border-top: 1px solid var(--knx-border-subtle); }
.knx-section:first-child, .knx-tabs-bar + .knx-section, knx-tab > .knx-section:first-of-type { border-top: none; }
.knx-kit.knx-kit .knx-section-head {
  display: flex; align-items: center; gap: 6px; width: 100%; margin: 0; padding: 9px 0 7px; border: none; background: transparent; box-shadow: none;
  font-family: var(--knx-font); font-size: 10.5px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; color: var(--knx-text-muted); cursor: pointer; text-align: left;
}
.knx-kit.knx-kit .knx-section-head[hidden] { display: none; }
.knx-section-head .knx-chevron { width: 10px; color: var(--knx-text-faint); transition: transform 120ms ease; }
.knx-section.knx-collapsed > .knx-section-head .knx-chevron { transform: rotate(-90deg); }
.knx-section-head .knx-title { flex: 1 1 auto; }
.knx-section.knx-collapsed > :not(.knx-section-head) { display: none !important; }
.knx-section > :last-child { margin-bottom: 4px; }
.knx-kit .knx-tabs-bar { display: flex; gap: 2px; border-bottom: 1px solid var(--knx-border-subtle); margin: 0 0 8px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; overscroll-behavior-x: contain; }
.knx-kit.knx-kit .knx-tab {
  flex: 0 0 auto; display: inline-flex; align-items: center; gap: 5px; margin: 0 0 -1px; padding: 6px 9px; border: none; border-bottom: 2px solid transparent;
  background: transparent; box-shadow: none; font-family: var(--knx-font); font-size: 11px; font-weight: 600; color: var(--knx-text-muted); cursor: pointer; border-radius: 0;
}
.knx-kit.knx-kit .knx-tab:hover { color: var(--knx-text-strong); }
.knx-kit.knx-kit .knx-tab.knx-on { color: var(--knx-text-strong); border-bottom-color: var(--knx-accent); }
knx-tab[hidden] { display: none !important; }
.knx-row { display: grid; grid-template-columns: repeat(var(--knx-cols, 2), minmax(0, 1fr)); column-gap: var(--knx-gap); }
.knx-kit .knx-tag-providers { display: flex; flex-wrap: wrap; gap: 4px; margin: 0 0 4px; }

/* ---- alert / badge ---- */
.knx-kit .knx-alert { display: flex; gap: 7px; margin: 0 0 10px; padding: 7px 9px; font-size: 11px; line-height: 1.4; border-radius: var(--knx-radius);
  background: var(--knx-bg-subtle)); border: 1px solid var(--knx-border-subtle); border-left: 3px solid var(--knx-accent); color: var(--knx-text); }
.knx-kit .knx-alert.knx-warn { border-left-color: var(--knx-warn); }
.knx-kit .knx-alert.knx-error { border-left-color: var(--knx-error); }
.knx-kit .knx-alert.knx-success { border-left-color: var(--knx-success); }
.knx-kit .knx-badge { display: inline-flex; align-items: center; gap: 3px; padding: 0 6px; height: 16px; border-radius: 8px; font-size: 9.5px; font-weight: 700;
  letter-spacing: 0.3px; text-transform: none; background: var(--knx-bg-selected); color: var(--knx-text-muted); white-space: nowrap; }
.knx-kit .knx-badge.knx-accent { background: var(--knx-accent); color: #fff; }
.knx-kit .knx-badge.knx-warn { background: var(--knx-warn); color: #fff; }
.knx-kit .knx-badge.knx-error { background: var(--knx-error); color: #fff; }
.knx-kit .knx-badge.knx-success { background: var(--knx-success); color: #fff; }

/* ---- state switcher ---- */
.knx-kit .knx-states { display: flex; flex-wrap: wrap; gap: 4px; }
.knx-kit.knx-kit .knx-state {
  display: inline-flex; align-items: center; gap: 5px; height: 22px; margin: 0; padding: 0 8px; font-family: inherit; font-size: 11px; color: var(--knx-text-muted);
  background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: 11px; cursor: pointer; box-shadow: none;
}
.knx-kit.knx-kit .knx-state:hover { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-state.knx-on { color: var(--knx-text-strong); font-weight: 600; border-color: var(--knx-accent); box-shadow: 0 0 0 1px var(--knx-accent); }
.knx-kit .knx-state-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--knx-text-faint); }

/* ---- tree (the MQTT Sparkplug explorer's look) ---- */
/* the tree is one tab stop: its keyboard picks rows (tree.js _onKey); the focus ring is the selected row, not the whole box */
.knx-kit .knx-tree:focus { outline: none; }
.knx-kit .knx-tree:focus-visible .knx-tree-row.knx-on { outline: 1px solid var(--knx-accent, #0f62fe); outline-offset: -1px; }
.knx-kit .knx-tree { font-size: 12px; user-select: none; width: max-content; min-width: max(100%, var(--knx-tree-min-width, 280px)); }
.knx-kit knx-tree-panel { overflow: auto; }
.knx-kit .knx-tree-row { position: relative; display: flex; align-items: center; gap: 5px; min-height: 24px; padding: 2px 6px 2px 4px; border-radius: 3px; cursor: default; color: var(--knx-text-strong); white-space: nowrap; }
.knx-kit .knx-tree-row:hover { background: var(--knx-bg-hover); }
.knx-kit .knx-tree-row.knx-on { background: var(--knx-bg-selected); box-shadow: inset 2px 0 0 var(--knx-accent); }
.knx-kit .knx-tree-row.knx-muted { color: var(--knx-text-faint); }
.knx-kit .knx-tree-row.knx-muted .knx-tree-label { font-style: italic; }
.knx-kit .knx-tree-row.knx-drop-before { box-shadow: inset 0 2px 0 var(--knx-accent); }
.knx-kit .knx-tree-row.knx-drop-after { box-shadow: inset 0 -2px 0 var(--knx-accent); }
.knx-kit .knx-tree-row.knx-drop-inside { background: var(--knx-bg-selected); outline: 1px dashed var(--knx-accent); outline-offset: -1px; }
.knx-kit .knx-tree-indent { flex: 0 0 auto; align-self: stretch; }
.knx-kit .knx-tree-caret { flex: 0 0 10px; width: 10px; color: var(--knx-text-muted); text-align: center; cursor: pointer; align-self: stretch; display: flex; align-items: center; justify-content: center; }
.knx-kit .knx-tree-icon { flex: 0 0 auto; width: 14px; text-align: center; color: var(--knx-text-muted); }
.knx-kit .knx-tree-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit.knx-kit .knx-tree-rename { flex: 1 1 auto; height: 20px; min-height: 20px; padding: 0 4px; font-size: 12px; }
.knx-kit .knx-tree-actions { flex: 0 0 auto; display: flex; gap: 2px; opacity: 0.45; margin-left: auto; }
.knx-kit .knx-tree-row:hover .knx-tree-actions, .knx-kit .knx-tree-row.knx-on .knx-tree-actions, .knx-kit .knx-tree-actions .knx-on { opacity: 1; }
.knx-kit .knx-tree-children { margin-left: 9px; border-left: 1px dotted var(--knx-border); }
/* a virtual tree: each row has one height and draws the guides of its levels (it is not inside the boxes of its parents) */
.knx-kit .knx-tree-virtual .knx-tree-row { height: 24px; min-height: 0; box-sizing: border-box; }
.knx-kit .knx-tree-guide { position: absolute; top: 0; bottom: 0; border-left: 1px dotted var(--knx-border); }
.knx-kit .knx-tree-loading { color: var(--knx-text-muted); }
.knx-kit .knx-tree-check { margin: 0 2px 0 0; flex: none; width: 14px; height: 14px; cursor: pointer; accent-color: var(--knx-accent); }
.knx-kit .knx-tree-check-space { flex: none; width: 16px; }
.knx-kit .knx-tree-empty { padding: 10px; font-size: 11px; color: var(--knx-text-faint); text-align: center; }

/* ---- dialog ---- */
.knx-dialog-backdrop { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.35); }
.knx-kit .knx-dialog { min-width: 320px; max-width: min(640px, 92vw); max-height: 86vh; display: flex; flex-direction: column; background: var(--knx-bg, #fff);
  border: 1px solid var(--knx-border); border-radius: 4px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
.knx-kit .knx-dialog-title { padding: 10px 14px; font-weight: 700; font-size: 13px; color: var(--knx-text-strong); border-bottom: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-dialog-head { display: flex; align-items: center; gap: 12px; }
.knx-kit .knx-dialog-tile { flex: none; width: 32px; height: 32px; border-radius: 3px; display: grid; place-items: center; font-size: 15px; color: var(--knx-dialog-tone, var(--knx-accent)); background: color-mix(in srgb, currentColor 14%, transparent); }
.knx-kit .knx-dialog-names > span, .knx-kit .knx-dialog-names > small { display: block; }
.knx-kit .knx-dialog-names > span { font-size: 14px; }
.knx-kit .knx-dialog-names > small { font-size: 12px; font-weight: 400; color: var(--knx-text-muted); }
.knx-kit .knx-dialog-body { padding: 12px 14px; overflow: auto; }
.knx-kit .knx-dialog-foot { display: flex; justify-content: flex-end; gap: 6px; padding: 8px 14px; border-top: 1px solid var(--knx-border-subtle); }
.knx-kit.knx-kit .knx-btn.knx-primary { background: var(--knx-accent); border-color: var(--knx-accent); color: #fff; }
.knx-kit.knx-kit .knx-btn.knx-danger { color: var(--knx-danger, #da1e28); border-color: var(--knx-danger, #da1e28); }
.knx-kit .knx-dialog-foot .knx-btn.knx-left { margin-right: auto; }
.knx-kit.knx-kit .knx-btn.knx-pt-action.knx-on { border-color: var(--knx-accent); background: var(--knx-bg-selected); font-weight: 600; }
.knx-kit .knx-pt-info { margin: 0 0 8px; font-size: 11.5px; color: var(--knx-text-muted); }

/* the prop currently previewed in the state switcher */
.knx-kit .knx-field.knx-current > .knx-field-head .knx-label { color: var(--knx-accent); }
/* a field's row (base.js frame()): [breakpoint ▾][static | binding ▾][the value] */
.knx-kit .knx-fs-row { display: flex; align-items: stretch; gap: 0; min-width: 0; border: 1px solid var(--knx-border-subtle); border-radius: 4px; }
.knx-kit .knx-fs-cell { display: flex; align-items: center; min-width: 0; }
.knx-kit .knx-fs-cell + .knx-fs-cell { border-left: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-fs-bp { flex: 0 0 auto; }
.knx-kit .knx-fs-mode { flex: 0 0 auto; }
.knx-kit .knx-fs-value { flex: 1 1 auto; padding: 0; }
.knx-kit .knx-fs-value > * { flex: 1 1 auto; min-width: 0; }
.knx-kit.knx-kit .knx-fs-row .knx-bp-select, .knx-kit.knx-kit .knx-fs-row .knx-mode-select { width: auto; min-width: 0; border: 0; border-radius: 0; background-color: var(--knx-bg-subtle); font-size: 11px; padding-left: 6px; padding-right: 18px; height: 100%; min-height: 28px; }
.knx-kit.knx-kit .knx-fs-row .knx-bp-select { max-width: 64px; }
.knx-kit.knx-kit .knx-fs-row .knx-mode-select { max-width: 78px; }
.knx-kit.knx-kit .knx-fs-value .knx-control, .knx-kit.knx-kit .knx-fs-value .knx-group { border-color: transparent; border-radius: 0 4px 4px 0; }
.knx-kit .knx-fs-value .knx-inline { padding: 0 6px; }
.knx-kit .knx-bp-clear { flex: 0 0 auto; }
.knx-kit .knx-follows { display: flex; align-items: center; min-height: 28px; padding-top: 0; padding-bottom: 0; color: var(--knx-text-faint); font-style: italic; font-size: 11.5px; cursor: not-allowed; background: var(--knx-bg-subtle); }

/* the binding priority table (binding-list.js + base.js frame()) */
.knx-kit .knx-bt { margin-top: 6px; border: 1px solid var(--knx-border-subtle); border-radius: 4px; overflow: hidden; }
.knx-kit .knx-bl { display: flex; flex-direction: column; }
.knx-kit .knx-bt-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 4px 4px 8px; background: var(--knx-bg-subtle); border-bottom: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-bt-title { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--knx-text-muted); }
.knx-kit.knx-kit .knx-bl-add { height: 22px; padding: 0 8px; font-size: 11px; gap: 4px; }
.knx-kit .knx-bt-body { max-height: 260px; overflow-y: auto; }
.knx-kit .knx-bt-empty { padding: 8px; font-size: 11px; color: var(--knx-text-faint); }
.knx-kit .knx-bt-row { display: grid; grid-template-columns: 26px minmax(84px, 112px) minmax(0, 1fr) auto; align-items: stretch; border-bottom: 1px solid var(--knx-border-subtle); min-height: 32px; }
.knx-kit .knx-bt-row > * { min-width: 0; }
.knx-kit .knx-bt-row > * + * { border-left: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-bt-static { border-bottom: 0; background: var(--knx-bg-subtle); }
.knx-kit .knx-bt-n { display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 600; color: var(--knx-text-muted); }
.knx-kit .knx-bt-kind { display: flex; align-items: center; font-size: 11.5px; padding: 0; }
.knx-kit .knx-bt-static .knx-bt-kind { padding: 0 8px; color: var(--knx-text-muted); }
.knx-kit.knx-kit .knx-bt-kind select { border: 0; border-radius: 0; background-color: transparent; font-size: 11.5px; height: 100%; }
.knx-kit .knx-bt-ref { display: flex; flex-direction: column; justify-content: center; padding: 3px 4px; gap: 3px; }
.knx-kit .knx-bt-ref .knx-field { margin: 0; }
/* a tag row of a binding list: the address on a button that opens the host's tag picker (src/sdk/fields/binding-list.js) */
.knx-kit .knx-bl-pick { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; text-align: left; cursor: pointer; }
.knx-kit .knx-bl-pick span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-bl-pick.knx-muted { color: var(--knx-text-muted, #6f6f6f); }
.knx-kit .knx-bt-act { display: flex; align-items: center; gap: 0; padding: 0 2px; }
.knx-kit .knx-bt-static .knx-bt-act { border-left: 0; }
.knx-kit .knx-bt-row.knx-dragging { opacity: .45; }
.knx-kit .knx-bt-row.knx-drop, .knx-kit .knx-bl-end.knx-drop { box-shadow: inset 0 2px 0 var(--knx-accent, #0f62fe); }
.knx-kit .knx-bl-end { min-height: 6px; }
.knx-kit .knx-bl-grip { cursor: grab; padding: 4px; color: var(--knx-text-faint); }
/* an expression source of a binding list (binding-list.js) */
.knx-kit .knx-binding-expr { display: flex; flex-direction: column; gap: 4px; }
/* a field's breakpoint chips (base.js frame, the 📱 of a field) */
    border: 1px solid var(--knx-border); border-radius: 9px; background: var(--knx-bg); color: var(--knx-text-faint); cursor: pointer; }
.knx-kit.knx-kit .knx-binding-expr textarea { width: 100%; box-sizing: border-box; resize: vertical; }
/* knx-align, knx-spacing (layout-widgets.js) */
.knx-kit .knx-align { display: grid; grid-template-columns: repeat(3, 22px); grid-template-rows: repeat(3, 22px); gap: 2px; padding: 3px; width: max-content;
    border: 1px solid var(--knx-border); border-radius: var(--knx-radius); background: var(--knx-bg); }
.knx-kit.knx-kit .knx-align-cell { display: flex; align-items: center; justify-content: center; padding: 0; margin: 0; border: none; border-radius: 3px; background: transparent; cursor: pointer; }
.knx-kit.knx-kit .knx-align-cell span { width: 4px; height: 4px; border-radius: 50%; background: var(--knx-text-muted, #999); }
.knx-kit.knx-kit .knx-align-cell:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-align-cell.knx-on span { width: 12px; height: 12px; border-radius: 2px; background: var(--knx-accent, #ff5722); }
.knx-kit .knx-spacing { display: flex; gap: 4px; align-items: center; }
.knx-kit.knx-kit .knx-spacing-input { flex: 1 1 0; min-width: 0; width: auto; }

/* ---- the inspector: knx-tree + editor pane (prop-tree/view.js) ---- */
.knx-kit .knx-pt { display: flex; flex-direction: column; height: var(--knx-pt-total, 560px); min-width: 0; }
.knx-kit .knx-pt-head { flex: 0 0 auto; display: grid; gap: 6px; padding: 0 0 6px; }
.knx-kit .knx-pt-searchrow { display: flex; align-items: center; gap: 4px; }
.knx-kit .knx-pt-searchrow knx-search { flex: 1 1 auto; min-width: 0; }
.knx-kit .knx-pt-sec { margin: 10px 0 2px; font-size: 11px; font-weight: 600; letter-spacing: 0.32px; color: var(--knx-text-muted); text-transform: uppercase; }
/* knx-search (search.js): the one search field: the Properties and Theme trees, the palettes, the Screens & Flows tree, the image list */
knx-search { display: block; min-width: 0; }
.knx-kit .knx-search { display: flex; align-items: center; gap: 6px; height: var(--knx-control-h); padding: 0 7px; margin: 0;
    background: var(--knx-bg); border: 1px solid var(--knx-border); border-radius: var(--knx-radius); color: var(--knx-text-faint); cursor: text; font-weight: normal; }
.knx-kit .knx-search:focus-within { border-color: var(--knx-focus); box-shadow: 0 0 0 1px var(--knx-focus); }
.knx-kit.knx-kit .knx-search input.knx-search-input { flex: 1 1 auto; min-width: 0; width: auto; height: 100%; margin: 0; padding: 0; border: none; outline: none; box-shadow: none;
    background: transparent; color: var(--knx-text-strong); font: inherit; font-size: 12px; }
.knx-kit .knx-search-hits { flex: 0 0 auto; font-size: 10.5px; color: var(--knx-text-faint); white-space: nowrap; }
.knx-kit .knx-pt-tree { flex: 1 1 auto; min-height: 90px; overflow: auto; outline: none; }
.knx-kit .knx-pt-tree:focus-visible { box-shadow: inset 0 0 0 1px var(--knx-focus); border-radius: var(--knx-radius); }
.knx-kit .knx-pt knx-tree .knx-tree { width: 100%; min-width: 0; }
.knx-kit .knx-pt .knx-tree-label { display: flex; align-items: center; gap: 4px; }
.knx-kit .knx-pt .knx-pt-k-group > .knx-tree-label { font-weight: 600; }
.knx-kit .knx-tree-value { flex: 0 1 auto; min-width: 0; max-width: 55%; margin-left: auto; overflow: hidden; }
.knx-kit .knx-tree-value + .knx-tree-actions { margin-left: 4px; }
.knx-kit .knx-pt-t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.knx-kit .knx-pt-val { display: flex; align-items: center; justify-content: flex-end; gap: 5px; min-width: 0; font-family: var(--knx-mono); font-size: 10.5px; color: var(--knx-text-muted); font-variant-numeric: tabular-nums; }
.knx-kit .knx-pt-count { color: var(--knx-text-faint); font-family: inherit; }
.knx-kit .knx-pt-none { color: var(--knx-text-faint); font-style: italic; font-family: var(--knx-font); }
.knx-kit .knx-pt-swatch { flex: 0 0 auto; width: 11px; height: 11px; border-radius: 2px; border: 1px solid var(--knx-border); }
.knx-kit .knx-pt-check { flex: 0 0 auto; position: relative; width: 11px; height: 11px; border-radius: 2px; border: 1px solid var(--knx-border); background: var(--knx-bg); }
.knx-kit .knx-pt-check.knx-on { background: var(--knx-accent); border-color: var(--knx-accent); }
.knx-kit .knx-pt-check.knx-on::after { content: ""; position: absolute; left: 2.5px; top: 1px; width: 3px; height: 6px; border: solid #fff; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); }
.knx-kit .knx-pt-mark { flex: 0 0 auto; color: var(--knx-accent); font-size: 11px; }
.knx-kit .knx-pt-bad { flex: 0 0 auto; color: var(--knx-error); font-size: 11px; }
.knx-kit .knx-pt-warn { flex: 0 0 auto; color: var(--knx-warn); font-size: 11px; }
.knx-kit .knx-pt mark { background: var(--knx-warn); color: #fff; border-radius: 2px; padding: 0 1px; }
.knx-kit .knx-pt-empty { padding: 14px 8px; font-size: 11px; color: var(--knx-text-faint); text-align: center; }
.knx-kit .knx-pt-split { flex: 0 0 auto; height: 8px; cursor: row-resize; touch-action: none; display: flex; align-items: center; justify-content: center;
    border-top: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-pt-split::after { content: ""; width: 26px; height: 2px; border-radius: 1px; background: var(--knx-border); }
.knx-kit .knx-pt-split:hover::after { background: var(--knx-accent); }
.knx-kit .knx-pt-pane { flex: 0 0 var(--knx-pt-pane-h, 280px); overflow: auto; padding: 8px 2px 0; min-width: 0; }
.knx-kit .knx-pt-panehead { display: flex; align-items: flex-start; gap: 6px; }
.knx-kit .knx-pt-panehead .knx-pt-crumb { flex: 1 1 auto; }
.knx-kit .knx-pt-crumb { display: flex; flex-wrap: wrap; gap: 0 5px; margin: 0 0 6px; font-size: 10.5px; color: var(--knx-text-faint); min-width: 0; }
.knx-kit .knx-pt-crumb span + span::before { content: "\\203A"; margin-right: 5px; }
.knx-kit .knx-pt-title { margin: 0 0 6px; font-size: 13px; font-weight: 600; color: var(--knx-text-strong); }
.knx-kit .knx-pt-items { border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); margin: 0 0 8px; }
.knx-kit .knx-pt-listrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px; min-height: 26px; padding: 0 4px 0 8px; border-top: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-pt-listrow:first-child { border-top: none; }
.knx-kit .knx-pt-listrow > .knx-pt-val { max-width: 150px; }
.knx-kit.knx-kit .knx-pt-go { margin: 0; padding: 3px 0; border: none; background: none; text-align: left; font: inherit; color: var(--knx-text-strong); cursor: pointer;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.knx-kit.knx-kit .knx-pt-go:hover { color: var(--knx-accent); text-decoration: underline; }
.knx-kit .knx-pt-tools { display: inline-flex; gap: 1px; }
.knx-kit .knx-pt-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 0 0 10px; }
.knx-kit.knx-kit .knx-pt-danger { color: var(--knx-error); }
.knx-kit .knx-pt-form > * { display: block; }
.knx-kit .knx-pt-dialogrow { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 4px 4px 4px 8px; border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); }
.knx-kit .knx-pt-dialogrow .knx-pt-t { flex: 1 1 auto; font-family: var(--knx-mono); font-size: 11px; }
.knx-kit.knx-kit .knx-btn.knx-primary { background: var(--knx-accent); border-color: var(--knx-accent); color: #fff; }
.knx-kit.knx-kit .knx-btn.knx-danger { color: var(--knx-danger, #da1e28); border-color: var(--knx-danger, #da1e28); }
.knx-kit .knx-dialog-foot .knx-btn.knx-left { margin-right: auto; }
.knx-kit.knx-kit .knx-btn.knx-pt-action.knx-on { border-color: var(--knx-accent); background: var(--knx-bg-selected); font-weight: 600; }
.knx-kit .knx-pt-info { margin: 0 0 8px; font-size: 11.5px; color: var(--knx-text-muted); }
/* knx-image-picker (image-picker.js): the current image as a button, the panel of thumbnails under it */
.knx-kit .knx-image { position: relative; }
.knx-kit.knx-kit .knx-image-current { display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; padding: 4px 6px; border: 1px solid var(--knx-border); border-radius: var(--knx-radius);
    background: var(--knx-field-bg, var(--knx-bg)); color: var(--knx-text); cursor: pointer; text-align: left; font: inherit; }
.knx-kit .knx-image-thumb { flex: 0 0 auto; width: 36px; height: 28px; border-radius: 3px; display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--knx-text-faint);
    background: repeating-conic-gradient(var(--knx-border-subtle) 0% 25%, var(--knx-bg) 0% 50%) 50% / 10px 10px; }
.knx-kit .knx-image-thumb img { max-width: 100%; max-height: 100%; object-fit: contain; }
.knx-kit .knx-image-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.knx-kit .knx-image-name.knx-empty { color: var(--knx-text-faint); }
.knx-kit .knx-image-panel { margin-top: 4px; border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); padding: 6px; background: var(--knx-bg-subtle, var(--knx-bg)); }
.knx-kit .knx-image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 6px; max-height: 220px; overflow: auto; margin: 6px 0; }
.knx-kit.knx-kit .knx-image-tile { display: flex; flex-direction: column; align-items: stretch; gap: 2px; padding: 3px; border: 1px solid transparent; border-radius: var(--knx-radius); background: var(--knx-bg); color: var(--knx-text); cursor: pointer; font: inherit; }
.knx-kit.knx-kit .knx-image-tile:hover { border-color: var(--knx-border); }
.knx-kit.knx-kit .knx-image-tile.knx-on { border-color: var(--knx-accent); box-shadow: 0 0 0 1px var(--knx-accent); }
.knx-kit .knx-image-tile .knx-image-thumb { width: 100%; height: 48px; }
.knx-kit .knx-image-tile span { font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.knx-kit .knx-image-foot { display: flex; gap: 6px; align-items: center; }
.knx-kit .knx-image-foot .knx-image-url { flex: 1 1 auto; min-width: 0; }
.knx-kit .knx-image-none { font-size: 11px; color: var(--knx-text-faint); padding: 8px 2px; }
/* knx-virtual-list: as tall as all its rows, only the rows in sight are made, each at its place */
.knx-vlist { display: block; overflow-y: auto; position: relative; outline: none; contain: strict; min-height: 0; }
.knx-vlist:focus-visible { box-shadow: inset 0 0 0 2px var(--knx-focus); }
.knx-vlist-space { position: relative; width: 100%; }
.knx-vlist-row { position: absolute; left: 0; right: 0; box-sizing: border-box; overflow: hidden; cursor: pointer; border-bottom: 1px solid var(--knx-border-subtle); }
.knx-vlist-row:hover { background: var(--knx-bg-hover); }
.knx-vlist-row.knx-on { background: var(--knx-bg-selected); box-shadow: inset 3px 0 0 var(--knx-accent); }
.knx-vlist-empty { padding: 16px; color: var(--knx-text-muted); }

/* ---- knx-menu: nested dropdown menu button (IBM Carbon softened: cascading, tree, rich, columns) ---- */
knx-menu { display: inline-block; position: relative; }
.knx-kit .knx-menu-root { position: relative; display: inline-block; }
.knx-kit.knx-kit .knx-menu-trigger {
  height: 32px; padding: 0 12px; gap: 8px; font-size: 12.5px; font-weight: 500; letter-spacing: 0.16px;
  background: var(--knx-bg-subtle); color: var(--knx-text-strong); border: 1px solid var(--knx-border); border-radius: var(--knx-radius);
  transition: background-color 110ms ease, border-color 110ms ease, box-shadow 110ms ease;
}
.knx-kit.knx-kit .knx-menu-trigger:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-menu-trigger:focus-visible { outline: none; border-color: var(--knx-focus); box-shadow: inset 0 0 0 1px var(--knx-focus), inset 0 0 0 2px var(--knx-bg); }
.knx-kit.knx-kit .knx-menu-trigger.knx-on { border-color: var(--knx-accent); box-shadow: inset 0 0 0 1px var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-trigger.knx-primary { background: var(--knx-accent); border-color: var(--knx-accent); color: var(--knx-accent-text, #fff); }
.knx-kit.knx-kit .knx-menu-trigger.knx-primary:hover:not(:disabled) { filter: brightness(0.92); background: var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-trigger.knx-menu-ghost { background: transparent; border-color: transparent; color: var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-trigger.knx-menu-ghost:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-menu-trigger.knx-menu-icon-only { width: 32px; padding: 0; justify-content: center; }
.knx-kit .knx-menu-caret { font-size: 10px; opacity: 0.8; margin-left: 4px; transition: transform 110ms ease; }
.knx-kit .knx-menu-trigger.knx-on .knx-menu-caret { transform: rotate(180deg); }

.knx-kit .knx-menu-popover { position: absolute; z-index: 10050; top: calc(100% + 2px); left: 0; }
.knx-kit .knx-menu-popover.knx-menu-end { left: auto; right: 0; }
.knx-kit .knx-menu-popover.knx-menu-top { top: auto; bottom: calc(100% + 2px); }

/* shared Carbon menu primitives */
.knx-kit .knx-menu-sep { height: 1px; background: var(--knx-border-subtle); margin: 4px 0; }
.knx-kit .knx-menu-grp { padding: 6px 12px 3px; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.32px; color: var(--knx-text-muted); user-select: none; }
.knx-kit .knx-menu-ico { flex: 0 0 16px; width: 16px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; color: var(--knx-text-muted); }
.knx-kit .knx-menu-check-ico { color: var(--knx-accent); font-size: 11px; }
.knx-kit .knx-menu-lbl { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.knx-kit .knx-menu-kbd { flex: 0 0 auto; font-family: var(--knx-mono); font-size: 10.5px; color: var(--knx-text-faint); margin-left: 12px; }
.knx-kit .knx-menu-sub-ico { flex: 0 0 auto; font-size: 12px; color: var(--knx-text-muted); margin-left: 6px; }
.knx-kit .knx-menu-pill { flex: 0 0 auto; font-family: var(--knx-mono); font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 10px; background: var(--knx-bg-selected); color: var(--knx-text-strong); }
.knx-kit .knx-menu-empty { padding: 14px 12px; font-size: 12px; color: var(--knx-text-faint); text-align: center; }

/* variant 1: Classic Carbon Cascading Flyout */
.knx-kit .knx-menu-item-wrap { position: relative; }
.knx-kit .knx-menu-panel { min-width: 212px; background: var(--knx-bg-subtle); border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); box-shadow: 0 2px 6px rgba(0,0,0,0.20); padding: 4px 0; }
:root[data-theme="dark"] .knx-kit .knx-menu-panel { box-shadow: 0 4px 12px rgba(0,0,0,0.65); }
.knx-kit .knx-menu-subpanel { position: absolute; top: -5px; left: calc(100% - 1px); z-index: 10051; }
.knx-kit .knx-menu-end .knx-menu-subpanel { left: auto; right: calc(100% - 1px); }
.knx-kit.knx-kit .knx-menu-row {
  position: relative; display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; margin: 0; padding: 0 12px;
  font-family: inherit; font-size: 12.5px; font-weight: 400; letter-spacing: 0.16px; color: var(--knx-text); background: transparent;
  border: none; border-radius: 0; cursor: pointer; box-shadow: none; text-align: left;
  transition: background-color 90ms ease, color 90ms ease;
}
.knx-kit.knx-kit .knx-menu-row:hover:not(:disabled), .knx-kit.knx-kit .knx-menu-row.knx-hover:not(:disabled) { background: var(--knx-bg-hover); color: var(--knx-text-strong); }
.knx-kit.knx-kit .knx-menu-row.knx-on { background: var(--knx-bg-selected); color: var(--knx-text-strong); box-shadow: inset 3px 0 0 var(--knx-accent); font-weight: 600; }
.knx-kit.knx-kit .knx-menu-row.knx-on .knx-menu-ico, .knx-kit.knx-kit .knx-menu-row.knx-on .knx-menu-sub-ico { color: var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-row.knx-danger { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-row.knx-danger .knx-menu-ico { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-row.knx-danger:hover:not(:disabled) { background: var(--knx-error); color: #ffffff; }
.knx-kit.knx-kit .knx-menu-row.knx-danger:hover:not(:disabled) .knx-menu-ico, .knx-kit.knx-kit .knx-menu-row.knx-danger:hover:not(:disabled) .knx-menu-kbd { color: #ffffff; }
.knx-kit.knx-kit .knx-menu-row.knx-disabled, .knx-kit.knx-kit .knx-menu-row:disabled { opacity: 0.42; cursor: not-allowed; }

/* variant 4: Rich Cascading Menu (Carbon tiles + descriptions) */
.knx-kit .knx-menu-rich-panel { min-width: 236px; padding: 4px; border-radius: var(--knx-radius); }
.knx-kit .knx-menu-rich-panel .knx-menu-subpanel { top: -5px; left: calc(100% + 4px); }
.knx-kit .knx-menu-end .knx-menu-rich-panel .knx-menu-subpanel { left: auto; right: calc(100% + 4px); }
.knx-kit .knx-menu-rich-panel .knx-menu-sep { margin: 4px 4px; }
.knx-kit .knx-menu-rich-panel .knx-menu-grp { padding: 5px 8px 3px; }
.knx-kit.knx-kit .knx-menu-rich-row {
  display: flex; align-items: center; gap: 10px; width: 100%; margin: 0; padding: 7px 8px;
  font-family: inherit; color: var(--knx-text-strong); background: transparent;
  border: none; border-radius: var(--knx-radius); cursor: pointer; box-shadow: none; text-align: left;
  transition: background-color 90ms ease;
}
.knx-kit .knx-menu-rich-panel .knx-menu-item-wrap + .knx-menu-item-wrap { margin-top: 1px; }
.knx-kit .knx-menu-rich-ico {
  flex: 0 0 26px; width: 26px; height: 26px; border-radius: var(--knx-radius);
  background: var(--knx-bg); border: 1px solid var(--knx-border-subtle); color: var(--knx-text-muted);
  display: inline-flex; align-items: center; justify-content: center; font-size: 12px;
}
.knx-kit .knx-menu-rich-txt { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.knx-kit .knx-menu-rich-ttl { font-size: 12.5px; font-weight: 600; line-height: 1.25; display: flex; align-items: center; gap: 6px; }
.knx-kit .knx-menu-rich-desc { font-size: 11px; color: var(--knx-text-muted); line-height: 1.3; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.knx-kit .knx-menu-kbd-pill { flex: 0 0 auto; font-family: var(--knx-mono); font-size: 10px; color: var(--knx-text-muted); background: var(--knx-bg); border: 1px solid var(--knx-border-subtle); padding: 1px 5px; border-radius: 3px; }
.knx-kit.knx-kit .knx-menu-rich-row:hover:not(:disabled), .knx-kit.knx-kit .knx-menu-rich-row.knx-hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-on { background: var(--knx-bg-selected); box-shadow: inset 3px 0 0 var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-on .knx-menu-rich-ico { background: var(--knx-accent); border-color: var(--knx-accent); color: var(--knx-accent-text, #fff); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-on .knx-menu-rich-ttl, .knx-kit.knx-kit .knx-menu-rich-row.knx-on .knx-menu-sub-ico { color: var(--knx-text-strong); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger .knx-menu-rich-ico { background: rgba(218, 30, 40, 0.12); border-color: transparent; color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger .knx-menu-rich-ttl { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger:hover:not(:disabled) { background: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger:hover:not(:disabled) .knx-menu-rich-ttl,
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger:hover:not(:disabled) .knx-menu-rich-desc { color: #ffffff; }
.knx-kit.knx-kit .knx-menu-rich-row.knx-danger:hover:not(:disabled) .knx-menu-rich-ico { background: rgba(255,255,255,0.2); color: #ffffff; }
.knx-kit.knx-kit .knx-menu-rich-row.knx-disabled, .knx-kit.knx-kit .knx-menu-rich-row:disabled { opacity: 0.42; cursor: not-allowed; }

/* variant 3: Inline Accordion Tree Menu (Carbon tree) */
.knx-kit .knx-menu-tree-card { width: 280px; background: var(--knx-bg-subtle); border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); box-shadow: 0 2px 6px rgba(0,0,0,0.20); overflow: hidden; }
:root[data-theme="dark"] .knx-kit .knx-menu-tree-card { box-shadow: 0 4px 12px rgba(0,0,0,0.65); }
.knx-kit .knx-menu-search { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border-bottom: 1px solid var(--knx-border); background: var(--knx-bg); color: var(--knx-text-faint); font-size: 12px; }
.knx-kit .knx-menu-search:focus-within { box-shadow: inset 0 0 0 2px var(--knx-focus); }
.knx-kit.knx-kit .knx-menu-search input { flex: 1 1 auto; min-width: 0; border: none; outline: none; background: transparent; color: var(--knx-text-strong); font: inherit; font-size: 12.5px; padding: 0; margin: 0; box-shadow: none; }
.knx-kit .knx-menu-search input::placeholder { color: var(--knx-placeholder); }
.knx-kit .knx-menu-tree-body { padding: 4px 0; max-height: 320px; overflow-y: auto; overscroll-behavior: contain; }
.knx-kit.knx-kit .knx-menu-tree-row {
  display: flex; align-items: center; gap: 7px; width: 100%; height: 30px; margin: 0; padding: 0 10px;
  font-family: inherit; font-size: 12.5px; color: var(--knx-text); background: transparent;
  border: none; border-radius: 0; cursor: pointer; box-shadow: none; text-align: left;
}
.knx-kit.knx-kit .knx-menu-tree-row:hover:not(:disabled), .knx-kit.knx-kit .knx-menu-tree-row.knx-hover:not(:disabled) { background: var(--knx-bg-hover); color: var(--knx-text-strong); }
.knx-kit.knx-kit .knx-menu-tree-row.knx-branch-open { font-weight: 600; color: var(--knx-text-strong); }
.knx-kit.knx-kit .knx-menu-tree-row.knx-on { background: var(--knx-bg-selected); color: var(--knx-text-strong); box-shadow: inset 3px 0 0 var(--knx-accent); font-weight: 600; }
.knx-kit.knx-kit .knx-menu-tree-row.knx-on .knx-menu-ico { color: var(--knx-accent); }
.knx-kit.knx-kit .knx-menu-tree-row.knx-danger { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-tree-row.knx-danger .knx-menu-ico { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-tree-row.knx-danger:hover:not(:disabled) { background: var(--knx-error); color: #ffffff; }
.knx-kit.knx-kit .knx-menu-tree-row.knx-danger:hover:not(:disabled) .knx-menu-ico { color: #ffffff; }
.knx-kit.knx-kit .knx-menu-tree-row.knx-disabled, .knx-kit.knx-kit .knx-menu-tree-row:disabled { opacity: 0.42; cursor: not-allowed; }
.knx-kit .knx-menu-tree-car { flex: 0 0 10px; width: 10px; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; color: var(--knx-text-muted); }
.knx-kit .knx-menu-cnt { flex: 0 0 auto; font-family: var(--knx-mono); font-size: 10px; color: var(--knx-text-muted); background: var(--knx-bg); border: 1px solid var(--knx-border-subtle); padding: 0 5px; border-radius: 9px; }
.knx-kit .knx-menu-tree-children { margin-left: 14px; padding-left: 4px; border-left: 1px solid var(--knx-border-subtle); }
.knx-kit .knx-menu-tree-foot { border-top: 1px solid var(--knx-border-subtle); background: var(--knx-bg); padding: 0; }
.knx-kit.knx-kit .knx-menu-foot-btn {
  display: flex; align-items: center; justify-content: space-between; width: 100%; height: 32px; margin: 0; padding: 0 12px;
  font-family: inherit; font-size: 12px; font-weight: 500; color: var(--knx-text-strong); background: transparent;
  border: none; border-radius: 0; cursor: pointer; box-shadow: none;
}
.knx-kit.knx-kit .knx-menu-foot-btn:hover:not(:disabled) { background: var(--knx-bg-hover); }
.knx-kit.knx-kit .knx-menu-foot-btn.knx-danger { color: var(--knx-error); }
.knx-kit.knx-kit .knx-menu-foot-btn.knx-danger:hover:not(:disabled) { background: var(--knx-error); color: #ffffff; }
.knx-kit.knx-kit .knx-menu-foot-btn.knx-danger:hover:not(:disabled) .knx-menu-kbd { color: #ffffff; }
.knx-kit .knx-menu-foot-left { display: inline-flex; align-items: center; gap: 8px; }

/* variant 5: Miller Columns Multi-Pane Popover (Carbon layered) */
.knx-kit .knx-menu-cols-card { background: var(--knx-bg-subtle); border: 1px solid var(--knx-border-subtle); border-radius: var(--knx-radius); box-shadow: 0 2px 6px rgba(0,0,0,0.20); overflow: hidden; min-width: 212px; }
:root[data-theme="dark"] .knx-kit .knx-menu-cols-card { box-shadow: 0 4px 12px rgba(0,0,0,0.65); }
.knx-kit .knx-menu-cols-bar { display: flex; align-items: center; gap: 6px; padding: 7px 12px; background: var(--knx-bg); border-bottom: 1px solid var(--knx-border-subtle); font-size: 11.5px; color: var(--knx-text-muted); white-space: nowrap; }
.knx-kit .knx-menu-cols-bar b { color: var(--knx-text-strong); font-weight: 600; }
.knx-kit .knx-menu-cols-bar-ico { color: var(--knx-accent); }
.knx-kit .knx-menu-cols-sep { color: var(--knx-text-faint); }
.knx-kit.knx-kit .knx-menu-cols-crumb { margin: 0; padding: 0; border: none; background: transparent; color: var(--knx-accent); font: inherit; cursor: pointer; box-shadow: none; }
.knx-kit.knx-kit .knx-menu-cols-crumb:hover { text-decoration: underline; }
.knx-kit .knx-menu-cols-grid { display: grid; grid-template-columns: repeat(var(--knx-menu-cols, 1), minmax(186px, 210px)); min-height: 192px; max-height: 320px; }
.knx-kit .knx-menu-col { padding: 4px 0; border-right: 1px solid var(--knx-border-subtle); overflow-y: auto; overscroll-behavior: contain; }
.knx-kit .knx-menu-col:last-child { border-right: none; }
.knx-kit .knx-menu-col-head { padding: 4px 12px 6px; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.32px; color: var(--knx-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.knx-kit .knx-menu-cols-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 12px; border-top: 1px solid var(--knx-border-subtle); background: var(--knx-bg); font-family: var(--knx-mono); font-size: 10px; color: var(--knx-text-muted); white-space: nowrap; }
`;

export function ensureStyles(doc) {
    doc = doc || document;
    if (doc.getElementById("knx-kit-styles")) return;
    var style = doc.createElement("style");
    style.id = "knx-kit-styles";
    style.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(style);
}
