/* Undo and redo for the editor: a list of states of the flow. A change is `commit`ted AFTER it was made; typing in one field is one step (the same `key` within a second replaces the step
 * instead of adding one), a drag is one step, a paste is one step. A new change after an undo throws the redo steps away, as everywhere.
 *
 * It knows nothing of what the state is (a flow of the API maker, a sheet of logic in Nexa): any value that JSON can carry. It runs in Node (require) and in the browser
 * (a bundler, or the global KnxHistory when it is loaded as a plain script). */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.KnxHistory = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function createHistory(limit, clock) {
        var max = limit || 100;
        var now = clock || Date.now;
        var states = [];
        var at = -1;
        var lastKey = null;
        var lastAt = 0;

        return {
            /** The flow as it is now is the first step (when a flow is opened). */
            reset: function (state) { states = [JSON.stringify(state)]; at = 0; lastKey = null; lastAt = 0; },
            /** Remembers the state after a change. Returns false when nothing is different from the step we are on. */
            commit: function (state, key) {
                var text = JSON.stringify(state);
                if (at >= 0 && text === states[at]) return false;
                var t = now();
                if (key && key === lastKey && t - lastAt < 1000 && at > 0) {
                    states[at] = text;                    // still typing in the same field: the same step
                } else {
                    states.splice(at + 1);                // what could have been redone is gone
                    states.push(text);
                    if (states.length > max) states.shift();
                    at = states.length - 1;
                }
                lastKey = key || null;
                lastAt = t;
                return true;
            },
            undo: function () { if (at <= 0) return null; at--; lastKey = null; return JSON.parse(states[at]); },
            redo: function () { if (at >= states.length - 1) return null; at++; lastKey = null; return JSON.parse(states[at]); },
            canUndo: function () { return at > 0; },
            canRedo: function () { return at >= 0 && at < states.length - 1; },
            size: function () { return states.length; }
        };
    }

    return { createHistory: createHistory };
}));
