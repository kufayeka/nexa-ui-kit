// Suggestions for JSON that has a known shape, as a pure CM6 completion source (no DOM: it reads the text, so it is tested in Node).
//
//   jsonSchemaSource(shape)
//
// The text before the cursor says WHERE the cursor is: inside which objects and lists, under which keys, and whether a key or a value is being written. The shape says what is
// allowed there, and those are the suggestions: the keys an object may have (the ones it has already are left out), or the values a key may take.
//
//   shape = { keys: { name: shape & { detail, info } },      the keys of an object, each with the shape of its value
//             anyKey: shape,                                 an object whose keys are names chosen by the author (the fields of a type): the shape of each value
//             items: shape,                                  a list: the shape of each item
//             values: [{ label, detail, info, raw }] | (path) => [...] }   what a value may be ("string" is inserted with quotes unless raw: true, for numbers and booleans)
//
// A shape may be a function of the path (["fields", "address", "type"]), so it can say what depends on the text (the names of the types of the project, the columns of a model).

var ID = /[\w$-]*$/;

/**
 * Where the cursor is in a JSON text: { path: [keys and "[]" for list items], mode: "key" | "value", quoted: inside a "…" being typed, from: where the word being typed starts, have: [the keys the object has already] }.
 * Returns null where nothing can be suggested (inside a value that is a number, after a value that is complete).
 */
export function jsonPlace(text) {
    var stack = [];               // { kind: "obj" | "arr", key: the key whose value is being written, keys: the keys seen, expect: "key" | "colon" | "value" | "comma" }
    var i = 0;
    var str = null;               // the text of the string being read
    var strStart = -1;
    while (i < text.length) {
        var c = text[i];
        if (str !== null) {
            if (c === "\\") { str += text[i + 1] || ""; i += 2; continue; }
            if (c === "\"") {
                var top = stack[stack.length - 1];
                if (top && top.kind === "obj" && top.expect === "key") { top.key = str; top.keys.push(str); top.expect = "colon"; }
                else if (top) top.expect = top.kind === "obj" ? "comma" : "comma";
                str = null;
            } else str += c;
            i++;
            continue;
        }
        if (c === "\"") { str = ""; strStart = i; i++; continue; }
        var t = stack[stack.length - 1];
        if (c === "{") { stack.push({ kind: "obj", key: null, keys: [], expect: "key" }); }
        else if (c === "[") { stack.push({ kind: "arr", expect: "value" }); }
        else if (c === "}" || c === "]") { stack.pop(); var up = stack[stack.length - 1]; if (up) up.expect = "comma"; }
        else if (c === ":" && t && t.kind === "obj") t.expect = "value";
        else if (c === "," && t) t.expect = t.kind === "obj" ? "key" : "value";
        else if (!/\s/.test(c) && t && t.expect === "value") t.expect = "inword";
        i++;
    }
    var top2 = stack[stack.length - 1];
    if (!top2) return null;
    var path = [];
    for (var k = 0; k < stack.length - 1; k++) path.push(stack[k].kind === "arr" ? "[]" : stack[k].key);
    if (str !== null) {
        // inside a "…" being typed: a key or a value, from after the quote
        if (top2.kind === "obj" && top2.expect === "key") return { path: path, mode: "key", quoted: true, from: strStart + 1, have: top2.keys };
        if (top2.expect === "value") return { path: path.concat(top2.kind === "arr" ? "[]" : top2.key), mode: "value", quoted: true, from: strStart + 1, have: [] };
        return null;
    }
    var word = ID.exec(text)[0];
    var from = text.length - word.length;
    if (top2.kind === "obj" && top2.expect === "key") return { path: path, mode: "key", quoted: false, from: from, have: top2.keys };
    if (top2.expect === "value" || top2.expect === "inword") return { path: path.concat(top2.kind === "arr" ? "[]" : top2.key), mode: "value", quoted: false, from: from, have: [] };
    return null;
}

/** The shape at a path, following keys, anyKey and items; a shape may be a function of the path. */
export function shapeAt(shape, path) {
    var at = typeof shape === "function" ? shape([]) : shape;
    for (var i = 0; i < path.length && at; i++) {
        var step = path[i];
        var next = step === "[]" ? at.items : (at.keys && at.keys[step]) || at.anyKey;
        at = typeof next === "function" ? next(path.slice(0, i + 1)) : next;
    }
    return at || null;
}

/** The suggestions for a place: [{ label, apply, detail, info, type }]. */
export function suggestionsAt(shape, place) {
    if (!place) return [];
    if (place.mode === "key") {
        var obj = shapeAt(shape, place.path);
        if (!obj || !obj.keys) return [];
        return Object.keys(obj.keys).filter(function (k) { return place.have.indexOf(k) === -1; }).map(function (k) {
            var spec = obj.keys[k] || {};
            return { label: k, apply: place.quoted ? k : "\"" + k + "\": ", detail: spec.detail, info: spec.info, type: "property" };
        });
    }
    var value = shapeAt(shape, place.path);
    if (!value || !value.values) return [];
    var list = typeof value.values === "function" ? value.values(place.path) : value.values;
    return (list || []).filter(function (v) { return !place.quoted || !v.raw; }).map(function (v) {
        var label = String(v.label);
        return { label: label, apply: v.raw || place.quoted ? label : "\"" + label + "\"", detail: v.detail, info: v.info, type: v.raw ? "constant" : "enum" };
    });
}

/** The CM6 completion source: the suggestions of the shape where the cursor is. */
export function jsonSchemaSource(shape) {
    return function (context) {
        var text = context.state.sliceDoc(0, context.pos);
        var place = jsonPlace(text);
        if (!place) return null;
        var options = suggestionsAt(shape, place);
        if (!options.length) return null;
        if (!context.explicit && place.from === context.pos && !place.quoted && place.mode === "value") return null;
        return { from: place.from, options: options, validFor: /^[\w$-]*$/ };
    };
}

/**
 * Suggestions of names in code (an expression): `value.` offers the fields of the value, and a word at the start offers the roots. `tree` is { name: { detail, members: { ... } } }.
 * A small source of its own (the one of the Nexa dashboard reads its theme, which the kit does not have).
 */
export function wordsSource(tree) {
    return function (context) {
        var before = context.matchBefore(/[\w$]+(?:\.[\w$]*)*\.?$/);
        if (!before) return null;
        var text = before.text, dot = text.lastIndexOf(".");
        var path = dot === -1 ? [] : text.slice(0, dot).split(".");
        var level = tree;
        for (var i = 0; i < path.length; i++) { var hit = level[path[i]]; if (!hit || !hit.members) return null; level = hit.members; }
        var names = Object.keys(level);
        if (!names.length || (dot === -1 && !context.explicit && !text.length)) return null;
        return { from: before.from + (dot === -1 ? 0 : dot + 1), options: names.map(function (k) { return { label: k, type: "property", detail: level[k].detail, info: level[k].info }; }), validFor: /^[\w$]*$/ };
    };
}
