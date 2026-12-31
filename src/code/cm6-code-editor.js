import { EditorState, RangeSetBuilder } from "@codemirror/state";
import { EditorView, ViewPlugin, Decoration, hoverTooltip, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle, HighlightStyle, bracketMatching, indentOnInput } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { javascript, javascriptLanguage, scopeCompletionSource } from "@codemirror/lang-javascript";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { sql, PostgreSQL } from "@codemirror/lang-sql";
import { linter } from "@codemirror/lint";

// CodeMirror 6 — deliberately not RED.editor.createEditor (ace/monaco). See
// lit-code-dialog.js / function-dialog.js for the full incident history: a
// severe Ctrl+A -> Ctrl+C -> Ctrl+V freeze survived three targeted Monaco
// fixes, so those two dialogs were rewritten to a plain <textarea> as a
// guaranteed-safe fallback. This module brings syntax highlighting and
// custom autocomplete back via CM6 instead, which has a fundamentally
// simpler architecture than Monaco: no shared global mutable TypeScript
// compiler-options state, no language-service worker — no moving part in
// the same class as whatever caused the Monaco freeze. There's still no
// TypeScript type-checking here (CM6's javascript() is a parser/highlighter,
// not a language service) — that's intentional, not a missing feature.
//
// Assembled by hand (not CM6's own `basicSetup` bundle) so a custom
// the editor's own completion sources are ADDED to the language's (see
// addCompletionSources), without fighting basicSetup's baked-in `autocompletion()`.
//
// Used through <knx-code-editor> (knx-code-editor.js), which puts it in a shadow root.

// defaultHighlightStyle has colours for a LIGHT surface only (dark blue / purple on a dark background is unreadable): on a dark Node-RED theme
// the editor uses this palette instead. Which one is decided from the real background behind the editor.
var DARK_HIGHLIGHT = HighlightStyle.define([
    { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: "#c678dd" },
    { tag: [t.string, t.special(t.string), t.regexp], color: "#98c379" },
    { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color], color: "#d19a66" },
    { tag: [t.comment, t.lineComment, t.blockComment], color: "#7f848e", fontStyle: "italic" },
    { tag: [t.function(t.variableName), t.function(t.propertyName), t.labelName], color: "#61afef" },
    { tag: [t.propertyName, t.attributeName], color: "#e5c07b" },
    { tag: [t.variableName, t.name, t.tagName], color: "#e06c75" },
    { tag: [t.className, t.typeName, t.namespace], color: "#e5c07b" },
    { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: "#56b6c2" },
    { tag: t.invalid, color: "#ff6b6b" }
]);

var EDITOR_BACKGROUND = "var(--knx-bg)";

/** Whether the editor's own background (EDITOR_BACKGROUND, as it resolves inside `el`) is dark: luminance below ~45%. */
export function isDarkSurface(el) {
    var probe = null;
    try {
        // the colour the editor will PAINT: the same declaration as its theme's background, resolved here
        probe = document.createElement("div");
        probe.style.cssText = "position:absolute;visibility:hidden;width:0;height:0;background-color:" + EDITOR_BACKGROUND;
        el.appendChild(probe);
        var m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(window.getComputedStyle(probe).backgroundColor || "");
        if (m) return (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255 < 0.45;
    } catch (err) { /* no DOM: light */ } finally { if (probe && probe.parentNode) probe.parentNode.removeChild(probe); }
    return false;
}

function themeExtension(dark) {
    return EditorView.theme({
        "&": {
            color: "var(--knx-text)",
            backgroundColor: EDITOR_BACKGROUND,
            border: "1px solid var(--knx-border-subtle)",
            height: "100%",
            boxSizing: "border-box"
        },
        "&.cm-focused": {
            outline: "none",
            borderColor: "var(--knx-border)"
        },
        // Node-RED's form css styles every div[contenteditable] as a text field (.red-ui-editor div[contenteditable="true"]: inline-block, height 34px,
        // width 206px, padding, border, radius, margin-bottom, white background, 14px sans font, line-height 20px; and a border on :focus) and
        // CM6's .cm-content is one. The selector is made MORE specific than that rule, and each of those properties is put back, so the content
        // is the plain full-width, monospace, transparent text area CM6 means it to be.
        "&.cm-editor .cm-content[contenteditable]": {
            display: "block", boxSizing: "border-box", width: "auto", height: "auto", minHeight: "100%",
            margin: "0", padding: "4px 0", border: "0", borderRadius: "0", boxShadow: "none", verticalAlign: "baseline",
            fontFamily: "Consolas, Monaco, 'Courier New', monospace", fontSize: "13px", lineHeight: "1.4",
            backgroundColor: "transparent", color: "inherit"
        },
        "&.cm-editor .cm-content[contenteditable]:focus": { border: "0", boxShadow: "none", outline: "none" },
        ".cm-gutters": {
            backgroundColor: "var(--knx-bg-subtle)",
            color: "var(--knx-text-faint)",
            border: "none"
        },
        ".cm-scroller": { overflow: "auto" },
        // Lit html`...` / svg`...` template syntax highlighting (overrides plain TemplateString color inside html`...`)
        ".cm-lit-text, .cm-lit-text span": { color: dark ? "#d4d4d4" : "#161616" },
        ".cm-lit-tag, .cm-lit-tag span": { color: dark ? "#e06c75" : "#047857", fontWeight: "600" },
        ".cm-lit-punct, .cm-lit-punct span": { color: dark ? "#7f848e" : "#6f6f6f" },
        ".cm-lit-attr, .cm-lit-attr span": { color: dark ? "#d19a66" : "#0f62fe" },
        ".cm-lit-val, .cm-lit-val span": { color: dark ? "#98c379" : "#c2410c" },
        ".cm-lit-event, .cm-lit-event span": { color: dark ? "#c678dd" : "#7c3aed", fontWeight: "600" },
        ".cm-lit-prop, .cm-lit-prop span": { color: dark ? "#56b6c2" : "#0e7490", fontWeight: "600" },
        ".cm-lit-bool, .cm-lit-bool span": { color: dark ? "#e5c07b" : "#b45309", fontWeight: "600" },
        ".cm-lit-expr, .cm-lit-expr span": { color: dark ? "#e06c75" : "#be185d", fontWeight: "600" },
        ".cm-lit-comment, .cm-lit-comment span": { color: dark ? "#7f848e" : "#6f6f6f", fontStyle: "italic" }
    }, { dark: !!dark });
}

var LIT_MARKS = {
    text: Decoration.mark({ class: "cm-lit-text" }),
    tag: Decoration.mark({ class: "cm-lit-tag" }),
    punct: Decoration.mark({ class: "cm-lit-punct" }),
    attr: Decoration.mark({ class: "cm-lit-attr" }),
    val: Decoration.mark({ class: "cm-lit-val" }),
    event: Decoration.mark({ class: "cm-lit-event" }),
    prop: Decoration.mark({ class: "cm-lit-prop" }),
    bool: Decoration.mark({ class: "cm-lit-bool" }),
    expr: Decoration.mark({ class: "cm-lit-expr" }),
    comment: Decoration.mark({ class: "cm-lit-comment" })
};

/**
 * Scans JS source for Lit `html\`...\`` and `svg\`...\`` tagged template literals and produces CM6 mark decorations
 * for HTML tags, attributes, `@event`, `.prop`, `?boolean`, attribute values, comments and `${...}` delimiters,
 * while leaving JS code inside `${...}` untouched so CM6's JavaScript highlighter styles it normally.
 */
function buildLitDecorations(text) {
    var ranges = [];
    var n = text.length;
    var add = function (from, to, kind) { if (to > from) ranges.push({ from: from, to: to, mark: LIT_MARKS[kind] }); };

    // Find every `html\`` or `svg\`` outside JS comments and plain strings.
    var i = 0;
    while (i < n) {
        var ch = text[i];
        if (ch === "/" && text[i + 1] === "/") { while (i < n && text[i] !== "\n") i++; continue; }
        if (ch === "/" && text[i + 1] === "*") { i += 2; while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; continue; }
        if (ch === "'" || ch === '"') {
            var q = ch; i++;
            while (i < n && text[i] !== q) { if (text[i] === "\\") i++; i++; }
            i++; continue;
        }
        // Check for word boundary + (html|svg) + optional space + `
        if ((ch === "h" || ch === "s") && (i === 0 || !/[A-Za-z0-9_$]/.test(text[i - 1]))) {
            var kw = text.startsWith("html", i) ? "html" : text.startsWith("svg", i) ? "svg" : "";
            if (kw) {
                var j = i + kw.length;
                while (j < n && (text[j] === " " || text[j] === "\t")) j++;
                if (text[j] === "`") {
                    add(j, j + 1, "punct");
                    i = scanLitTemplate(text, j + 1, add);
                    continue;
                }
            }
        }
        i++;
    }
    ranges.sort(function (a, b) { return a.from - b.from || a.to - b.to; });
    var builder = new RangeSetBuilder();
    var lastEnd = 0;
    for (var r = 0; r < ranges.length; r++) {
        if (ranges[r].from >= lastEnd) {
            builder.add(ranges[r].from, ranges[r].to, ranges[r].mark);
            lastEnd = ranges[r].to;
        }
    }
    return builder.finish();
}

function scanLitTemplate(text, start, add) {
    var n = text.length;
    var i = start;
    var inTag = false;
    var inAttrQuote = "";
    var textStart = start;
    var flushText = function (end) { if (!inTag && !inAttrQuote && end > textStart) add(textStart, end, "text"); textStart = end; };

    while (i < n) {
        if (text[i] === "\\") { i += 2; continue; }
        if (text[i] === "`") {
            flushText(i);
            add(i, i + 1, "punct");
            return i + 1;
        }
        if (text[i] === "$" && text[i + 1] === "{") {
            if (inAttrQuote) add(textStart, i, "val"); else flushText(i);
            add(i, i + 2, "expr");
            i = skipJsExpression(text, i + 2);
            if (i <= n && text[i - 1] === "}") add(i - 1, i, "expr");
            textStart = i;
            continue;
        }
        if (inAttrQuote) {
            if (text[i] === inAttrQuote) {
                add(textStart, i + 1, "val");
                inAttrQuote = "";
                i++; textStart = i;
            } else {
                i++;
            }
            continue;
        }
        if (!inTag) {
            if (text.startsWith("<!--", i)) {
                flushText(i);
                var endC = text.indexOf("-->", i + 4);
                var toC = endC < 0 ? n : endC + 3;
                add(i, toC, "comment");
                i = toC; textStart = i; continue;
            }
            if (text[i] === "<" && /[A-Za-z/!]/.test(text[i + 1] || "")) {
                flushText(i);
                var closeTag = text[i + 1] === "/";
                var pEnd = closeTag ? i + 2 : i + 1;
                add(i, pEnd, "punct");
                var tStart = pEnd;
                while (pEnd < n && /[A-Za-z0-9_-]/.test(text[pEnd])) pEnd++;
                add(tStart, pEnd, "tag");
                inTag = true;
                i = pEnd; textStart = i; continue;
            }
            i++;
        } else {
            if (text[i] === "/" && text[i + 1] === ">") {
                add(i, i + 2, "punct"); inTag = false; i += 2; textStart = i; continue;
            }
            if (text[i] === ">") {
                add(i, i + 1, "punct"); inTag = false; i++; textStart = i; continue;
            }
            if (text[i] === '"' || text[i] === "'") {
                inAttrQuote = text[i]; textStart = i; i++; continue;
            }
            if (text[i] === "=") {
                add(i, i + 1, "punct"); i++; continue;
            }
            if (/[A-Za-z0-9_@.?:-]/.test(text[i])) {
                var aStart = i;
                while (i < n && /[A-Za-z0-9_@.?:-]/.test(text[i])) i++;
                var first = text[aStart];
                var kind = first === "@" ? "event" : first === "." ? "prop" : first === "?" ? "bool" : "attr";
                add(aStart, i, kind);
                continue;
            }
            i++;
        }
    }
    flushText(n);
    return n;
}

function skipJsExpression(text, start) {
    var n = text.length, i = start, depth = 1;
    while (i < n && depth > 0) {
        var ch = text[i];
        if (ch === "'" || ch === '"') {
            var q = ch; i++;
            while (i < n && text[i] !== q) { if (text[i] === "\\") i++; i++; }
            i++; continue;
        }
        if (ch === "`") {
            i++;
            while (i < n && text[i] !== "`") {
                if (text[i] === "\\") { i += 2; continue; }
                if (text[i] === "$" && text[i + 1] === "{") { i = skipJsExpression(text, i + 2); continue; }
                i++;
            }
            i++; continue;
        }
        if (ch === "/" && text[i + 1] === "/") { while (i < n && text[i] !== "\n") i++; continue; }
        if (ch === "/" && text[i + 1] === "*") { i += 2; while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; continue; }
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
        i++;
    }
    return i;
}

function litHtmlHighlightPlugin() {
    return ViewPlugin.fromClass(class {
        constructor(view) { this.decorations = buildLitDecorations(view.state.doc.toString()); }
        update(update) { if (update.docChanged) this.decorations = buildLitDecorations(update.state.doc.toString()); }
    }, { decorations: function (v) { return v.decorations; } });
}

// Standard JavaScript + Web API built-ins for CM6's scopeCompletionSource (so Date, Math., JSON., Object., Array.,
// Intl., Promise., console., parseInt, etc. all autocomplete without leaking internal Studio globals).
const JS_BUILTIN_NAMES = [
    "Date", "Math", "JSON", "Object", "Array", "String", "Number", "Boolean", "BigInt", "Symbol",
    "Promise", "Map", "Set", "WeakMap", "WeakSet", "RegExp", "Error", "TypeError", "RangeError", "SyntaxError",
    "Intl", "URL", "URLSearchParams", "ArrayBuffer", "DataView", "Uint8Array", "Int32Array", "Float64Array",
    "TextEncoder", "TextDecoder", "Reflect", "Proxy", "console", "crypto", "performance",
    "parseInt", "parseFloat", "isNaN", "isFinite", "encodeURI", "decodeURI", "encodeURIComponent", "decodeURIComponent",
    "atob", "btoa", "structuredClone", "fetch", "AbortController", "FormData", "Blob", "File",
    "Headers", "Request", "Response", "Event", "CustomEvent", "document", "window", "navigator", "location", "history",
    "localStorage", "sessionStorage", "requestAnimationFrame", "cancelAnimationFrame", "queueMicrotask"
];

let _jsGlobalCompletion = null;
function jsGlobalCompletion() {
    if (_jsGlobalCompletion) return _jsGlobalCompletion;
    const scope = {};
    const g = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : {});
    JS_BUILTIN_NAMES.forEach(function (name) {
        if (g[name] !== undefined) scope[name] = g[name];
    });
    _jsGlobalCompletion = javascriptLanguage.data.of({ autocomplete: scopeCompletionSource(scope) });
    return _jsGlobalCompletion;
}

function languageExtension(language) {
    // a binding expression has no grammar here: plain text, its own sources and checks only (no JavaScript keywords)
    if (language === "expression") return [];
    if (language === "lit") return [javascript(), jsGlobalCompletion(), litHtmlHighlightPlugin()];
    if (language === "css") return css();
    if (language === "json") return json();
    if (language === "sql") return sql({ dialect: PostgreSQL, upperCaseKeywords: false });
    return [javascript(), jsGlobalCompletion()];
}

/**
 * `sources` are ADDED to what the language itself suggests (CSS properties / values / at-rules, JavaScript keywords / locals / snippets). An
 * `override` would have REPLACED those: with a Nexa source given, the editor used to suggest nothing but that source.
 */
function addCompletionSources(sources) {
    return sources.filter(Boolean).map(function (src) { return EditorState.languageData.of(function () { return [{ autocomplete: src }]; }); });
}

function baseExtensions(language, sources, dark) {
    var keymaps = [...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab];
    var extensions = [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        bracketMatching(),
        closeBrackets(),
        indentOnInput(),
        syntaxHighlighting(dark ? DARK_HIGHLIGHT : defaultHighlightStyle, { fallback: true }),
        languageExtension(language),
        keymap.of(keymaps),
        themeExtension(dark),
        EditorView.lineWrapping
    ];
    extensions.push(autocompletion());
    return extensions.concat(addCompletionSources(sources || []));
}

// options: { parent, value, language: "javascript"|"css", completionSources: [source], completionSource (one, kept), onChange }
// returns: { getValue(), setValue(v), focus(), resize(), destroy() }
export function createCM6Editor(options) {
    // Test-only seam: CM6 needs a real DOM (layout, ResizeObserver, selection
    // APIs) and can't run against this repo's hand-rolled fake-jQuery Node.js
    // test harness (test/mock-templates-editor.js) — the same limitation
    // that already applied to real Monaco/Ace before. A test sets this
    // global to substitute a fake editor object instead; it's never set
    // outside tests, so this is a no-op in the real editor.
    if (typeof window !== "undefined" && window.__kufayekaCreateCM6EditorOverride) {
        return window.__kufayekaCreateCM6EditorOverride(options);
    }

    var onChange = options.onChange;
    // options.diagnose(text) -> [{ from, to, severity: "error"|"warning", message, fix?: { label, from, to, insert } }]: what is wrong in the text, underlined where it is,
    // with the fix as a button in the tooltip. Pure: the caller knows the rules (the model of a node, a schema); the editor only shows them.
    var diagnosing = options.diagnose ? [linter(function (view) {
        var list = [];
        try { list = options.diagnose(view.state.doc.toString()) || []; } catch (error) { list = []; }
        var size = view.state.doc.length;
        return list.map(function (d) {
            var from = Math.max(0, Math.min(d.from, size)), to = Math.max(from, Math.min(d.to, size));
            return {
                from: from, to: to === from ? Math.min(size, from + 1) : to, severity: d.severity === "warning" ? "warning" : "error", message: d.message,
                actions: d.fix ? [{ name: d.fix.label, apply: function (v) { v.dispatch({ changes: { from: d.fix.from, to: d.fix.to, insert: d.fix.insert } }); } }] : []
            };
        });
    }, { delay: 250 })] : [];
    // options.hover(text, pos) -> { title, lines: [string], actions: [{ label, run() }] } | null: what to say about the word under the mouse (where a name is made, what it holds),
    // with buttons (go to the node, rename, find where it is used). Pure too: the caller knows the flow.
    var hovering = options.hover ? [hoverTooltip(function (view, pos) {
        var card = null;
        try { card = options.hover(view.state.doc.toString(), pos); } catch (error) { card = null; }
        if (!card) return null;
        return {
            pos: card.from === undefined ? pos : card.from, end: card.to === undefined ? pos : card.to, above: true,
            create: function () {
                var dom = document.createElement("div");
                dom.className = "knx-hover-card";
                dom.style.cssText = "padding:6px 8px;max-width:360px;font:12px/1.45 'IBM Plex Sans',sans-serif;";
                if (card.title) { var t = document.createElement("div"); t.textContent = card.title; t.style.cssText = "font-weight:600;margin-bottom:2px;"; dom.appendChild(t); }
                (card.lines || []).forEach(function (line) { var l = document.createElement("div"); l.textContent = line; l.style.opacity = "0.85"; dom.appendChild(l); });
                if ((card.actions || []).length) {
                    var row = document.createElement("div");
                    row.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;";
                    card.actions.forEach(function (a) {
                        var b = document.createElement("button");
                        b.type = "button"; b.textContent = a.label; b.setAttribute("data-hover-action", a.label);
                        b.style.cssText = "font:inherit;padding:2px 8px;border-radius:4px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;";
                        b.addEventListener("mousedown", function (e) { e.preventDefault(); });
                        b.addEventListener("click", function () { a.run(view); });
                        row.appendChild(b);
                    });
                    dom.appendChild(row);
                }
                return { dom: dom };
            }
        };
    }, { hoverTime: 350 })] : [];
    var state = EditorState.create({
        doc: options.value || "",
        extensions: [
            ...baseExtensions(options.language, (options.completionSources || []).concat(options.completionSource || []), isDarkSurface(options.parent)),
            ...diagnosing,
            ...hovering,
            EditorView.updateListener.of(function (update) {
                if (update.docChanged && onChange) onChange(update.state.doc.toString());
            })
        ]
    });

    // the editor lives in a mount that fills the parent ABSOLUTELY (CM6's own base theme forces `position: relative !important` on .cm-editor, so
    // the box cannot be taken out of the flow from its theme): a definite size for its height:100%, and nothing inside can size the parent
    var parent = options.parent;
    if (window.getComputedStyle(parent).position === "static") parent.style.position = "relative";
    var mount = document.createElement("div");
    mount.style.cssText = "position:absolute;top:0;right:0;bottom:0;left:0;min-width:0;min-height:0;";
    parent.appendChild(mount);
    var view = new EditorView({ state: state, parent: mount });

    return {
        getValue: function () { return view.state.doc.toString(); },
        setValue: function (v) {
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v || "" } });
        },
        focus: function () { view.focus(); },
        resize: function () { /* CM6 sizes off its parent element via CSS — nothing to do */ },
        destroy: function () { view.destroy(); if (mount.parentNode) mount.parentNode.removeChild(mount); }
    };
}
