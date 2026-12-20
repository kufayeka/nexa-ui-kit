// What the code editors suggest, as pure CM6 completion sources (no DOM: test/editor-code-completions.test.js runs them in Node).
// Three kinds:
//   memberSource(tree)        `a.b.` chains and top-level names from a tree of what exists ({ name: { detail, info, type, members } })
//   cssVarSource(tokens)      the app theme's --nexa-* variables, after `var(` or `--`
//   functionApiSource()       the Function node's own names (msg, node, vars, route, storage, cookies, http ...)
//   variableNameSource(lists) the NAMES inside the quotes of vars.<kind>.get(" / .set(" (each kind lists only its own)
// The language's own suggestions (CSS properties / values / at-rules, JavaScript keywords / locals / snippets) stay: the sources are ADDED to
// them (see addCompletionSources in cm6-code-editor.js), never put in their place.
import { tokenVarName } from "../../theme/model/theme.js";

var MEMBER_RE = /[\w$]+(?:\.[\w$]*)*\.?$/;

/** Whether the cursor is inside a "…", '…' or `…` of its line (names are not offered there: the quotes have their own source). */
export function inString(context) {
    var line = context.state.doc.lineAt(context.pos);
    var text = line.text.slice(0, context.pos - line.from), open = null;
    for (var i = 0; i < text.length; i++) {
        var c = text[i];
        if (c === "\\") { i++; continue; }
        if (open) { if (c === open) open = null; }
        else if (c === "\"" || c === "'" || c === "`") open = c;
        else if (c === "/" && text[i + 1] === "/") break;
    }
    return !!open;
}

function option(name, spec, base) {
    var o = { label: name, type: spec.type || "property" };
    if (spec.detail) o.detail = spec.detail;
    if (spec.info) o.info = spec.info;
    if (base) o.boost = base;
    return o;
}

/**
 * A source over a tree: { name: { type, detail, info, members: {...} } }. At the top level it offers the roots, after `a.` the members of `a`, after
 * `a.b.` those of `b`. A node with no `members` ends the chain. `roots`: only these top-level names (the tree may hold more).
 */
export function memberSource(tree, roots) {
    return function (context) {
        if (inString(context)) return null;
        var before = context.matchBefore(MEMBER_RE);
        if (!before) return null;
        var text = before.text, dot = text.lastIndexOf(".");
        var path = dot === -1 ? [] : text.slice(0, dot).split(".");
        var from = before.from + (dot === -1 ? 0 : dot + 1);
        if (dot === -1 && !context.explicit && text.length < 1) return null;
        var level = tree;
        for (var i = 0; i < path.length; i++) {
            var hit = level[path[i]];
            if (!hit || !hit.members) return null;
            level = hit.members;
        }
        var names = Object.keys(level).filter(function (k) { return dot !== -1 || !roots || roots.indexOf(k) !== -1; });
        if (!names.length) return null;
        return { from: from, options: names.map(function (k) { return option(k, level[k], dot === -1 ? 2 : 0); }), validFor: /^[\w$]*$/ };
    };
}

var fn = function (detail, info) { return { type: "function", detail: detail, info: info }; };
var prop = function (detail, info, members) { return { type: "property", detail: detail, info: info, members: members }; };
var VAR_LAYER = { get: fn("(name)", "its value"), set: fn("(name, value, op?)", "change it") };
var STORE = { get: fn("(key)", "read a saved value"), set: fn("(key, value)", "save a value"), remove: fn("(key)", "delete a saved value") };

/** What a Function node can use (src/features/logic/node-types/control/function-run.js: the parameters of the compiled function). */
export var FUNCTION_API = {
    msg: prop("the message", "msg.payload, msg.topic ... : what arrived; return msg to send it on", {
        payload: prop("any", "the message's data"), topic: prop("string", "the message's topic"), _msgid: prop("string", "the message's id")
    }),
    node: { type: "variable", detail: "this node", info: "send, done, error, warn, log, status", members: {
        send: fn("(msg | [msg1, msg2])", "send a message on, any time (a timer, a callback); an array = one entry per output"),
        done: fn("(err?)", "this message is finished"),
        error: fn("(err, msg?)", "report an error"),
        warn: fn("(text)", "show a warning"),
        log: fn("(text)", "write to the log"),
        status: fn("({ fill, shape, text })", "the node's status line"),
        id: prop("string"), name: prop("string"), outputCount: prop("number", "how many outputs the node has")
    } },
    vars: { type: "variable", detail: "variables", info: "vars.screen / param / app / shared / container(id) / system: .get(\"name\"), .set(\"name\", value)", members: {
        screen: prop("get / set", "the screen's variables (a template: its variables)", VAR_LAYER),
        param: prop("get / set", "the template's parameters", VAR_LAYER),
        app: prop("get / set", "the app's variables", VAR_LAYER),
        shared: prop("get / set", "shared variables; \"sparkplug::G::E::D::M\" is that tag (null while it has no value; set writes it)", VAR_LAYER),
        container: fn("(id)", "a group / frame's variables: vars.container(\"id\").get(\"name\")"),
        system: prop("get", "$route, $breakpoint, $colorMode (read only)", { get: fn("(name)", "read only") }),
        get: fn("(name, scopeId?)", "the nearest variable's value"), set: fn("(name, value, scopeId?, op?)", "change the nearest variable"), update: fn("(name, op, value, scopeId?)", "change a variable with an operation")
    } },
    getVariable: { type: "function", detail: "(name, scopeId?)", info: "a variable's value" },
    setVariable: { type: "function", detail: "(name, value, scopeId?, op?)", info: "change a variable" },
    route: { type: "variable", detail: "the page URL", info: "params, query, path, hash", members: {
        params: prop("object", "the :params of the route"), query: prop("object", "the ?query of the URL"), path: prop("string"), hash: prop("string")
    } },
    storage: { type: "variable", detail: "browser storage", info: "storage.local / storage.session", members: { local: prop("get / set / remove", "kept after the browser closes", STORE), session: prop("get / set / remove", "kept until the tab closes", STORE) } },
    cookies: { type: "variable", detail: "cookies", members: {
        get: fn("(name)"), set: fn("(name, value, { days, maxAge, path, domain, sameSite, secure })"), remove: fn("(name, opts?)")
    } },
    http: { type: "variable", detail: "web requests", info: "every call answers { ok, status, data, headers }", members: {
        get: fn("(url, opts?)"), post: fn("(url, body, opts?)"), put: fn("(url, body, opts?)"), patch: fn("(url, body, opts?)"),
        "delete": fn("(url, opts?)"), head: fn("(url, opts?)"), request: fn("(method, url, body?, opts?)")
    } },
    setTimeout: { type: "function", detail: "(fn, ms)", info: "cleared when the screen closes" },
    setInterval: { type: "function", detail: "(fn, ms)", info: "cleared when the screen closes" }
};

export function functionApiSource() { return memberSource(FUNCTION_API); }

/** What `this` is inside a Lit component's class body (src/features/canvas/editor/component-renderer.js). `props`: the component's own bindable properties. */
export function litThisSource(props) {
    var own = {};
    (props || []).forEach(function (p) { if (p && p.name) own[p.name] = { type: "property", detail: p.type || "string", info: "a Bindable Property of this component" }; });
    var members = Object.assign({
        emit: fn("(name, payload?)", "fire an event of this component"),
        mountTemplate: fn("(hostEl, templateIdOrName, paramValues?, opts?)", "embed a Screen Template"),
        requestUpdate: fn("()", "render again"),
        renderRoot: prop("ShadowRoot"), shadowRoot: prop("ShadowRoot")
    }, own);
    return memberSource({ "this": { type: "keyword", members: members } });
}

/** The app theme's variables as `--nexa-*` names: tokens = [{ path, light?, dark? }] (listTokens of the theme), or a function returning them. */
export function cssVarSource(tokens) {
    return function (context) {
        var m = context.matchBefore(/(?:var\(\s*)?--[\w-]*$/);
        if (!m) return null;
        var list = typeof tokens === "function" ? tokens() : tokens;
        if (!list || !list.length) return null;
        var typed = m.text.slice(m.text.lastIndexOf("--"));
        var from = m.to - typed.length;
        var inVar = /^var\(/.test(m.text);
        if (!inVar && typed.length < 3 && !context.explicit) return null;
        return {
            from: from,
            options: list.map(function (t) {
                var name = tokenVarName(t.path);
                var o = { label: name, type: "variable", detail: t.light !== undefined ? String(t.light) : "theme token" };
                if (t.dark !== undefined && t.dark !== t.light) o.info = "light " + t.light + "   dark " + t.dark;
                return o;
            }),
            validFor: /^--[\w-]*$/
        };
    };
}

/**
 * The names inside the quotes: vars.<kind>.get(" / .set(" lists that kind's names, vars.container(" the containers, vars.container("id").get(" that
 * container's names. lists() -> { screen: [item], param: [item], app: [item], shared: [item], system: [item], containers: [{ id, name, vars: [item] }] },
 * an item = { name, detail?, info? } (a tag's detail is its provider: "Sparkplug").
 */
var NAME_IN_KIND = /\bvars\.(screen|param|app|shared|system)\.(get|set)\(\s*(["'`])([^"'`]*)$/;
var CONTAINER_ID = /\bvars\.container\(\s*(["'`])([^"'`]*)$/;
var NAME_IN_CONTAINER = /\bvars\.container\(\s*["'`]([^"'`]+)["'`]\s*\)\.(get|set)\(\s*(["'`])([^"'`]*)$/;
export function variableNameSource(lists) {
    function items(list, type) {
        return (list || []).map(function (x) { var o = { label: x.name, type: type || "variable" }; if (x.detail) o.detail = x.detail; if (x.info) o.info = x.info; return o; });
    }
    return function (context) {
        var line = context.state.doc.lineAt(context.pos);
        var before = line.text.slice(0, context.pos - line.from);
        var L = typeof lists === "function" ? lists() : lists;
        if (!L) return null;
        var m, typed;
        if ((m = NAME_IN_CONTAINER.exec(before))) {
            var c = (L.containers || []).filter(function (x) { return x.id === m[1]; })[0];
            typed = m[4];
            return c ? { from: context.pos - typed.length, options: items(c.vars), validFor: /^[^"'`]*$/ } : null;
        }
        if ((m = CONTAINER_ID.exec(before))) {
            typed = m[2];
            return { from: context.pos - typed.length, options: (L.containers || []).map(function (x) { return { label: x.id, type: "class", detail: x.name || "" }; }), validFor: /^[^"'`]*$/ };
        }
        if ((m = NAME_IN_KIND.exec(before))) {
            if (m[1] === "system" && m[2] === "set") return null;
            typed = m[4];
            var list = L[m[1]] || [];
            if (!list.length) return null;
            return { from: context.pos - typed.length, options: items(list), validFor: /^[^"'`]*$/ };
        }
        return null;
    };
}
