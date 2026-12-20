// @kufayeka/nexa-kit: Lit web components (knx-*), the behaviour of the larger ones from zag.js, CodeMirror 6 for code, one set of design tokens.
//   import "@kufayeka/nexa-kit";          defines every knx-* element once and puts the helpers on window.KnxKit
import "./code/knx-code-editor.js";
import { setHost, getHost, KitElement, str, icon } from "./kit/base.js";
import { ensureStyles } from "./kit/styles.js";
import { KnxText, KnxTextarea, KnxNumber, KnxSelect, KnxSegmented, KnxCombobox, KnxCheckbox, KnxToggle, KnxSlider, KnxColor } from "./kit/inputs.js";
import { KnxCode, KnxTag, KnxList, KnxStateSwitcher, KnxAlert, KnxBadge, KnxField, KnxSection, KnxTabs, KnxTab, KnxRow } from "./kit/composite.js";
import { KnxTree } from "./kit/tree.js";
import { KnxTreePanel } from "./kit/tree-panel.js";
import { KnxSearch } from "./kit/search.js";
import { KnxVirtualList } from "./kit/virtual-list.js";
import { KnxInspector, KnxEditableList, editableList, aboutPane, shortValue } from "./kit/inspector.js";
import { KnxProblems, createReport, issueLines, worstLevel } from "./kit/issues.js";
import { KnxAlign, KnxSpacing } from "./kit/layout-widgets.js";
import { KnxImagePicker } from "./kit/image-picker.js";
import { KnxMenu } from "./kit/menu.js";
import { openDialog, openDialogs } from "./kit/open-dialog.js";
import { ZagController, spread } from "./shell/zag.js";
import { KnxElement } from "./shell/element.js";
import { KnxDialog, setDialogOptions, ensureDialogStyles } from "./shell/dialog.js";
import { KnxAsk, askText, askConfirm, setAskOptions } from "./shell/ask.js";
import { KnxToasts, KnxNotifyButton, toast, notify, setToastOptions, ensureToastStyles } from "./shell/toasts.js";
import { frame, saveBar, ensureFrameStyles } from "./shell/frame.js";
import { KnxDock, ensureDockStyles } from "./shell/dock.js";
import { KnxCodeField, setCodeFieldOptions, ensureCodeFieldStyles } from "./shell/code-field.js";
import * as CanvasMath from "./canvas/canvas-math.js";
import KnxGraph from "./canvas/graph.js";
import KnxHistory from "./canvas/history.js";
import { KnxFlowCanvas, setFlowCanvasOptions, ensureFlowCanvasStyles } from "./canvas/flow-canvas.js";
import { KnxDebug, setDebugOptions, ensureDebugStyles } from "./shell/debug.js";
import { KnxDbgValue, KnxDbgChunk, decodeObject } from "./shell/debug-object.js";
import { jsonSchemaSource, jsonPlace, suggestionsAt, wordsSource } from "./code/json-completions.js";

export const ELEMENTS = {
    "knx-text": KnxText, "knx-textarea": KnxTextarea, "knx-number": KnxNumber, "knx-select": KnxSelect, "knx-segmented": KnxSegmented, "knx-combobox": KnxCombobox,
    "knx-checkbox": KnxCheckbox, "knx-toggle": KnxToggle, "knx-slider": KnxSlider, "knx-color": KnxColor,
    "knx-code": KnxCode, "knx-tag": KnxTag, "knx-list": KnxList, "knx-state-switcher": KnxStateSwitcher, "knx-alert": KnxAlert, "knx-badge": KnxBadge, "knx-field": KnxField,
    "knx-section": KnxSection, "knx-tabs": KnxTabs, "knx-tab": KnxTab, "knx-row": KnxRow,
    "knx-tree": KnxTree, "knx-tree-panel": KnxTreePanel, "knx-search": KnxSearch, "knx-inspector": KnxInspector, "knx-editable-list": KnxEditableList, "knx-virtual-list": KnxVirtualList, "knx-problems": KnxProblems,
    "knx-align": KnxAlign, "knx-spacing": KnxSpacing, "knx-image-picker": KnxImagePicker, "knx-menu": KnxMenu
};

/** Defines every knx-* element that is not defined yet (so the kit of the Nexa dashboard, when it is in the page first, keeps its own). */
export function defineAll() {
    ensureStyles();
    Object.keys(ELEMENTS).forEach((tag) => { if (!customElements.get(tag)) customElements.define(tag, ELEMENTS[tag]); });
}
defineAll();

export { createReport, issueLines, worstLevel, KnxProblems, openDialog, openDialogs, KnxAlign, KnxSpacing, KnxImagePicker, KnxMenu, setHost, getHost, KitElement, KnxElement, ZagController, spread, KnxDialog, KnxAsk, askText, askConfirm, setDialogOptions, setAskOptions, ensureDialogStyles, KnxToasts, KnxNotifyButton, toast, notify, setToastOptions, ensureToastStyles, frame, saveBar, ensureFrameStyles, KnxDock, ensureDockStyles, KnxCodeField, setCodeFieldOptions, ensureCodeFieldStyles, CanvasMath, KnxGraph, KnxHistory, KnxFlowCanvas, setFlowCanvasOptions, ensureFlowCanvasStyles, KnxDebug, setDebugOptions, ensureDebugStyles, KnxDbgValue, KnxDbgChunk, decodeObject, str, icon, ensureStyles, editableList, aboutPane, shortValue, jsonSchemaSource, jsonPlace, suggestionsAt, wordsSource };
// inside Node-RED the Nexa dashboard may have defined these already: the first kit in the page stays (same names, same API)
if (typeof window !== "undefined" && !window.KnxKit) window.KnxKit = { ELEMENTS, createReport, issueLines, worstLevel, openDialog, openDialogs, editableList, aboutPane, shortValue, defineAll, setHost, getHost, KitElement, KnxElement, ZagController, spread, KnxDialog, KnxAsk, askText, askConfirm, setDialogOptions, setAskOptions, KnxToasts, KnxNotifyButton, toast, notify, setToastOptions, frame, saveBar, ensureFrameStyles, KnxDock, ensureDockStyles, KnxCodeField, setCodeFieldOptions, ensureCodeFieldStyles, CanvasMath, KnxGraph, KnxHistory, KnxFlowCanvas, setFlowCanvasOptions, ensureFlowCanvasStyles, KnxDebug, setDebugOptions, ensureDebugStyles, KnxDbgValue, KnxDbgChunk, decodeObject, ensureStyles, KnxMenu, elements: Object.keys(ELEMENTS) };
