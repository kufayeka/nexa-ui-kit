/* The graph of a flow, without a page: which wires a node has, how to join and separate them, how nodes are grouped, where to put the nodes, what a new node starts with. An editor draws
 * from this and changes the flow only through it, so it can be tested in Node and the same file runs in the browser. It came from the API maker Studio (editor/graph.js), where the
 * parts that only the API maker needs now live in a module that wraps this one.
 *
 * The shape of a flow, as in Node-RED:
 *   { nodes: [{ id, type, group, wires: [[ids], [ids]], ...props }], groups: [{ id, type, group }], layout: { [id]: { x, y } } }
 *   wires        one list for each OUTPUT of the node; many ids in a list is a fan-out, and a node can be in the lists of many nodes (a fan-in)
 *   group        the id of the group a node (or a group) is in
 *   nodes        a node may name other nodes in its own `nodes` list (a Catch of Node-RED names the nodes it watches); when one of them is renamed or removed, the list follows
 *   layout       the place of each node on the canvas; whatever runs the flow ignores it
 *
 * A catalog is a list of node definitions: { type, label, inputs, outputs, labels, props, required, produces }. `outputs` is a number, or { rules: '<prop>', extra: n } when a node has one
 * output for each entry of a list prop (a switch) and n more.
 *
 *   createGraph(options) returns the functions below, bound to these options. Every option may be left out:
 *     start          { id, type?, wiresOf(flow), setWires(flow, list), ensureWires(flow), prepare?(flow) }: a node that is not in `nodes` but is shown as one, with a single output,
 *                    whose wires the host keeps somewhere of its own (the API maker keeps the start of a flow, the request that comes in, in flow.trigger.wires). wiresOf may return
 *                    undefined when there are none yet; ensureWires makes the list and returns it; prepare, when given, runs each time a node is added, so the host can make sure
 *                    its holder exists. Nothing may be wired to the start, it cannot be removed or copied, and the first node added to an empty flow is wired to it.
 *                    Without a start a flow is only its nodes.
 *     groupType      the type a new group gets when the caller names none ('group' by default).
 *     idFromName     (text) -> the id a node with that name (or the label of its kind) wants. The free id is that, or that_2, that_3 ... By default the text itself, or 'node'.
 *     uniqueProp     the name of a prop whose value must be different on every node (the API maker names the result of a node with `as`). A copy or a paste gets the next free value.
 *     initNode       (node, definition, flow, graph) called on a new node, to give its fields their first values; it may change the id with graph.freeId.
 *     nodeW, nodeH   the size of a node in canvas units (220 by 52); the layout puts columns nodeW + 70 apart and rows 90 apart.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.KnxGraph = factory();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /** A group is selected as 'group:<id>'. */
    var GROUP = 'group:';

    var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
    var def = function (catalog, type) { return (catalog || []).filter(function (d) { return d.type === type; })[0]; };
    var isGroupId = function (id) { return typeof id === 'string' && id.indexOf(GROUP) === 0; };
    var defaultIdFromName = function (text) { var s = String(text || '').trim(); return s || 'node'; };

    function createGraph(options) {
        var opts = options || {};
        var START = opts.start || null;
        // The id of the start node, or undefined when the flow has none. Every check against it below is written as `id === IN`, which is never true when there is no start.
        var IN = START ? START.id : undefined;
        var START_TYPE = START ? (START.type || START.id) : undefined;
        var idFromName = opts.idFromName || defaultIdFromName;
        var UNIQUE = opts.uniqueProp || null;
        var NODE_W = opts.nodeW || 220;
        var NODE_H = opts.nodeH || 52;
        var COLUMN = NODE_W + 70;
        var ROW = 90;

        var hasStart = function (id) { return IN !== undefined && id === IN; };
        var startWires = function (flow) { return (START && START.wiresOf(flow)) || []; };
        var byId = function (flow, id) { if (hasStart(id)) return { id: IN, type: START_TYPE }; return (flow.nodes || []).filter(function (n) { return n.id === id; })[0]; };

        /* ---- the outputs and the wires ---- */

        /** How many outputs a node has: a number, or one for each entry of a prop and the extra ones. */
        function outputCount(d, node) {
            if (!d) return 0;
            if (typeof d.outputs === 'number') return d.outputs;
            var list = d.outputs && node[d.outputs.rules];
            return (Array.isArray(list) ? list.length : 0) + ((d.outputs && d.outputs.extra) || 0);
        }

        function labelOf(d, node, i) {
            if (d.labels && d.labels[i]) return d.labels[i];
            if (d.outputs && typeof d.outputs === 'object') return i < ((node[d.outputs.rules] || []).length) ? 'rule ' + (i + 1) : 'otherwise';
            return '';
        }

        /** The outputs of a node: [{ id: '0', label, targets: [ids] }]. The start of the flow has one. */
        function portsOf(flow, node, catalog) {
            if (START && node.type === START_TYPE) return [{ id: '0', label: '', targets: startWires(flow) }];
            var d = def(catalog, node.type);
            var out = [];
            for (var i = 0; i < outputCount(d, node); i++) out.push({ id: String(i), label: labelOf(d, node, i), targets: (node.wires && node.wires[i]) || [] });
            return out;
        }

        /** Every node the wires can leave from: the start first, when there is one, then the nodes. */
        var sources = function (flow) { return (START ? [byId(flow, IN)] : []).concat(flow.nodes || []); };

        /** Every wire of the flow: [{ from, port, label, to }] (only those that point at a node that exists). */
        function edgesOf(flow, catalog) {
            var edges = [];
            sources(flow).forEach(function (n) {
                portsOf(flow, n, catalog).forEach(function (p) {
                    p.targets.forEach(function (to) { if (byId(flow, to)) edges.push({ from: n.id, port: p.id, label: p.label, to: to }); });
                });
            });
            return edges;
        }

        var wiresList = function (flow, from, port) {
            if (hasStart(from)) return START.ensureWires(flow);
            var n = byId(flow, from);
            n.wires = n.wires || [];
            while (n.wires.length <= Number(port)) n.wires.push([]);
            return n.wires[Number(port)];
        };

        /** Joins an output of a node to another node (more than one wire may leave an output, and more than one may arrive at a node). */
        function addLink(flow, catalog, fromId, port, to) {
            var from = byId(flow, fromId);
            if (!from) throw new Error('no node ' + fromId);
            var target = byId(flow, to);
            if (!target) throw new Error('no node ' + to);
            if (to === fromId) throw new Error('a node cannot lead to itself');
            if (hasStart(to)) throw new Error('nothing leads to the start of the flow');
            var d = def(catalog, target.type);
            if (d && d.inputs === 0) throw new Error('nothing is wired to a ' + d.label + ': it starts a chain of its own');
            if (Number(port) >= portsOf(flow, from, catalog).length) throw new Error(fromId + ' has no output ' + (Number(port) + 1));
            var list = wiresList(flow, fromId, port);
            if (list.indexOf(to) === -1) list.push(to);
        }

        /** Takes one wire away. */
        function removeLink(flow, fromId, port, to) {
            var from = byId(flow, fromId);
            if (!from) return;
            var list = hasStart(fromId) ? START.wiresOf(flow) : (from.wires && from.wires[Number(port)]);
            if (!list) return;
            var at = list.indexOf(to);
            if (at !== -1) list.splice(at, 1);
        }

        /** Takes away every wire that points at `id`. */
        function unlinkInbound(flow, id) {
            var list = START && START.wiresOf(flow);
            if (list) START.setWires(flow, list.filter(function (t) { return t !== id; }));
            (flow.nodes || []).forEach(function (n) { if (n.wires) n.wires = n.wires.map(function (wires) { return wires.filter(function (t) { return t !== id; }); }); });
        }

        /** Cuts the wires of a node to the outputs it has now (a rule of a switch was taken out). */
        function syncWires(flow, catalog, node) {
            var count = outputCount(def(catalog, node.type), node);
            if (node.wires) node.wires = node.wires.slice(0, count);
            while (node.wires && node.wires.length && !node.wires[node.wires.length - 1].length) node.wires.pop();
            if (node.wires && !node.wires.length) delete node.wires;
        }

        /** Takes rule `i` of a switch away, with its wires; the wires after it move up with their rules. */
        function removeRule(flow, catalog, node, i) {
            var d = def(catalog, node.type);
            var prop = d && d.outputs && d.outputs.rules;
            if (!prop || !node[prop] || !node[prop][i]) return;
            node[prop].splice(i, 1);
            if (node.wires) node.wires.splice(i, 1);
            syncWires(flow, catalog, node);
        }

        /* ---- new nodes ---- */

        /** A value of the unique prop that no other node uses: `rows`, `rows2`, `rows3` ... */
        function uniqueName(flow, base) {
            var used = {};
            (flow.nodes || []).forEach(function (n) { if (UNIQUE && n[UNIQUE]) used[n[UNIQUE]] = true; });
            if (!used[base]) return base;
            for (var i = 2; ; i++) if (!used[base + i]) return base + i;
        }

        /** `base`, or base_2, base_3 ... the first one no node and no group of the flow has (`except`: the id of the node being renamed, which may keep its own). */
        function freeId(flow, base, except) {
            var taken = {};
            (flow.nodes || []).forEach(function (x) { if (x.id !== except) taken[x.id] = true; });
            (flow.groups || []).forEach(function (x) { taken[x.id] = true; });
            if (IN !== undefined) taken[IN] = true;
            if (!taken[base]) return base;
            for (var i = 2; ; i++) if (!taken[base + '_' + i]) return base + '_' + i;
        }

        /** The id a node gets: its name made into an id, or the label of its kind when it has no name. Groups get g1, g2 ... */
        var nextId = function (flow, groups, base) {
            if (groups) {
                var taken = {};
                (flow.nodes || []).forEach(function (x) { taken[x.id] = true; });
                (flow.groups || []).forEach(function (x) { taken[x.id] = true; });
                var n = 1;
                while (taken['g' + n]) n++;
                return 'g' + n;
            }
            return freeId(flow, idFromName(base));
        };

        /** The id of a node becomes another: every wire into it, the start, the nodes that name it in their `nodes` list, and its place on the canvas follow. */
        function renameNode(flow, from, to) {
            if (from === to) return to;
            var n = byId(flow, from);
            if (!n || hasStart(from)) throw new Error('no node ' + from);
            n.id = to;
            var list = START && START.wiresOf(flow);
            if (list) START.setWires(flow, list.map(function (t) { return t === from ? to : t; }));
            (flow.nodes || []).forEach(function (x) {
                if (x.wires) x.wires = x.wires.map(function (wires) { return wires.map(function (t) { return t === from ? to : t; }); });
                if (Array.isArray(x.nodes)) x.nodes = x.nodes.map(function (t) { return t === from ? to : t; });
            });
            if (flow.layout && flow.layout[from]) { flow.layout[to] = flow.layout[from]; delete flow.layout[from]; }
            return to;
        }

        /** The name of a node changes, and its id follows: the name made into an id, or the label of its kind when the name is emptied. Returns the id it has after. */
        function setName(flow, catalog, id, name) {
            var n = byId(flow, id);
            if (!n || hasStart(id)) throw new Error('no node ' + id);
            var text = String(name || '').trim();
            if (text) n.name = text; else delete n.name;
            var d = def(catalog, n.type);
            return renameNode(flow, id, freeId(flow, idFromName(text || (d ? d.label : n.type)), id));
        }

        /** A new node of a type, with an id nobody uses and the first values its fields need (the host's initNode gives those). It is not wired: the author does that. */
        function newNode(flow, catalog, type) {
            var d = def(catalog, type);
            if (!d) throw new Error('unknown node type ' + type);
            var node = { id: nextId(flow, false, d.label), type: type };
            if (opts.initNode) opts.initNode(node, d, flow, api);
            return node;
        }

        /** The innermost group whose frame holds a point (so that a node dropped into a group is in it), or undefined. */
        function groupAt(flow, x, y) {
            var best;
            var bestSize = Infinity;
            (flow.groups || []).forEach(function (g) {
                var box = boxOfGroup(flow, g.id);
                if (box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h && box.w * box.h < bestSize) { best = g.id; bestSize = box.w * box.h; }
            });
            return best;
        }

        /** Adds a node (in the group under it, if there is one); the first node of a flow is wired to the start, when there is one. Returns the node. */
        function addNode(flow, catalog, type, x, y) {
            var node = newNode(flow, catalog, type);
            flow.nodes = flow.nodes || [];
            var first = flow.nodes.length === 0;
            var inGroup = groupAt(flow, x + NODE_W / 2, y + NODE_H / 2);
            if (inGroup) node.group = inGroup;
            flow.nodes.push(node);
            flow.layout = flow.layout || {};
            flow.layout[node.id] = { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10 };
            var d = def(catalog, type);
            if (START) {
                if (START.prepare) START.prepare(flow);
                var wires = START.wiresOf(flow);
                if (first && d && d.inputs !== 0 && !(wires && wires.length)) START.setWires(flow, [node.id]);
            }
            return node;
        }

        /** Takes a node out, and every wire that pointed at it. What it led to stays as a loose node. */
        function removeNode(flow, id) {
            if (hasStart(id)) throw new Error('the start of a flow cannot be removed');
            unlinkInbound(flow, id);
            (flow.nodes || []).forEach(function (n) { if (Array.isArray(n.nodes)) n.nodes = n.nodes.filter(function (x) { return x !== id; }); });
            flow.nodes = (flow.nodes || []).filter(function (n) { return n.id !== id; });
            if (flow.layout) delete flow.layout[id];
            dropEmptyGroups(flow);
        }

        /** A copy of a node with a new id, nothing wired, put a little aside. */
        function duplicateNode(flow, catalog, id) {
            if (hasStart(id)) throw new Error('the start of a flow cannot be copied');
            var from = byId(flow, id);
            if (!from) throw new Error('no node ' + id);
            var copy = clone(from);
            var cd = def(catalog, from.type);
            copy.id = nextId(flow, false, from.name || (cd ? cd.label : from.type));
            delete copy.wires;
            if (UNIQUE && copy[UNIQUE]) copy[UNIQUE] = uniqueName(flow, copy[UNIQUE]);
            flow.nodes.push(copy);
            var at = (flow.layout && flow.layout[id]) || { x: 40, y: 40 };
            flow.layout = flow.layout || {};
            flow.layout[copy.id] = { x: at.x + 30, y: at.y + 70 };
            return copy;
        }

        /* ---- groups ---- */

        var groupById = function (flow, id) { return (flow.groups || []).filter(function (g) { return g.id === id; })[0]; };

        /** The ids of the groups around a group, the outermost first, the group itself last. */
        function groupChain(flow, id) {
            var chain = [];
            for (var cur = id; cur !== undefined && groupById(flow, cur) && chain.indexOf(cur) === -1; cur = groupById(flow, cur).group) chain.unshift(cur);
            return chain;
        }

        /** The ids of the nodes inside a group, with the nodes of the groups inside it. */
        function membersOfGroup(flow, id) {
            return (flow.nodes || []).filter(function (n) { return n.group !== undefined && groupChain(flow, n.group).indexOf(id) !== -1; }).map(function (n) { return n.id; });
        }

        /** The frame of a group: the box around its nodes, with room for the name. null when it has no node (or none with a place). */
        function boxOfGroup(flow, id) {
            var ids = membersOfGroup(flow, id);
            var depth = 0;
            (flow.groups || []).forEach(function (g) { if (groupChain(flow, g.id).indexOf(id) !== -1) depth = Math.max(depth, groupChain(flow, g.id).length - groupChain(flow, id).length); });
            var box = boundsOf(flow, ids);
            if (!box) return null;
            // A group around other groups is a little bigger than they are, so the frames can be told apart.
            var pad = 16 + depth * 12;
            return { x: box.x - pad, y: box.y - pad - 14, w: box.w + 2 * pad, h: box.h + 2 * pad + 14 };
        }

        /** Makes a group of some nodes. They must be in the same group (or in none): the new group is inside that one. Returns the group. */
        function addGroup(flow, catalog, ids, type) {
            var nodes = (ids || []).filter(function (id) { return !hasStart(id) && !isGroupId(id); }).map(function (id) { return byId(flow, id); }).filter(Boolean);
            if (!nodes.length) throw new Error('select the nodes to put in the group');
            var parent = nodes[0].group;
            if (nodes.some(function (n) { return n.group !== parent; })) throw new Error('the nodes are in different groups: select nodes of one group, or of none');
            var group = { id: nextId(flow, true), type: type || opts.groupType || 'group' };
            if (parent !== undefined) group.group = parent;
            nodes.forEach(function (n) { n.group = group.id; });
            flow.groups = (flow.groups || []).concat(group);
            return group;
        }

        /** Takes a group away: its nodes are in the group around it, or in none. */
        function removeGroup(flow, id) {
            var g = groupById(flow, id);
            if (!g) return;
            (flow.nodes || []).forEach(function (n) { if (n.group === id) { if (g.group !== undefined) n.group = g.group; else delete n.group; } });
            (flow.groups || []).forEach(function (x) { if (x.group === id) { if (g.group !== undefined) x.group = g.group; else delete x.group; } });
            flow.groups = flow.groups.filter(function (x) { return x.id !== id; });
            if (!flow.groups.length) delete flow.groups;
        }

        /** Puts one node in a group, or out of every group when `groupId` is empty. */
        function setGroupOf(flow, nodeId, groupId) {
            var n = byId(flow, nodeId);
            if (!n || hasStart(nodeId)) throw new Error('no node ' + nodeId);
            if (groupId && !groupById(flow, groupId)) throw new Error('no group ' + groupId);
            if (groupId) n.group = groupId; else delete n.group;
            dropEmptyGroups(flow);
        }

        /** A group with nothing in it is not kept. */
        function dropEmptyGroups(flow) {
            var again = true;
            while (again && flow.groups && flow.groups.length) {
                again = false;
                for (var i = 0; i < flow.groups.length; i++) {
                    var id = flow.groups[i].id;
                    var used = (flow.nodes || []).some(function (n) { return n.group === id; }) || flow.groups.some(function (g) { return g.group === id; });
                    if (!used) { flow.groups.splice(i, 1); again = true; break; }
                }
            }
            if (flow.groups && !flow.groups.length) delete flow.groups;
        }

        /* ---- the places of the nodes ---- */

        /**
         * Positions for the nodes that have none: in columns from the start of the flow (a node goes one column right of the one that wires it), and the nodes that start a chain of their
         * own (a catch, a link in) and the loose ones under. Without a start, everything is laid out as chains of their own from the left edge.
         */
        function autoLayout(flow, catalog) {
            flow.layout = flow.layout || {};
            var layout = flow.layout;
            var placed = {};
            var rows = {};
            var low = 0;
            var walk = function (startIds, fromX, baseRow) {
                var queue = startIds.map(function (id) { return { id: id, depth: 0 }; });
                while (queue.length) {
                    var item = queue.shift();
                    var n = byId(flow, item.id);
                    if (!n || placed[item.id] || hasStart(item.id)) continue;
                    placed[item.id] = true;
                    var col = fromX + item.depth * COLUMN;
                    var key = baseRow + ':' + item.depth;
                    rows[key] = rows[key] === undefined ? 0 : rows[key] + 1;
                    if (!layout[item.id]) layout[item.id] = { x: col, y: baseRow + rows[key] * ROW };
                    low = Math.max(low, layout[item.id].y);
                    portsOf(flow, n, catalog).forEach(function (p) { p.targets.forEach(function (t) { if (!placed[t]) queue.push({ id: t, depth: item.depth + 1 }); }); });
                }
            };
            if (START) {
                if (!layout[IN]) layout[IN] = { x: 60, y: 60 };
                walk(startWires(flow), layout[IN].x + COLUMN, layout[IN].y);
            }
            // The nodes that start a chain of their own, then whatever nothing reaches.
            (flow.nodes || []).forEach(function (n) {
                var d = def(catalog, n.type);
                if (!placed[n.id] && d && d.inputs === 0) { low += ROW + 40; walk([n.id], 60, low); }
            });
            (flow.nodes || []).forEach(function (n) { if (!placed[n.id]) { low += ROW; walk([n.id], 60, low); } });
            return layout;
        }

        /* ---- several nodes at once: what the Nexa and Node-RED canvases do with a selection ---- */

        /** The nodes of a selection, ready to be kept: copies, with the wires between them and the places; a wire to a node that is not in the selection is dropped. The start is never in it. */
        function copyNodes(flow, ids) {
            var set = {};
            (ids || []).forEach(function (id) { if (!hasStart(id) && !isGroupId(id)) set[id] = true; });
            var nodes = (flow.nodes || []).filter(function (n) { return set[n.id]; }).map(clone);
            var layout = {};
            nodes.forEach(function (n) {
                var at = flow.layout && flow.layout[n.id];
                if (at) layout[n.id] = { x: at.x, y: at.y };
                if (n.wires) {
                    n.wires = n.wires.map(function (list) { return list.filter(function (t) { return set[t]; }); });
                    while (n.wires.length && !n.wires[n.wires.length - 1].length) n.wires.pop();
                    if (!n.wires.length) delete n.wires;
                }
                if (Array.isArray(n.nodes)) n.nodes = n.nodes.filter(function (t) { return set[t]; });
            });
            return { nodes: nodes, layout: layout };
        }

        /** Puts a copy into the flow: new ids, the wires between the copies kept, unique values that no other node uses, moved by `offset`. A node keeps its group if this flow has it. Returns the new ids. */
        function pasteNodes(flow, catalog, clip, offset) {
            flow.nodes = flow.nodes || [];
            flow.layout = flow.layout || {};
            var taken = {};
            flow.nodes.forEach(function (x) { taken[x.id] = true; });
            var map = {};
            // Each copy is named as its node (its name, or the label of its kind), with the next free number.
            (clip.nodes || []).forEach(function (src) {
                var sd = def(catalog, src.type);
                var base = idFromName(src.name || (sd ? sd.label : src.type));
                var id = base;
                for (var i = 2; taken[id]; i++) id = base + '_' + i;
                map[src.id] = id;
                taken[id] = true;
            });
            var created = [];
            (clip.nodes || []).forEach(function (src) {
                var c = clone(src);
                c.id = map[src.id];
                if (c.wires) c.wires = c.wires.map(function (list) { return list.map(function (t) { return map[t]; }).filter(Boolean); });
                if (Array.isArray(c.nodes)) c.nodes = c.nodes.map(function (t) { return map[t]; }).filter(Boolean);
                if (c.group !== undefined && !groupById(flow, c.group)) delete c.group;
                if (UNIQUE && c[UNIQUE]) c[UNIQUE] = uniqueName(flow, c[UNIQUE]);
                flow.nodes.push(c);
                var at = (clip.layout && clip.layout[src.id]) || { x: 60, y: 60 };
                flow.layout[c.id] = { x: at.x + (offset ? offset.x : 0), y: at.y + (offset ? offset.y : 0) };
                created.push(c.id);
            });
            return created;
        }

        /** Takes several nodes out (the start is kept). Returns how many were removed. */
        function removeNodes(flow, ids) {
            var count = 0;
            (ids || []).forEach(function (id) { if (!hasStart(id) && !isGroupId(id) && byId(flow, id)) { removeNode(flow, id); count++; } });
            return count;
        }

        /** Moves nodes (the start too) by the same distance, so a group keeps its shape. */
        function moveNodes(flow, ids, dx, dy) {
            flow.layout = flow.layout || {};
            (ids || []).forEach(function (id) {
                var at = flow.layout[id];
                if (at) flow.layout[id] = { x: at.x + dx, y: at.y + dy };
            });
        }

        /** The ids of the nodes that a box touches (the box in canvas units: { left, top, width, height }), as the marquee of Nexa does. */
        function nodesInBox(flow, box) {
            var out = [];
            (START ? [IN] : []).concat((flow.nodes || []).map(function (n) { return n.id; })).forEach(function (id) {
                var at = flow.layout && flow.layout[id];
                if (!at) return;
                if (!(at.x > box.left + box.width || at.x + NODE_W < box.left || at.y > box.top + box.height || at.y + NODE_H < box.top)) out.push(id);
            });
            return out;
        }

        /** The smallest box around some nodes: { x, y, w, h } or null. */
        function boundsOf(flow, ids) {
            var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
            (ids || []).forEach(function (id) {
                var at = flow.layout && flow.layout[id];
                if (!at) return;
                x1 = Math.min(x1, at.x); y1 = Math.min(y1, at.y); x2 = Math.max(x2, at.x + NODE_W); y2 = Math.max(y2, at.y + NODE_H);
            });
            return x1 === Infinity ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        }

        /**
         * Aligns or spreads nodes, as the align bar of Nexa does. mode: left, center, right, top, middle, bottom (to the box of the selection), distribute-h, distribute-v (equal gaps, the
         * outer ones stay). Two or more nodes are needed (three for distribute).
         */
        function alignNodes(flow, ids, mode) {
            var list = (ids || []).filter(function (id) { return flow.layout && flow.layout[id]; });
            if (list.length < 2) return 0;
            var at = function (id) { return flow.layout[id]; };
            var box = boundsOf(flow, list);
            if (mode === 'distribute-h' || mode === 'distribute-v') {
                if (list.length < 3) return 0;
                var h = mode === 'distribute-h';
                var key = h ? 'x' : 'y';
                var size = h ? NODE_W : NODE_H;
                var sorted = list.slice().sort(function (a, b) { return at(a)[key] - at(b)[key]; });
                var span = at(sorted[sorted.length - 1])[key] + size - at(sorted[0])[key];
                var used = sorted.length * size;
                var gap = (span - used) / (sorted.length - 1);
                var cursor = at(sorted[0])[key];
                sorted.forEach(function (id) { flow.layout[id] = Object.assign({}, at(id)); flow.layout[id][key] = Math.round(cursor); cursor += size + gap; });
                return sorted.length;
            }
            list.forEach(function (id) {
                var p = Object.assign({}, at(id));
                if (mode === 'left') p.x = box.x;
                else if (mode === 'center') p.x = Math.round(box.x + (box.w - NODE_W) / 2);
                else if (mode === 'right') p.x = box.x + box.w - NODE_W;
                else if (mode === 'top') p.y = box.y;
                else if (mode === 'middle') p.y = Math.round(box.y + (box.h - NODE_H) / 2);
                else if (mode === 'bottom') p.y = box.y + box.h - NODE_H;
                else throw new Error('unknown alignment ' + mode);
                flow.layout[id] = p;
            });
            return list.length;
        }

        var api = {
            IN: IN, GROUP: GROUP, NODE_W: NODE_W, NODE_H: NODE_H, COLUMN: COLUMN, ROW: ROW, isGroupId: isGroupId, byId: byId, def: def, outputCount: outputCount, portsOf: portsOf, edgesOf: edgesOf,
            addLink: addLink, removeLink: removeLink, unlinkInbound: unlinkInbound, syncWires: syncWires, removeRule: removeRule, uniqueName: uniqueName, newNode: newNode, addNode: addNode,
            removeNode: removeNode, removeNodes: removeNodes, duplicateNode: duplicateNode, groupById: groupById, groupChain: groupChain, membersOfGroup: membersOfGroup, boxOfGroup: boxOfGroup,
            groupAt: groupAt, addGroup: addGroup, removeGroup: removeGroup, setGroupOf: setGroupOf, autoLayout: autoLayout, copyNodes: copyNodes, pasteNodes: pasteNodes, moveNodes: moveNodes,
            nodesInBox: nodesInBox, boundsOf: boundsOf, alignNodes: alignNodes, idFromName: idFromName, freeId: freeId, renameNode: renameNode, setName: setName
        };
        return api;
    }

    return { createGraph: createGraph, GROUP: GROUP, isGroupId: isGroupId };
}));
