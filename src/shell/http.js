// The HTTP of a studio, the same for the API Maker and the Nexa Studio: an error with the server's status and details, the default
// transport (fetch, relative to a base) and a stream of Server-Sent Events over fetch. A host replaces the transport and the stream when it
// must send something of its own with every call (Node-RED's login token); a standalone page uses these.
//
//   import { ApiError, fetchTransport, fetchStream } from '@kufayeka/nexa-kit/src/shell/http.js';
//   const request = fetchTransport('api');     await request('GET', '/projects');      await request('POST', '/assets?name=x', file);
//   const stop = fetchStream('api')('/stream', (event) => { ... });                      stop();
//
// Both studios had their own copy of these three, word for word; they are here once.

/** An answer that is not OK: its HTTP status, the server's sentence ({ error }) and its details ({ details }, e.g. the problems of a field). */
export class ApiError extends Error {
    /** @param {number} status @param {string} message @param {any} [details] */
    constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

/**
 * The default transport: fetch, relative to `base`. A body is sent as JSON, except a file (a Blob: an image to import), which is sent as it
 * is with its own type, so a 10 MB picture is not a 13 MB string. The answer is the parsed JSON, or an ApiError.
 * @param {string} base
 */
export function fetchTransport(base) {
    return async function request(method, url, body) {
        const file = typeof Blob !== 'undefined' && body instanceof Blob;
        const response = await fetch(base + url, file
            ? { method, headers: { 'Content-Type': body.type || 'application/octet-stream' }, body }
            : { method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
        const text = await response.text();
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
        if (!response.ok) throw new ApiError(response.status, (data && data.error) || response.statusText || 'The request failed', data && data.details);
        return data;
    };
}

/**
 * A stream of events (Server-Sent Events) over fetch, so that a host can add its headers (Node-RED's login token) as it does for any
 * request; EventSource cannot. It reconnects a second after a break until it is stopped. `stream(url, onEvent)` returns the function that
 * stops it. `headers`: an object, or a function that gives them at each connect (a token that changes).
 * @param {string} base @param {any} [headers]
 */
export function fetchStream(base, headers) {
    return function stream(url, onEvent) {
        let stopped = false;
        let controller = null;
        async function connect() {
            while (!stopped) {
                controller = new AbortController();
                try {
                    const extra = typeof headers === 'function' ? headers() : headers;
                    const response = await fetch(base + url, { headers: Object.assign({ Accept: 'text/event-stream' }, extra || {}), signal: controller.signal });
                    if (!response.ok || !response.body) throw new Error('stream ' + response.status);
                    const reader = response.body.getReader();
                    const decoder = new TextDecoder();
                    let buffer = '';
                    for (;;) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        buffer += decoder.decode(value, { stream: true });
                        let at;
                        while ((at = buffer.indexOf('\n\n')) !== -1) {
                            const block = buffer.slice(0, at);
                            buffer = buffer.slice(at + 2);
                            const data = block.split('\n').filter((line) => line.indexOf('data: ') === 0).map((line) => line.slice(6)).join('\n');
                            if (data) { try { onEvent(JSON.parse(data)); } catch (error) { /* a line that is not JSON is not for us */ } }
                        }
                    }
                } catch (error) { /* a break in the connection, or it was stopped: the loop decides */ }
                if (!stopped) await new Promise((resolve) => setTimeout(resolve, 1000));
            }
        }
        connect();
        return () => { stopped = true; if (controller) controller.abort(); };
    };
}
