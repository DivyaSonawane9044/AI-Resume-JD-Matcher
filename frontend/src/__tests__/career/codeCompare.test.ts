import { describe, expect, it } from "vitest";
import { deepEqual, formatArgs, formatValue } from "../../lib/career/codeCompare";
import { buildIframeHtml, buildWorkerSource, SANDBOX_CSP } from "../../workers/career/sandboxRuntime";
import { handleError, normaliseHandle } from "../../lib/career/codingHandles";

describe("deepEqual (Code Quest output comparison)", () => {
  it("compares primitives without coercion", () => {
    expect(deepEqual(1, 1)).toBe(true);
    expect(deepEqual("a", "a")).toBe(true);
    expect(deepEqual(true, true)).toBe(true);
    expect(deepEqual(null, null)).toBe(true);
    expect(deepEqual(undefined, undefined)).toBe(true);
    expect(deepEqual(1, "1")).toBe(false);
    expect(deepEqual(0, false)).toBe(false);
    expect(deepEqual(null, undefined)).toBe(false);
    expect(deepEqual("", 0)).toBe(false);
  });

  it("treats NaN = NaN, 0 = -0 and tiny float differences as equal", () => {
    expect(deepEqual(Number.NaN, Number.NaN)).toBe(true);
    expect(deepEqual(0, -0)).toBe(true);
    expect(deepEqual(0.1 + 0.2, 0.3)).toBe(true);
    expect(deepEqual(2.5, 2.5000001)).toBe(false);
    expect(deepEqual(Infinity, Infinity)).toBe(true);
    expect(deepEqual(Infinity, -Infinity)).toBe(false);
    expect(deepEqual(1e21, 1e21 + 1)).toBe(true); // relative tolerance
  });

  it("compares arrays in order, deeply", () => {
    expect(deepEqual([1, [2, 3]], [1, [2, 3]])).toBe(true);
    expect(deepEqual([1, 2], [2, 1])).toBe(false);
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(deepEqual([[]], [[]])).toBe(true);
    expect(deepEqual([], {})).toBe(false);
    expect(deepEqual({ 0: 1, length: 1 }, [1])).toBe(false);
    expect(deepEqual([undefined], [null])).toBe(false);
  });

  it("compares objects by keys in any order, ignoring undefined values like JSON does", () => {
    expect(deepEqual({ a: 1, b: { c: [1] } }, { b: { c: [1] }, a: 1 })).toBe(true);
    expect(deepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(deepEqual({ a: 1 }, { b: 1 })).toBe(false);
    expect(deepEqual(Object.create(null), {})).toBe(true);
  });

  it("compares Map, Set and Date by content but never with plain values", () => {
    expect(deepEqual(new Set([1, [2]]), new Set([[2], 1]))).toBe(true);
    expect(deepEqual(new Set([1, 1]), new Set([1, 2]))).toBe(false);
    expect(deepEqual(new Map([["a", [1]]]), new Map([["a", [1]]]))).toBe(true);
    expect(deepEqual(new Map([["a", 1]]), new Map([["a", 2]]))).toBe(false);
    expect(deepEqual(new Set([1]), [1])).toBe(false);
    expect(deepEqual(new Date(5), new Date(5))).toBe(true);
    expect(deepEqual(new Date(5), 5)).toBe(false);
  });

  it("formats values and arguments for the results table", () => {
    expect(formatValue([1, "a", null, undefined, { k: true }])).toBe('[1, "a", null, undefined, { k: true }]');
    expect(formatValue(-0)).toBe("0");
    expect(formatValue({ "two words": 1 })).toBe('{ "two words": 1 }');
    expect(formatValue(new Set([1]))).toBe("Set {1}");
    expect(formatValue("x".repeat(500)).length).toBe(300);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(formatValue(cyclic)).toBe("{ self: [Circular] }");
    expect(formatArgs([[3, 8], 13])).toBe("[3, 8], 13");
  });
});

describe("sandbox source", () => {
  it("keeps the user's line numbers: the prelude is one line and code starts on it", () => {
    const code = "function f() {\n  return 1;\n}";
    const src = buildWorkerSource({ kind: "tests", code, functionName: "f", tests: [{ args: [] }] });
    const lines = src.split("\n");
    expect(lines[0]!.endsWith("function f() {")).toBe(true);
    expect(lines[1]).toBe("  return 1;");
    expect(lines[2]).toBe("}");
    expect(lines[3]).toMatch(/^;self\.__sandbox\.runTests\(typeof f === "function"/);
    // Network/storage APIs are removed before the user's code runs.
    for (const api of ["fetch", "XMLHttpRequest", "WebSocket", "importScripts", "indexedDB", "caches", "EventSource"]) expect(lines[0]).toContain(`"${api}"`);
  });

  it("rejects function names that aren't identifiers", () => {
    expect(() => buildWorkerSource({ kind: "tests", code: "", functionName: "f();alert(1)//", tests: [] })).toThrow();
  });

  it("embeds code so it can't break out of the bootstrap <script>, under a no-network CSP", () => {
    const html = buildIframeHtml(buildWorkerSource({ kind: "script", code: "const s = '</script><script>alert(1)</script>';" }));
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).toContain(SANDBOX_CSP);
    expect(SANDBOX_CSP).toMatch(/default-src 'none'/);
    expect(SANDBOX_CSP).toMatch(/connect-src 'none'/);
  });
});

describe("coding handles (client-side check)", () => {
  it("normalises pasted links and validates formats", () => {
    expect(normaliseHandle("github", " https://github.com/octo-cat ")).toBe("octo-cat");
    expect(normaliseHandle("codeforces", "codeforces.com/profile/tourist")).toBe("tourist");
    expect(handleError("github", "octo-cat")).toBeNull();
    expect(handleError("github", "")).toBeNull();
    expect(handleError("github", "bad--name")).toMatch(/GitHub/);
    expect(handleError("codechef", "9lives")).toMatch(/start with a letter/);
  });
});
