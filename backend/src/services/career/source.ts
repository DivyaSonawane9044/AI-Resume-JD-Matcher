import type { LlmSource } from "../llm/generate.js";

/** What the client needs to know about where a result came from (drives the "Demo data" badge). */
export function sourceMeta(res: LlmSource) {
  return res.source === "gemini"
    ? { source: "gemini" as const, mockReason: null, model: res.model, cached: res.cached }
    : { source: "mock" as const, mockReason: res.mockReason, model: null, cached: false };
}
export type SourceMeta = ReturnType<typeof sourceMeta>;
