/* Minimal logger: easy to swap for pino later without touching call sites. */
const silent = process.env.NODE_ENV === "test";

export const logger = {
  info: (...args: unknown[]) => !silent && console.log("[info]", ...args),
  warn: (...args: unknown[]) => !silent && console.warn("[warn]", ...args),
  error: (...args: unknown[]) => console.error("[error]", ...args),
};
