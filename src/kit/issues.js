// --- Problems: what a validator found, kept in one report, and shown in three places ---------------------------------------
// Every studio built on this kit (the API Maker, the Nexa Studio) checks what the person made the same way, so the person reads the
// same thing everywhere: an ERROR is a mistake that stops Save or Deploy, a WARNING is said but never stops anything.
//
//   createReport()   a report that validators write into. A validator is a plain function check(thing, report) that calls
//                    report.error(path, text, short?) or report.warn(path, text, short?). `text` is the whole sentence, naming where
//                    (it is what a Problems list shows); `short`, optional, is the same without the where (what the line under the field
//                    shows, since the field is already there). `path` says where the problem is, as plain data:
//                      { owner, id, key }   owner: what holds it (a screen, a flow ...), id: the item (a component, a node ...),
//                                           key: the property, or left out when the problem is the item as a whole
//                    The host reads it back with:
//                      list()            every problem, in the order it was found: [{ level, text, short, path }]
//                      at(id, key?)      the problems of one item (key given: of that property only; key null: of the item as a whole)
//                      hasErrors()       true when one problem is an error: the host refuses Save and Deploy then
//                      counts()          { errors, warnings }
//   issueLines(list) the lines under a field: a red line with a circle for an error, an amber line with a triangle for a warning.
//                    knx-inspector draws them under the pane of a row that has `issues`, and under its heading for the item itself.
//   <knx-problems>   the Problems list of a drawer: .issues (the list above), empty-text; a click on a line sends
//                    knx-problem-select { path } so the host selects the item. One list for every studio, so no studio draws its own.
import { html, nothing } from "lit";
import { KitElement } from "./base.js";

/** A new, empty report. */
export function createReport() {
    const found = [];
    const add = (level, path, text, short) => { found.push({ level, text: String(text), short: short ? String(short) : "", path: Object.assign({}, path || {}) }); };
    return {
        error(path, text, short) { add("error", path, text, short); },
        warn(path, text, short) { add("warning", path, text, short); },
        list() { return found.slice(); },
        at(id, key) {
            return found.filter((p) => p.path.id === id && (key === undefined || (key === null ? p.path.key === undefined || p.path.key === null : p.path.key === key)));
        },
        hasErrors() { return found.some((p) => p.level === "error"); },
        counts() {
            const errors = found.filter((p) => p.level === "error").length;
            return { errors, warnings: found.length - errors };
        }
    };
}

/** The worst level in a list of problems ("error", "warning") or "" when there is none: a row is painted by it. */
export function worstLevel(list) {
    if (!list || !list.length) return "";
    return list.some((p) => p.level === "error") ? "error" : "warning";
}

/** The lines under a field, one per problem: the error first, because it is what stops a Save. */
export function issueLines(list) {
    if (!list || !list.length) return nothing;
    const sorted = list.slice().sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1));
    return html`${sorted.map((p) => html`<p class="knx-issue knx-issue-${p.level === "error" ? "error" : "warn"}" data-issue=${p.level}>
        <i class="fa ${p.level === "error" ? "fa-exclamation-circle" : "fa-exclamation-triangle"}"></i> <span>${p.short || p.text}</span></p>`)}`;
}

/**
 * The Problems list of a studio's drawer. It is a list, not a tree, because each line is one sentence that already names where it is;
 * a click on a line asks the host to select that place (knx-problem-select), the way a click on a compiler error opens the line.
 */
export class KnxProblems extends KitElement {
    static properties = { issues: { attribute: false }, emptyText: { type: String, attribute: "empty-text" } };

    constructor() {
        super();
        this.issues = [];
        this.emptyText = "No problems found.";
    }

    render() {
        const list = this.issues || [];
        if (!list.length) return html`<div class="knx-problems-ok"><i class="fa fa-check"></i> ${this.emptyText}</div>`;
        return html`<div class="knx-problems">${list.map((p, i) => html`<div class="knx-problem knx-problem-${p.level === "error" ? "error" : "warn"}" data-problem=${i} role="button" tabindex="0"
                @click=${() => this.dispatchEvent(new CustomEvent("knx-problem-select", { detail: { path: p.path, index: i }, bubbles: true, composed: true }))}
                @keydown=${(e) => { if (e.key === "Enter") e.currentTarget.click(); }}>
                <i class="fa ${p.level === "error" ? "fa-exclamation-circle" : "fa-exclamation-triangle"}"></i><span>${p.text}</span></div>`)}</div>`;
    }
}
