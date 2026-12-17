import { z } from "zod";

/* ─────────────────────────────────────────────────────────────────────────────
 * What we ask Gemini to return. Kept deliberately small and flat: every extra
 * field is another place for the model to drift.
 * ──────────────────────────────────────────────────────────────────────────── */

const clampScore = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * Models don't always return a clean integer: we've seen 78, 78.5, "78", "78/100",
 * "78%" and 0.78. Accept all of them and normalise to an integer 0–100.
 */
export const scoreSchema = z.preprocess((v) => {
  if (typeof v === "string") {
    const m = v.match(/-?\d+(\.\d+)?/);
    if (!m) return v;
    v = Number(m[0]);
  }
  if (typeof v === "number" && v > 0 && v <= 1 && !Number.isInteger(v)) return v * 100; // 0.78 → 78
  return v;
}, z.number().finite().transform(clampScore));

const keywordList = z
  .array(z.string())
  .default([])
  .transform((list) => dedupeKeywords(list).slice(0, 30));

const textList = (max: number) =>
  z
    .array(z.string())
    .default([])
    .transform((l) => l.map((s) => s.trim()).filter(Boolean).slice(0, max));

const sectionSchema = z.object({
  score: scoreSchema,
  feedback: z.string().trim().min(1),
  strengths: textList(5),
  improvements: textList(5),
});

const stripBullet = (s: string) => s.replace(/^\s*[•\-*▪◦●]\s*/, "").trim();

export const bulletRewriteSchema = z.object({
  original: z.string().transform(stripBullet).pipe(z.string().min(1)),
  improved: z.string().transform(stripBullet).pipe(z.string().min(1)),
  reason: z.string().trim().default(""),
});

export const aiAnalysisSchema = z.object({
  jobTitle: z.string().trim().max(120).default(""),
  company: z.string().trim().max(120).default(""),
  summary: z.string().trim().min(1),
  score: scoreSchema,
  matchedKeywords: keywordList,
  missingKeywords: keywordList,
  sections: z.object({
    skills: sectionSchema,
    experience: sectionSchema,
    projects: sectionSchema,
  }),
  bulletRewrites: z.array(bulletRewriteSchema).default([]).transform((l) => l.slice(0, 6)),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

/** The final, post-processed result we store and send to the client. */
export type AnalysisResult = Omit<AiAnalysis, "bulletRewrites"> & {
  scoreBreakdown: { ai: number; keywordCoverage: number };
  bulletRewrites: (z.infer<typeof bulletRewriteSchema> & { needsReview: boolean; reviewNotes: string[] })[];
};

/** JSON Schema sent to Gemini as `responseJsonSchema` (a hint; we still validate with Zod). */
export const aiAnalysisJsonSchema = (() => {
  const section = {
    type: "object",
    properties: {
      score: { type: "integer", minimum: 0, maximum: 100 },
      feedback: { type: "string" },
      strengths: { type: "array", items: { type: "string" }, maxItems: 5 },
      improvements: { type: "array", items: { type: "string" }, maxItems: 5 },
    },
    required: ["score", "feedback", "strengths", "improvements"],
  };
  return {
    type: "object",
    properties: {
      jobTitle: { type: "string" },
      company: { type: "string" },
      summary: { type: "string" },
      score: { type: "integer", minimum: 0, maximum: 100 },
      matchedKeywords: { type: "array", items: { type: "string" }, maxItems: 30 },
      missingKeywords: { type: "array", items: { type: "string" }, maxItems: 30 },
      sections: {
        type: "object",
        properties: { skills: section, experience: section, projects: section },
        required: ["skills", "experience", "projects"],
      },
      bulletRewrites: {
        type: "array",
        maxItems: 6,
        items: {
          type: "object",
          properties: { original: { type: "string" }, improved: { type: "string" }, reason: { type: "string" } },
          required: ["original", "improved", "reason"],
        },
      },
    },
    required: ["jobTitle", "company", "summary", "score", "matchedKeywords", "missingKeywords", "sections", "bulletRewrites"],
  };
})();

export function dedupeKeywords(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const k = raw.trim().replace(/\s+/g, " ");
    const key = k.toLowerCase();
    if (k && k.length <= 40 && !seen.has(key)) {
      seen.add(key);
      out.push(k);
    }
  }
  return out;
}

export class AiResponseError extends Error {
  constructor(message: string, readonly raw: string) {
    super(message);
    this.name = "AiResponseError";
  }
}

/**
 * Turns raw model text into a validated AiAnalysis.
 * Handles the failure modes we actually hit: ```json fences, prose before/after
 * the object, trailing commas, and loosely-typed scores. Throws AiResponseError
 * if it still isn't valid, so the caller can retry or fall back.
 */
export function parseAiAnalysis(raw: string): AiAnalysis {
  const json = extractJsonObject(raw);
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    try {
      data = JSON.parse(json.replace(/,\s*([}\]])/g, "$1")); // trailing commas
    } catch {
      throw new AiResponseError("Model did not return valid JSON", raw);
    }
  }
  const parsed = aiAnalysisSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AiResponseError(`Model JSON failed validation at "${issue?.path.join(".")}": ${issue?.message}`, raw);
  }
  return parsed.data;
}

function extractJsonObject(raw: string): string {
  const unfenced = raw.replace(/```(?:json)?/gi, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AiResponseError("No JSON object found in model output", raw);
  return unfenced.slice(start, end + 1);
}

/* ─── Request validation ────────────────────────────────────────────────────── */

export const createAnalysisSchema = z.object({
  jobDescription: z
    .string()
    .trim()
    .min(80, "Paste the full job description (at least 80 characters).")
    .max(12_000, "Job description is too long (max 12,000 characters)."),
  jobTitle: z.string().trim().max(120).optional().default(""),
});
