/**
 * Source code for the JavaScript sandbox used by Code Quest and Code Lab.
 *
 * Isolation, outermost first:
 *  1. A hidden <iframe sandbox="allow-scripts"> (NO allow-same-origin) built from `srcdoc`. Its
 *     origin is opaque ("null"), so it can't touch the app's DOM, cookies, localStorage or
 *     IndexedDB, and any request it makes is cross-site without credentials (our API's CORS
 *     doesn't allow the "null" origin either). It talks to the app only through postMessage.
 *  2. Inside it, the user's code runs in a dedicated Web Worker created from a Blob, so an
 *     infinite loop never freezes the page: the app removes the iframe (and with it the worker)
 *     after 3 seconds.
 *  3. Before the user's code runs, the worker deletes or overrides network and storage APIs
 *     (fetch, XMLHttpRequest, WebSocket, EventSource, importScripts, indexedDB, caches, nested
 *     workers, BroadcastChannel, …) as defence in depth.
 *  4. A Content-Security-Policy on the sandbox document (inherited by the blob worker) blocks
 *     every network request, including dynamic import(), which can't be deleted like a global.
 *
 * Line numbers: the prelude is a single line and the user's code starts on that same line, so
 * line N of the worker script is line N of the user's code. Stack frames and error events are
 * reported with those line numbers.
 *
 * The strings below are plain ES2017 (no imports), because they run inside the sandbox, not in
 * the bundle. Keep the prelude free of `//` comments: it is collapsed onto one line.
 */

export type ConsoleLevel = "log" | "info" | "warn" | "error";

/** Messages from the sandbox to the app. Anything else is ignored. */
export type SandboxEvent =
  | { type: "console"; level: ConsoleLevel; text: string; test: number }
  | { type: "result"; index: number; ok: true; value: unknown; ms: number; unclonable?: boolean; display?: string }
  | { type: "result"; index: number; ok: false; error: string; line: number | null; ms: number }
  | { type: "error"; message: string; line: number | null }
  | { type: "done" };

export type SandboxJob =
  | { kind: "tests"; code: string; functionName: string; tests: { args: unknown[] }[] }
  | { kind: "script"; code: string };

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** APIs removed from the worker (or the iframe window in the fallback) before user code runs. */
export const BLOCKED_GLOBALS = [
  "fetch",
  "XMLHttpRequest",
  "WebSocket",
  "WebSocketStream",
  "EventSource",
  "importScripts",
  "indexedDB",
  "caches",
  "Worker",
  "SharedWorker",
  "BroadcastChannel",
  "WebTransport",
  "RTCPeerConnection",
  "webkitRTCPeerConnection",
  "open",
] as const;

const PRELUDE = String.raw`
(function () {
  var g = self;
  var isWorker = typeof WorkerGlobalScope !== "undefined" && g instanceof WorkerGlobalScope;
  var parentWin = isWorker ? null : g.parent;
  var rawPost = isWorker ? g.postMessage.bind(g) : function (m) { parentWin.postMessage(m, "*"); };
  var origSetTimeout = g.setTimeout.bind(g);
  var origClearTimeout = g.clearTimeout.bind(g);
  var origSetInterval = g.setInterval.bind(g);
  var origClearInterval = g.clearInterval.bind(g);
  var now = g.performance && g.performance.now ? g.performance.now.bind(g.performance) : Date.now;
  var USER_LINES = __USER_LINES__;
  var BLOCKED = __BLOCKED__;
  var sent = 0;
  var current = -1;
  var finished = false;
  var started = false;
  var timers = {};
  var timerCount = 0;
  function post(m) {
    try { rawPost(m); } catch (e) { try { rawPost({ type: "console", level: "error", text: "[output could not be sent]", test: current }); } catch (e2) {} }
  }
  function fmt(v, depth, seen) {
    var t = typeof v;
    if (v === null) return "null";
    if (t === "undefined") return "undefined";
    if (t === "string") return depth ? JSON.stringify(v) : v;
    if (t === "number") return Object.is(v, -0) ? "-0" : String(v);
    if (t === "bigint") return String(v) + "n";
    if (t === "boolean" || t === "symbol") return String(v);
    if (t === "function") return "[Function " + (v.name || "anonymous") + "]";
    if (v instanceof Error) return (v.name || "Error") + ": " + v.message;
    if (seen.indexOf(v) !== -1) return "[Circular]";
    if (depth > 4) return Array.isArray(v) ? "[Array]" : "[Object]";
    seen = seen.concat([v]);
    if (Array.isArray(v)) {
      var items = v.slice(0, 100).map(function (x) { return fmt(x, depth + 1, seen); });
      if (v.length > 100) items.push("… " + (v.length - 100) + " more");
      return "[" + items.join(", ") + "]";
    }
    if (v instanceof Map) return "Map(" + v.size + ") {" + Array.from(v).slice(0, 50).map(function (e) { return fmt(e[0], depth + 1, seen) + " => " + fmt(e[1], depth + 1, seen); }).join(", ") + "}";
    if (v instanceof Set) return "Set(" + v.size + ") {" + Array.from(v).slice(0, 50).map(function (x) { return fmt(x, depth + 1, seen); }).join(", ") + "}";
    if (v instanceof Date) return isNaN(v.getTime()) ? "Invalid Date" : v.toISOString();
    var keys = Object.keys(v);
    var body = keys.slice(0, 50).map(function (k) { return (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ": " + fmt(v[k], depth + 1, seen); });
    if (keys.length > 50) body.push("…");
    return "{" + (body.length ? " " + body.join(", ") + " " : "") + "}";
  }
  function show(v) { try { return fmt(v, 0, []); } catch (e) { return "[value can't be shown]"; } }
  function errText(err) {
    try {
      if (err && typeof err === "object" && typeof err.message === "string") return (err.name ? err.name + ": " : "") + err.message;
      return "Uncaught " + show(err);
    } catch (e) { return "Uncaught error"; }
  }
  function lineOf(err) {
    var stack = "";
    try { stack = err && typeof err.stack === "string" ? err.stack : ""; } catch (e) {}
    var re = /(?:blob:|about:srcdoc)[^\s)]*?:(\d+):\d+/g;
    var m;
    while ((m = re.exec(stack))) { var n = Number(m[1]); if (n >= 1 && n <= USER_LINES) return n; }
    return null;
  }
  function finish() { if (finished) return; finished = true; post({ type: "done" }); }
  ["log", "info", "warn", "error", "debug", "table", "dir"].forEach(function (level) {
    g.console[level] = function () {
      if (finished) return;
      sent++;
      if (sent > 300) {
        if (sent === 301) post({ type: "console", level: "warn", text: "Output limit reached: further console output is hidden.", test: current });
        return;
      }
      var parts = [];
      for (var i = 0; i < arguments.length; i++) parts.push(typeof arguments[i] === "string" ? arguments[i] : show(arguments[i]));
      var text = parts.join(" ");
      if (text.length > 2000) text = text.slice(0, 2000) + "… (truncated)";
      post({ type: "console", level: level === "warn" || level === "error" || level === "info" ? level : "log", text: text, test: current });
    };
  });
  g.addEventListener("error", function (e) {
    e.preventDefault();
    var line = e.lineno && e.lineno <= USER_LINES ? e.lineno : lineOf(e.error);
    post({ type: "error", message: e.message || errText(e.error), line: line });
    if (!started) finish();
  });
  g.addEventListener("unhandledrejection", function (e) {
    e.preventDefault();
    post({ type: "error", message: "Unhandled promise rejection: " + errText(e.reason), line: lineOf(e.reason) });
  });
  function untrack(id) { if (timers[id]) { delete timers[id]; timerCount--; } }
  g.setTimeout = function (fn, ms) {
    var args = Array.prototype.slice.call(arguments, 2);
    var id = origSetTimeout(function () { untrack(id); if (typeof fn === "function") fn.apply(null, args); }, ms);
    timers[id] = 1; timerCount++;
    return id;
  };
  g.clearTimeout = function (id) { untrack(id); origClearTimeout(id); };
  g.setInterval = function (fn, ms) {
    var args = Array.prototype.slice.call(arguments, 2);
    var id = origSetInterval(function () { if (typeof fn === "function") fn.apply(null, args); }, ms);
    timers[id] = 1; timerCount++;
    return id;
  };
  g.clearInterval = function (id) { untrack(id); origClearInterval(id); };
  BLOCKED.forEach(function (name) {
    for (var o = g; o; o = Object.getPrototypeOf(o)) {
      try { if (Object.prototype.hasOwnProperty.call(o, name)) delete o[name]; } catch (e) {}
    }
    try { Object.defineProperty(g, name, { value: undefined, writable: false, configurable: false }); } catch (e) {}
  });
  try { if (g.navigator) Object.defineProperty(g.navigator, "sendBeacon", { value: undefined }); } catch (e) {}
  if (isWorker) { try { Object.defineProperty(g, "postMessage", { value: undefined, writable: false, configurable: false }); } catch (e) {} }
  function sendResult(index, value, t0) {
    var ms = now() - t0;
    try { rawPost({ type: "result", index: index, ok: true, value: value, ms: ms }); }
    catch (e) { post({ type: "result", index: index, ok: true, value: undefined, unclonable: true, display: show(value), ms: ms }); }
  }
  function runTests(fn, name, tests) {
    started = true;
    if (typeof fn !== "function") {
      post({ type: "error", message: "Define a function named " + name + "() so the tests can call it.", line: null });
      finish();
      return;
    }
    var i = 0;
    function next() {
      if (i >= tests.length) { current = -1; finish(); return; }
      var index = i++;
      current = index;
      var args = JSON.parse(JSON.stringify(tests[index].args));
      var t0 = now();
      var out;
      try { out = fn.apply(null, args); }
      catch (err) { post({ type: "result", index: index, ok: false, error: errText(err), line: lineOf(err), ms: now() - t0 }); next(); return; }
      if (out && typeof out.then === "function") {
        out.then(function (v) { sendResult(index, v, t0); next(); }, function (err) { post({ type: "result", index: index, ok: false, error: errText(err), line: lineOf(err), ms: now() - t0 }); next(); });
      } else { sendResult(index, out, t0); next(); }
    }
    next();
  }
  function runScript() {
    started = true;
    function check() { if (timerCount <= 0) finish(); else origSetTimeout(check, 20); }
    origSetTimeout(check, 40);
  }
  Object.defineProperty(g, "__sandbox", { value: Object.freeze({ runTests: runTests, runScript: runScript }), writable: false, configurable: false });
})();`;

/** One line, no trailing newline: the user's first line continues right after it. */
function prelude(userLines: number): string {
  return PRELUDE.trim()
    .replace(/\n\s*/g, " ")
    .replace("__USER_LINES__", String(userLines))
    .replace("__BLOCKED__", JSON.stringify(BLOCKED_GLOBALS));
}

/** The complete script the worker runs: prelude + user code + a one-line epilogue that starts the job. */
export function buildWorkerSource(job: SandboxJob): string {
  const code = job.code.replace(/\r\n?/g, "\n");
  const userLines = code.split("\n").length;
  let epilogue: string;
  if (job.kind === "tests") {
    if (!IDENTIFIER.test(job.functionName)) throw new Error(`Invalid function name: ${job.functionName}`);
    const name = job.functionName;
    const tests = JSON.stringify(job.tests.map((t) => ({ args: t.args })));
    epilogue = `self.__sandbox.runTests(typeof ${name} === "function" ? ${name} : undefined, ${JSON.stringify(name)}, ${tests});`;
  } else {
    epilogue = "self.__sandbox.runScript();";
  }
  return `${prelude(userLines)}${code}\n;${epilogue}\n`;
}

/**
 * CSP for the sandbox document, inherited by the blob worker: no network of any kind (fetch,
 * dynamic import(), WebSocket, images, …). Inline + blob: scripts are allowed only to start the
 * worker (or the fallback script); eval stays allowed so user code behaves like normal JavaScript.
 */
export const SANDBOX_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";

/** Bootstrap page for the sandboxed iframe: starts the worker and relays its messages to the app. */
export function buildIframeHtml(workerSource: string): string {
  // `<` is escaped so the code can never close the <script> element it's embedded in.
  const src = JSON.stringify(workerSource).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}"></head><body><script>
(function () {
  var src = ${src};
  var send = function (m) { parent.postMessage(m, "*"); };
  var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  var heard = false;
  function inline() {
    window.onerror = function (message, _source, line) {
      if (window.__sandbox) return false;
      send({ type: "error", message: String(message), line: line || null });
      send({ type: "done" });
      return true;
    };
    var s = document.createElement("script");
    s.src = url;
    document.body.appendChild(s);
  }
  var worker = null;
  try { worker = new Worker(url); } catch (e) { worker = null; }
  if (!worker) { inline(); return; }
  worker.onmessage = function (e) { heard = true; send(e.data); };
  worker.onerror = function (e) {
    e.preventDefault();
    if (!heard && !e.lineno && !e.message) { worker.terminate(); inline(); return; }
    send({ type: "error", message: e.message || "The code could not run.", line: e.lineno || null });
    send({ type: "done" });
  };
})();
</script></body></html>`;
}
