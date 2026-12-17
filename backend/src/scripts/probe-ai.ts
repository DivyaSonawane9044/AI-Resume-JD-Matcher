/** Latency probe for Gemini models (manual debugging aid): `npx tsx src/scripts/probe-ai.ts model-a,model-b`. */
import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
const probes: [string, string, Record<string, unknown>][] = (process.argv[2]?.split(",") ?? ["gemini-3.5-flash-lite"]).map(
  (m) => [m, "plain", {}],
);
for (const [model, label, config] of probes) {
  const t = Date.now();
  try {
    const r = await ai.models.generateContent({
      model,
      contents: 'Reply with {"ok":true} only.',
      config: { ...config, abortSignal: AbortSignal.timeout(30_000) },
    });
    console.log(model.padEnd(24), label.padEnd(6), `${Date.now() - t}ms`, JSON.stringify(r.text?.slice(0, 40)), r.usageMetadata?.thoughtsTokenCount ?? 0, "thought tokens");
  } catch (e) {
    console.log(model.padEnd(24), label.padEnd(6), `${Date.now() - t}ms`, "ERROR", (e as { status?: number }).status ?? "", String((e as Error).message).slice(0, 160));
  }
}
