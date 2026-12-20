// ---- knx-image-picker -------------------------------------------------------------------------------------------------
// An image picker: the images the host knows as thumbnails, a search over their names, an Import… button that uploads
// files through the host and then picks the last one, and a URL box for an image that lives somewhere else.
//
//   .value   the saved string: what valueOf(image) gives for a picked image (by default its URL), a typed URL, "" for none
//
// The kit does not know where images come from, so everything that is the host's business is a method that a subclass
// may override, and that by default asks the host (setHost):
//   images()          -> [{ name, url, w, h }]       default: getHost().images()
//   resolve(value)    -> the image the value names, or null       default: the image whose valueOf() is the value
//   urlOf(value)      -> a URL to show, or null                   default: resolve(value).url, or the value when it looks like a URL
//   valueOf(image)    -> what is saved when an image is picked     default: image.url
//   upload(files)     -> Promise of the added images              default: getHost().uploadImages(files)
//   subscribe(cb)     -> a function that stops listening          default: getHost().onImagesChange(cb)
// The Nexa dashboard's knx-asset is this picker with the app's assets ("{asset:name}" as the value).
import { html, nothing } from "lit";
import { KitElement, str, icon, getHost } from "./base.js";

function mediaKindOf(item) {
    var t = String((item && item.type) || "");
    var f = String((item && (item.file || item.url)) || "");
    if (t.indexOf("audio/") === 0 || /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(f)) return "audio";
    if (t.indexOf("video/") === 0 || /\.(mp4|webm)(\?|$)/i.test(f)) return "video";
    return "image";
}

function mediaAcceptFor(media) {
    if (media === "audio") return "audio/*,.mp3,.wav,.ogg,.m4a";
    if (media === "video") return "video/*,.mp4,.webm";
    if (media === "all") return "image/*,audio/*,video/*,.svg,.mp3,.wav,.ogg,.m4a,.mp4,.webm";
    return "image/png,image/jpeg,image/svg+xml,image/webp,image/gif,image/avif,.svg";
}

export class KnxImagePicker extends KitElement {
    static properties = {
        media: { type: String },
        _open: { state: true }, _q: { state: true }, _busy: { state: true }, _error: { state: true }, _showAll: { state: true }
    };

    constructor() { super(); this.media = "image"; this._open = false; this._q = ""; this._busy = false; this._error = ""; this._showAll = false; }

    // ---- what the host decides (see the header) ----------------------------------------------------------------------
    images() { var h = getHost(); return typeof h.images === "function" ? h.images() || [] : []; }
    valueOf(image) { return image ? image.url : ""; }
    resolve(value) {
        var v = str(value);
        if (!v) return null;
        return this.images().filter((image) => this.valueOf(image) === v)[0] || null;
    }
    urlOf(value) {
        var found = this.resolve(value);
        if (found) return found.url;
        var v = str(value);
        // a typed URL (or a data URL) is shown as it is; anything else the host does not know is "not found"
        return /^(https?:|data:|blob:|\/|\.\/)/i.test(v) ? v : null;
    }
    upload(files) {
        var h = getHost();
        if (typeof h.uploadImages !== "function") return Promise.reject(new Error("Importing needs a host that can store assets"));
        return Promise.resolve(h.uploadImages(files));
    }
    subscribe(callback) { var h = getHost(); return typeof h.onImagesChange === "function" ? h.onImagesChange(callback) : null; }

    connectedCallback() {
        super.connectedCallback();
        // the list of images can change while the picker is open (another field imported one): draw again then
        this._off = this.subscribe(() => this.requestUpdate());
    }
    disconnectedCallback() {
        super.disconnectedCallback();
        if (typeof this._off === "function") this._off();
        this._off = null;
    }

    _pick(value) { this._open = false; this.change(value); }

    _import(files) {
        if (!files || !files.length) return;
        this._busy = true;
        this._error = "";
        this.upload(Array.from(files)).then((added) => {
            this._busy = false;
            // several files may be imported at once: the last one is the one the person most likely wanted here
            var last = (added || []).filter(Boolean).pop();
            if (last) this._pick(this.valueOf(last));
        }, (error) => { this._busy = false; this._error = (error && error.message) || String(error); });
    }

    _thumb(item, url, unknown) {
        var kind = item ? mediaKindOf(item) : (this.media === "audio" || this.media === "video" ? this.media : "image");
        if (unknown) return icon("fa fa-exclamation-triangle");
        if (kind === "audio") return icon("fa fa-volume-up");
        if (kind === "video") return icon("fa fa-video-camera");
        return url ? html`<img src="${url}" alt="" loading="lazy">` : icon("fa fa-picture-o");
    }

    _panel() {
        var v = str(this.value);
        var current = this.resolve(v);
        var q = this._q.trim().toLowerCase();
        var media = this.media || "image";
        var all = this.images();
        var byMedia = (media === "all" || this._showAll) ? all : all.filter((item) => mediaKindOf(item) === media);
        var list = byMedia.filter(function (image) { return !q || String(image.name).toLowerCase().indexOf(q) !== -1; });
        // a value that is no known asset and not an {asset:...} reference is a URL/binding typed by hand
        var typedUrl = v && !current && v.indexOf("{asset:") !== 0;
        var noun = media === "audio" ? "audio" : media === "video" ? "video" : media === "all" ? "assets" : "images";
        return html`<div class="knx-image-panel">
            <div style="display:flex;align-items:center;gap:6px">
                <knx-search style="flex:1 1 auto;min-width:0" placeholder="Search ${noun}…" .value="${this._q}" .hits="${q ? list.length : null}" @knx-search="${(e) => { e.stopPropagation(); this._q = e.detail.value; }}"></knx-search>
                ${media !== "all" ? html`<button type="button" class="knx-btn ${this._showAll ? "knx-on" : ""}" style="flex:0 0 auto;height:26px;font-size:11px" title="Show all asset types"
                    @click="${() => { this._showAll = !this._showAll; }}">${this._showAll ? "All" : noun}</button>` : nothing}
            </div>
            ${list.length ? html`<div class="knx-image-grid">${list.map((image) => html`
                <button type="button" class="knx-image-tile ${current && current.name === image.name ? "knx-on" : ""}" data-name="${image.name}"
                    title="${image.name}${image.w ? " · " + image.w + " × " + image.h : ""}" @click="${() => this._pick(this.valueOf(image))}">
                    <span class="knx-image-thumb">${this._thumb(image, image.url, false)}</span><span>${image.name}</span>
                </button>`)}</div>`
                : html`<div class="knx-image-none">${q ? "No " + noun + " matches." : "No " + noun + " yet — click Import… or paste a URL."}</div>`}
            <div class="knx-image-foot">
                <button type="button" class="knx-btn" ?disabled="${this._busy}" @click="${() => this.querySelector(".knx-image-file").click()}">${icon("fa fa-upload")} ${this._busy ? "Importing…" : "Import…"}</button>
                <input class="knx-image-file" type="file" accept="${mediaAcceptFor(this._showAll ? "all" : media)}" multiple hidden
                    @change="${(e) => { this._import(e.target.files); e.target.value = ""; }}">
                <input type="text" class="knx-control knx-image-url" placeholder="or a URL / {binding}…" .value="${typedUrl ? v : ""}"
                    @keydown="${(e) => { if (e.key === "Enter") { e.preventDefault(); this._pick(e.target.value.trim()); } }}"
                    @change="${(e) => this._pick(e.target.value.trim())}">
                ${v ? html`<button type="button" class="knx-btn" title="Clear" @click="${() => this._pick("")}">None</button>` : nothing}
            </div>
            ${this._error ? html`<div class="knx-message">${this._error}</div>` : nothing}
        </div>`;
    }

    render() {
        var v = str(this.value);
        var found = this.resolve(v);
        var url = this.urlOf(v);
        var isBindingText = v && v.charAt(0) === "{" && v.indexOf("{asset:") !== 0;
        var unknown = v && !url && !isBindingText;
        var media = this.media || "image";
        var emptyLabel = media === "audio" ? "No audio" : media === "video" ? "No video" : media === "all" ? "No asset" : "No image";
        return this.frame(html`<div class="knx-image">
            <button type="button" id="${this.controlId}" class="knx-image-current" ?disabled="${this.disabled}" @click="${() => { this._open = !this._open; }}">
                <span class="knx-image-thumb">${this._thumb(found, url, unknown)}</span>
                <span class="knx-image-name ${v ? "" : "knx-empty"}" title="${v}">${v ? (found ? found.name : v) : emptyLabel}${unknown ? " (not found)" : ""}</span>
                ${icon(this._open ? "fa fa-caret-up" : "fa fa-caret-down")}
            </button>
            ${this._open ? this._panel() : nothing}
        </div>`);
    }
}
