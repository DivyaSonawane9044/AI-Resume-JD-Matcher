import { z } from "zod";

const objectId = (what: string) => z.string().regex(/^[a-f0-9]{24}$/i, `Invalid ${what} id.`);

/**
 * POST /api/career/kit. The job is a JobListing (jobId) OR a pasted description;
 * the resume is one of the user's analyses OR pasted text.
 */
export const kitRequestSchema = z
  .object({
    jobId: objectId("job").optional(),
    jobDescription: z
      .string()
      .trim()
      .min(80, "Paste the full job description (at least 80 characters).")
      .max(12_000, "Job description is too long (max 12,000 characters).")
      .optional(),
    company: z.string().trim().max(120).optional().default(""),
    role: z.string().trim().max(120).optional().default(""),
    analysisId: objectId("analysis").optional(),
    resumeText: z
      .string()
      .trim()
      .min(200, "Paste your full resume (at least 200 characters).")
      .max(20_000, "Resume is too long (max 20,000 characters).")
      .optional(),
    saveToTracker: z.boolean().optional().default(false),
  })
  .refine((v) => v.analysisId || v.resumeText, { message: "Pick one of your analyses or paste your resume.", path: ["resumeText"] });

export type KitRequest = z.infer<typeof kitRequestSchema>;

/* ─── Outreach messages (LinkedIn note + cold email) ─────────────────────── */

export const CONNECTION_NOTE_MAX = 300;

/** Cuts at the last sentence (or word) boundary that fits. LinkedIn rejects notes over 300 characters. */
export function clampNote(text: string, max = CONNECTION_NOTE_MAX): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentenceEnd >= max * 0.6) return cut.slice(0, sentenceEnd + 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? Math.min(space, max - 1) : max - 1).replace(/[,;:\s]+$/, "")}…`;
}

export const outreachAiSchema = z.object({
  connectionNote: z.string().trim().min(20).max(1000).transform((s) => clampNote(s)),
  coldEmail: z.object({
    subject: z.string().trim().min(3).max(160),
    body: z.string().trim().min(80).max(3000),
  }),
});
export type OutreachAi = z.infer<typeof outreachAiSchema>;

export const outreachJsonSchema = {
  type: "object",
  properties: {
    connectionNote: { type: "string", maxLength: CONNECTION_NOTE_MAX },
    coldEmail: {
      type: "object",
      properties: { subject: { type: "string" }, body: { type: "string" } },
      required: ["subject", "body"],
    },
  },
  required: ["connectionNote", "coldEmail"],
};
