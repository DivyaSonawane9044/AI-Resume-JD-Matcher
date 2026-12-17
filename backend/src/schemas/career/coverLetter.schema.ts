import { z } from "zod";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid analysis id.");

export const COVER_LETTER_TONES = ["formal", "friendly", "enthusiastic"] as const;
export const COVER_LETTER_LENGTHS = ["short", "standard"] as const;

/** Resume comes from one of the user's analyses OR is pasted; the JD can come from that analysis too. */
export const coverLetterRequestSchema = z
  .object({
    analysisId: objectId.optional(),
    resumeText: z
      .string()
      .trim()
      .min(200, "Paste your full resume (at least 200 characters).")
      .max(20_000, "Resume is too long (max 20,000 characters).")
      .optional(),
    jobDescription: z
      .string()
      .trim()
      .min(80, "Paste the full job description (at least 80 characters).")
      .max(12_000, "Job description is too long (max 12,000 characters).")
      .optional(),
    company: z.string().trim().max(120).optional().default(""),
    role: z.string().trim().max(120).optional().default(""),
    tone: z.enum(COVER_LETTER_TONES).default("formal"),
    length: z.enum(COVER_LETTER_LENGTHS).default("standard"),
  })
  .refine((v) => v.analysisId || v.resumeText, {
    message: "Pick one of your analyses or paste your resume.",
    path: ["resumeText"],
  });

export type CoverLetterRequest = z.infer<typeof coverLetterRequestSchema>;

const text = (max: number) => z.string().trim().min(1).max(max);

/** What the model returns. */
export const coverLetterAiSchema = z.object({
  letter: z.object({
    greeting: text(120),
    paragraphs: z.array(text(1500)).min(2).max(6),
    closing: text(120),
    signature: text(120),
  }),
  highlights: z
    .array(z.string().trim())
    .default([])
    .transform((l) => l.filter(Boolean).slice(0, 8)),
});

export type CoverLetterAi = z.infer<typeof coverLetterAiSchema>;

export const coverLetterJsonSchema = {
  type: "object",
  properties: {
    letter: {
      type: "object",
      properties: {
        greeting: { type: "string" },
        paragraphs: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 6 },
        closing: { type: "string" },
        signature: { type: "string" },
      },
      required: ["greeting", "paragraphs", "closing", "signature"],
    },
    highlights: { type: "array", items: { type: "string" }, maxItems: 8 },
  },
  required: ["letter", "highlights"],
};
