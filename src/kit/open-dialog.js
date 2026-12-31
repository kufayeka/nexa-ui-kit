// ---- openDialog: a modal from code, as a Promise --------------------------------------------------------------------
//   openDialog({ title, content | render(close), width, buttons, onOpen(close) }) -> Promise<value | null>
//
//   content   a Lit template (or a string) for the body
//   render    instead of content: a function (close) => template, for a body that needs the way to close the dialog itself
//   icon      a Font Awesome class: the dialog then has a head with this picture, the title and `subtitle`, a line that says what it is for
//   tone      the colour of that picture (else the accent)
//   width     the width of the box in pixels (it never gets wider than the screen)
//   height    a fixed height of the box in pixels (never taller than the screen). Left out, the box is as tall as its content.
//             A body that must fill the box (two big panes side by side) needs it: a height that only follows the content
//             leaves nothing for the panes to fill, so they fall back to small boxes that scroll on their own.
//   buttons   [{ label, value, primary, danger, left }]. A button closes the dialog with its value; a value that is a function is
//             called with the dialog's host element and its result is the answer, so an Apply button can read what was typed.
//             A function that returns false keeps the dialog open (what was entered is not right yet). Left out: Cancel + OK.
//             primary: the blue button; danger: a button that removes something (red); left: on the left of the bar, away from Cancel / Apply.
//   onOpen    called once with close(value), for code that must close the dialog from the outside
//
// Cancel, Escape and a click on the backdrop answer null. Dialogs stack: a dialog opened from inside another (a code editor over a
// properties dialog) is the last backdrop in the page and is drawn above the others, and only that top one answers Escape. Inside a
// code editor Escape belongs to the editor (it closes the suggestion list), so it never throws the dialog and the code away there.
//
// This is the kit's own small modal for code that needs an answer (a plugin's "Edit grid…"); a page that owns its dialog's state uses
// the knx-dialog element (shell/dialog.js) instead.
import { html, nothing, render } from "lit";
import { ensureStyles } from "./styles.js";

/** The dialogs open now, oldest first: the last one is the one on top. */
export function openDialogs() {
    return Array.prototype.slice.call(document.querySelectorAll(".knx-dialog-backdrop"));
}

export function openDialog(d) {
    d = d || {};
    ensureStyles(document);
    return new Promise(function (resolve) {
        var host = document.createElement("div");
        host.className = "knx-kit knx-dialog-backdrop";
        document.body.appendChild(host);
        var closed = false;
        var close = function (value) {
            if (closed) return;
            closed = true;
            render(nothing, host);
            host.remove();
            document.removeEventListener("keydown", onKey, true);
            resolve(value === undefined ? null : value);
        };
        var onKey = function (e) {
            if (e.key !== "Escape") return;
            var all = openDialogs();
            if (all[all.length - 1] !== host) return;
            var path = e.composedPath ? e.composedPath() : [];
            var inCodeEditor = path.some(function (el) { return el && el.tagName && /CODE-EDITOR$/.test(el.tagName); });
            if (inCodeEditor) return;
            e.stopPropagation();
            close(null);
        };
        document.addEventListener("keydown", onKey, true);
        if (typeof d.onOpen === "function") d.onOpen(close);
        var buttons = d.buttons || [{ label: "Cancel", value: null }, { label: "OK", value: true, primary: true }];
        var body = typeof d.render === "function" ? d.render(close) : d.content;
        var press = function (b) {
            var value = typeof b.value === "function" ? b.value(host) : b.value;
            if (value === false) return;
            close(value);
        };
        render(html`<div class="knx-dialog" role="dialog" aria-modal="true" aria-label="${d.title || ""}"
            style="${(d.width ? "width:min(" + d.width + "px,96vw);max-width:96vw;" : "") + (d.height ? "height:min(" + d.height + "px,94vh);max-height:94vh;" : "")}">
            ${d.icon ? html`<div class="knx-dialog-title knx-dialog-head" style="${d.tone ? "--knx-dialog-tone:" + d.tone : ""}">
                <span class="knx-dialog-tile"><i class="${d.icon}"></i></span>
                <span class="knx-dialog-names"><span>${d.title}</span>${d.subtitle ? html`<small>${d.subtitle}</small>` : nothing}</span></div>`
            : d.title ? html`<div class="knx-dialog-title">${d.title}</div>` : nothing}
            <div class="knx-dialog-body">${body === undefined || body === null ? nothing : body}</div>
            <div class="knx-dialog-foot">${buttons.map(function (b) {
                return html`<button type="button" class="knx-btn ${b.primary ? "knx-primary" : ""} ${b.danger ? "knx-danger" : ""} ${b.left ? "knx-left" : ""}" @click="${function () { press(b); }}">${b.label}</button>`;
            })}</div>
        </div>`, host);
        // only a press that starts AND is on the backdrop itself closes: a drag that began in a field and ended outside must not
        host.addEventListener("mousedown", function (e) { if (e.target === host) close(null); });
    });
}
