import { buildIframeHtml, buildWorkerSource, type ConsoleLevel, type SandboxEvent, type SandboxJob } from "../../workers/career/sandboxRuntime";
import { deepEqual } from "./codeCompare";

/**
 * Runs user JavaScript in a throwaway sandboxed iframe + worker (see workers/career/sandboxRuntime.ts)
 * and never in the app's own origin. Each run gets a fresh iframe; it's removed when the run
 * finishes, is cancelled, or hits the timeout, which also kills an infinite loop.
 */
export const SANDBOX_TIMEOUT_MS = 3000;

export type SandboxOutcome = { events: SandboxEvent[]; timedOut: boolean; durationMs: number };

const EVENT_TYPES = new Set(["console", "result", "error", "done"]);
const isSandboxEvent = (d: unknown): d is SandboxEvent => typeof d === "object" && d !== null && EVENT_TYPES.has((d as { type?: unknown }).type as string);

export function runInSandbox(job: SandboxJob, { timeoutMs = SANDBOX_TIMEOUT_MS, onEvent }: { timeoutMs?: number; onEvent?: (e: SandboxEvent) => void } = {}): Promise<SandboxOutcome> {
  return new Promise((resolve) => {
    const started = performance.now();
    const events: SandboxEvent[] = [];
    const iframe = document.createElement("iframe");
    // allow-scripts only: no allow-same-origin, forms, popups, modals or top navigation.
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("aria-hidden", "true");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.tabIndex = -1;
    iframe.title = "Code sandbox";
    iframe.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";

    let settled = false;
    const finish = (timedOut: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      iframe.remove(); // tears down the worker too
      resolve({ events, timedOut, durationMs: performance.now() - started });
    };

    function onMessage(e: MessageEvent) {
      // Only this run's iframe. Its origin is opaque ("null"), so the source window is the check.
      if (e.source !== iframe.contentWindow || !isSandboxEvent(e.data)) return;
      const event = e.data;
      if (event.type === "done") return finish(false);
      events.push(event);
      onEvent?.(event);
    }

    window.addEventListener("message", onMessage);
    const timer = window.setTimeout(() => finish(true), timeoutMs);
    iframe.srcdoc = buildIframeHtml(buildWorkerSource(job));
    document.body.appendChild(iframe);
  });
}

// ------------------------------------------------------------------ Code Quest tests

export type CodeTestCase = { args: unknown[]; expected: unknown };
export type TestStatus = "passed" | "failed" | "error" | "timeout" | "not-run";
export type ConsoleLine = { level: ConsoleLevel; text: string; test: number };

export type TestOutcome = {
  index: number;
  args: unknown[];
  expected: unknown;
  status: TestStatus;
  actual?: unknown;
  /** Set when the returned value couldn't leave the sandbox (e.g. a function). */
  actualDisplay?: string;
  error?: string;
  line?: number | null;
  ms?: number;
};

export type TestRun = {
  outcomes: TestOutcome[];
  passed: number;
  total: number;
  /** Syntax error, top-level error or missing function: nothing (or not everything) could run. */
  error: { message: string; line: number | null } | null;
  timedOut: boolean;
  console: ConsoleLine[];
  durationMs: number;
};

export async function runTests(code: string, functionName: string, tests: CodeTestCase[], timeoutMs = SANDBOX_TIMEOUT_MS): Promise<TestRun> {
  const { events, timedOut, durationMs } = await runInSandbox({ kind: "tests", code, functionName, tests: tests.map(({ args }) => ({ args })) }, { timeoutMs });
  const outcomes: TestOutcome[] = tests.map((t, index) => ({ index, args: t.args, expected: t.expected, status: "not-run" }));
  const consoleLines: ConsoleLine[] = [];
  let error: TestRun["error"] = null;

  for (const e of events) {
    if (e.type === "console") consoleLines.push({ level: e.level, text: e.text, test: e.test });
    else if (e.type === "error") error ??= { message: e.message, line: e.line };
    else if (e.type === "result") {
      const o = outcomes[e.index];
      if (!o) continue;
      o.ms = e.ms;
      if (!e.ok) Object.assign(o, { status: "error", error: e.error, line: e.line });
      else if (e.unclonable) Object.assign(o, { status: "failed", actualDisplay: e.display });
      else Object.assign(o, { status: deepEqual(e.value, o.expected) ? "passed" : "failed", actual: e.value });
    }
  }
  // The first test that never reported back is the one that was running when time ran out.
  if (timedOut) {
    const stuck = outcomes.find((o) => o.status === "not-run");
    if (stuck) stuck.status = "timeout";
  }
  return {
    outcomes,
    passed: outcomes.filter((o) => o.status === "passed").length,
    total: tests.length,
    error,
    timedOut,
    console: consoleLines,
    durationMs,
  };
}

// ------------------------------------------------------------------ Code Lab

export type ScriptRun = { console: ConsoleLine[]; errors: { message: string; line: number | null }[]; timedOut: boolean; durationMs: number };

export async function runScript(code: string, onLine?: (line: ConsoleLine) => void, timeoutMs = SANDBOX_TIMEOUT_MS): Promise<ScriptRun> {
  const consoleLines: ConsoleLine[] = [];
  const errors: ScriptRun["errors"] = [];
  const { timedOut, durationMs } = await runInSandbox(
    { kind: "script", code },
    {
      timeoutMs,
      onEvent: (e) => {
        if (e.type === "console") {
          const line = { level: e.level, text: e.text, test: -1 };
          consoleLines.push(line);
          onLine?.(line);
        } else if (e.type === "error") errors.push({ message: e.message, line: e.line });
      },
    },
  );
  return { console: consoleLines, errors, timedOut, durationMs };
}
