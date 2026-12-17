/**
 * How Code Quest decides whether a test passed: deep equality between what the user's function
 * returned (structured-cloned out of the sandbox) and the expected JSON value.
 *
 *  - arrays: same length, equal element by element (order matters)
 *  - plain objects: same keys in any order; keys whose value is undefined are ignored, like JSON
 *  - numbers: NaN equals NaN, 0 equals -0, and floats within 1e-9 (relative) are equal (0.1 + 0.2 === 0.3)
 *  - Map / Set / Date are compared by content, but never equal a plain array/object
 *  - no type coercion: 1 ≠ "1", null ≠ undefined, [] ≠ {}
 */
const EPSILON = 1e-9;

const isPlainObject = (v: unknown): v is Record<string, unknown> => {
  if (typeof v !== "object" || v === null) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

function numbersEqual(a: number, b: number): boolean {
  if (a === b) return true; // also 0 === -0
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return numbersEqual(a, b);
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;

  const x = a as object;
  const y = b as object;
  if (Array.isArray(x) || Array.isArray(y)) {
    if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length) return false;
    return x.every((item, i) => deepEqual(item, y[i]));
  }
  if (x instanceof Date || y instanceof Date) {
    return x instanceof Date && y instanceof Date && numbersEqual(x.getTime(), y.getTime());
  }
  if (x instanceof Set || y instanceof Set) {
    if (!(x instanceof Set) || !(y instanceof Set) || x.size !== y.size) return false;
    const rest = [...y];
    return [...x].every((item) => {
      const i = rest.findIndex((other) => deepEqual(item, other));
      if (i === -1) return false;
      rest.splice(i, 1);
      return true;
    });
  }
  if (x instanceof Map || y instanceof Map) {
    if (!(x instanceof Map) || !(y instanceof Map) || x.size !== y.size) return false;
    return [...x].every(([k, v]) => y.has(k) && deepEqual(v, y.get(k)));
  }
  if (!isPlainObject(x) || !isPlainObject(y)) return false;
  const keysOf = (o: Record<string, unknown>) => Object.keys(o).filter((k) => o[k] !== undefined);
  const kx = keysOf(x);
  const ky = keysOf(y);
  if (kx.length !== ky.length) return false;
  return kx.every((k) => Object.prototype.hasOwnProperty.call(y, k) && deepEqual(x[k], y[k]));
}

/** Readable one-line rendering of a test value, for the results table. Long values are shortened. */
export function formatValue(value: unknown, max = 300): string {
  const seen = new WeakSet<object>();
  const walk = (v: unknown): string => {
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "number") return Object.is(v, -0) ? "0" : String(v);
    if (typeof v === "bigint") return `${v}n`;
    if (typeof v === "string") return JSON.stringify(v);
    if (typeof v !== "object") return String(v);
    if (seen.has(v)) return "[Circular]";
    seen.add(v);
    if (Array.isArray(v)) return `[${v.map(walk).join(", ")}]`;
    if (v instanceof Set) return `Set {${[...v].map(walk).join(", ")}}`;
    if (v instanceof Map) return `Map {${[...v].map(([k, val]) => `${walk(k)} => ${walk(val)}`).join(", ")}}`;
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? "Invalid Date" : v.toISOString();
    const entries = Object.entries(v as Record<string, unknown>).map(([k, val]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${walk(val)}`);
    return entries.length ? `{ ${entries.join(", ")} }` : "{}";
  };
  const out = walk(value);
  return out.length > max ? `${out.slice(0, max - 1)}…` : out;
}

/** Arguments as they'd appear in a call: (1, [2, 3], "x"). */
export const formatArgs = (args: unknown[]) => args.map((a) => formatValue(a, 200)).join(", ");
