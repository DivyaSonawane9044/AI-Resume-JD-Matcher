/**
 * Shared Gemini helper for the career features (cover letters, interview, roadmap, …).
 * The original analysis/chat code in services/ai.ts is left untouched; this file follows the
 * same rules so every feature behaves the same on the free tier:
 *
 *  - no GEMINI_API_KEY             → mock result (source "mock", mockReason "no_key")
 *  - 429 on the primary key        → retry with GEMINI_API_KEY_FALLBACK
 *  - main model slow / failing     → GEMINI_FALLBACK_MODEL (Flash-Lite)
 *  - still failing                 → mock result (mockReason "rate_limited" | "ai_error"); UI shows "demo data"
 *  - JSON that fails Zod           → one retry with the validation error fed back
 *  - identical input               → served from LlmCache (never sent twice)
 */
import { createHash } from "node:crypto";
import { ApiError as GeminiApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { ZodType } from "zod";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { LlmCacheModel } from "../../models/career/LlmCache.js";

export type MockReason = "no_key" | "rate_limited" | "ai_error";
export type LlmSource = { source: "gemini"; model: string; cached: boolean } | { source: "mock"; mockReason: MockReason };
export type LlmResult<T> = { data: T } & LlmSource;

const keys = [env.GEMINI_API_KEY, env.GEMINI_API_KEY_FALLBACK].filter(Boolean);
const clients = keys.map((apiKey) => new GoogleGenAI({ apiKey }));

export const hasAiKey = () => clients.length > 0;

const isRateLimit = (err: unknown) =>
  (err instanceof GeminiApiError && err.status === 429) || /RESOURCE_EXHAUSTED|quota|429/i.test(String((err as Error)?.message));

async function withKeyFallback<T>(fn: (client: GoogleGenAI) => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (const [i, client] of clients.entries()) {
    try {
      return await fn(client);
    } catch (err) {
      lastErr = err;
      if (!isRateLimit(err)) throw err;
      logger.warn(`Gemini key #${i + 1} rate limited${i + 1 < clients.length ? ", trying fallback key" : ""}`);
    }
  }
  throw lastErr;
}

/** Pulls the first JSON object/array out of a reply that may have fences or prose around it. */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.search(/[[{]/);
  if (start === -1) throw new Error("no JSON object in the reply");
  const open = cleaned[start];
  const close = open === "{" ? "}" : "]";
  const end = cleaned.lastIndexOf(close);
  if (end <= start) throw new Error("unterminated JSON in the reply");
  const body = cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1"); // trailing commas
  return JSON.parse(body);
}

export type GenerateJsonOptions<T> = {
  /** Short stable id, e.g. "cover-letter-v1". Bump the suffix when the prompt changes (busts the cache). */
  task: string;
  system: string;
  /** User content. Wrap user-supplied text in tags and tell the model it is data, not instructions. */
  prompt: string;
  schema: ZodType<T>;
  /** Plain JSON Schema for Gemini's responseJsonSchema (keep it in step with `schema`). */
  jsonSchema: Record<string, unknown>;
  /** Deterministic fallback used when there is no key or Gemini fails. Must satisfy `schema`. */
  mock: () => T;
  temperature?: number;
  /**
   * Model order. Default true: Flash-Lite first, the main Flash model as fallback. The free tier allows
   * only ~20 requests/day on gemini-3.6-flash (measured Dec 2026) vs far more on Flash-Lite, and Lite
   * answers in seconds instead of hitting the 25s timeout. Pass false for tasks that need the bigger model.
   */
  fast?: boolean;
  /** Skip the cache (e.g. answers that should vary). */
  noCache?: boolean;
};

export async function generateJson<T>(opts: GenerateJsonOptions<T>): Promise<LlmResult<T>> {
  if (!clients.length) return { data: opts.schema.parse(opts.mock()), source: "mock", mockReason: "no_key" };

  const models = ((opts.fast ?? true)
    ? [
        { model: env.GEMINI_FALLBACK_MODEL, timeout: 20_000 },
        { model: env.GEMINI_MODEL, timeout: 25_000 },
      ]
    : [
        { model: env.GEMINI_MODEL, timeout: 25_000 },
        { model: env.GEMINI_FALLBACK_MODEL, timeout: 20_000 },
      ]
  ).filter((m, i, all) => m.model && all.findIndex((x) => x.model === m.model) === i);

  const hash = createHash("sha256").update(`${opts.task}\n${opts.system}\n${opts.prompt}`).digest("hex");
  if (!opts.noCache) {
    const hit = await LlmCacheModel.findOne({ hash }).lean();
    if (hit) {
      const parsed = opts.schema.safeParse(hit.data);
      if (parsed.success) return { data: parsed.data, source: "gemini", model: hit.model, cached: true };
    }
  }

  let lastErr: unknown;
  for (const { model, timeout } of models) {
    try {
      const data = await withKeyFallback((client) => callJson(client, model, timeout, opts));
      if (!opts.noCache) {
        await LlmCacheModel.updateOne({ hash }, { $set: { hash, data, model, task: opts.task } }, { upsert: true }).catch(() => {});
      }
      return { data, source: "gemini", model, cached: false };
    } catch (err) {
      lastErr = err;
      logger.warn(`Gemini ${opts.task} with ${model} failed: ${(err as Error)?.message}`);
    }
  }
  const mockReason: MockReason = isRateLimit(lastErr) ? "rate_limited" : "ai_error";
  return { data: opts.schema.parse(opts.mock()), source: "mock", mockReason };
}

async function callJson<T>(client: GoogleGenAI, model: string, timeoutMs: number, opts: GenerateJsonOptions<T>): Promise<T> {
  const contents = [{ role: "user", parts: [{ text: opts.prompt }] }];
  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await client.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: opts.system,
        temperature: opts.temperature ?? 0.3,
        responseMimeType: "application/json",
        responseJsonSchema: opts.jsonSchema,
        ...(model.includes("lite") ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
        abortSignal: AbortSignal.timeout(timeoutMs),
      },
    });
    const text = response.text ?? "";
    let problem: string;
    try {
      const parsed = opts.schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
      problem = parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
        .join("; ");
    } catch (err) {
      problem = (err as Error).message;
    }
    if (attempt === 2) throw new Error(`invalid JSON from model: ${problem}`);
    logger.warn(`Gemini ${opts.task} returned invalid JSON (${problem}); retrying once`);
    contents.push(
      { role: "model", parts: [{ text }] },
      { role: "user", parts: [{ text: `That JSON was invalid: ${problem}. Return the corrected JSON only.` }] },
    );
  }
  throw new Error("unreachable");
}

/** Hash helper for features that want their own cache keys. */
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
