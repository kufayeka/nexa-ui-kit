// The search of knx-tree-panel, pure (no Lit): the rows whose text matches, with their ancestors.

// A row's searchable text: EVERY piece a person could read or mean, joined — the visible label, the tooltip/title, and
// the id. It used to be `title || label || id`, which took only the FIRST of these: for a row whose title is a technical
// id (the component palette sets title to the component's type, e.g. "kufayeka-ellipse" for the row labelled
// "Circle / Ellipse"), that threw the visible label away, so typing "circle" found nothing even though the row says
// "Circle" on screen. Searching all three means the name a person reads always counts.
function searchText(n) {
    var parts = [];
    if (typeof n.label === "string") parts.push(n.label);
    if (n.title) parts.push(String(n.title));
    if (n.id) parts.push(String(n.id));
    return parts.join(" ").toLowerCase();
}

/** The rows whose text matches `q` (lower case), with their ancestors; a matching row keeps all its children. */
export function filterTreeNodes(nodes, q) {
    if (!q) return nodes || [];
    function walk(list) {
        var out = [];
        (list || []).forEach(function (n) {
            if (searchText(n).indexOf(q) !== -1) { out.push(n); return; }
            var kids = walk(n.children);
            if (kids.length) out.push(Object.assign({}, n, { children: kids }));
        });
        return out;
    }
    return walk(nodes);
}

/** How many rows match `q` (lower case) by their own text: what a search box says it found. */
export function countTreeMatches(nodes, q) {
    if (!q) return 0;
    function walk(list) {
        var count = 0;
        (list || []).forEach(function (n) {
            if (searchText(n).indexOf(q) !== -1) count++;
            count += walk(n.children);
        });
        return count;
    }
    return walk(nodes);
}
