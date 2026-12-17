import { z } from "zod";
import { QUESTION_TYPES } from "../../models/career/InterviewSession.js";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id.");

/* ── Requests ──────────────────────────────────────────────────────────────── */

export const createInterviewSchema = z
  .object({
    analysisId: objectId.optional(),
    jobDescription: z.string().trim().min(50, "Paste the full job description (at least 50 characters).").max(20_000).optional(),
    resumeText: z.string().trim().max(30_000).optional(),
    jobTitle: z.string().trim().max(120).optional(),
    count: z.coerce.number().int().min(5, "Pick 5–10 questions.").max(10, "Pick 5–10 questions.").default(6),
    /** Question types to include (all four by default). */
    mix: z.array(z.enum(QUESTION_TYPES)).min(1).max(4).optional(),
  })
  .refine((v) => v.analysisId || v.jobDescription, {
    message: "Choose an analysis or paste a job description.",
    path: ["jobDescription"],
  });
export type CreateInterviewInput = z.infer<typeof createInterviewSchema>;

export const answerSchema = z.object({
  questionId: z.string().trim().min(1).max(20),
  answer: z
    .string()
    .trim()
    .min(10, "Write a little more (at least 10 characters).")
    .max(4000, "Answer is too long (max 4,000 characters)."),
});

/* ── AI output ─────────────────────────────────────────────────────────────── */

const textList = (max: number) =>
  z
    .array(z.string())
    .default([])
    .transform((l) => l.map((s) => s.trim()).filter(Boolean).slice(0, max));

export const aiQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(QUESTION_TYPES),
        text: z.string().trim().min(8).max(600),
        whyAsked: z.string().trim().max(600).default(""),
        idealPoints: textList(6),
      }),
    )
    .min(1),
});
export type AiQuestions = z.infer<typeof aiQuestionsSchema>;

export const aiQuestionsJsonSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: [...QUESTION_TYPES] },
          text: { type: "string" },
          whyAsked: { type: "string" },
          idealPoints: { type: "array", items: { type: "string" }, maxItems: 6 },
        },
        required: ["type", "text", "whyAsked", "idealPoints"],
      },
    },
  },
  required: ["questions"],
};

const toScore10 = z.preprocess((v) => {
  if (typeof v === "string") {
    const m = v.match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : v;
  }
  return v;
}, z.number().finite().transform((n) => Math.min(10, Math.max(0, Math.round(n)))));

export const starSchema = z.object({
  situation: z.boolean(),
  task: z.boolean(),
  action: z.boolean(),
  result: z.boolean(),
});
export type Star = z.infer<typeof starSchema>;

export const aiFeedbackSchema = z.object({
  score: toScore10,
  star: starSchema.nullable().default(null),
  strengths: textList(5),
  improvements: textList(5),
  missingPoints: textList(6),
  sampleAnswer: z.string().trim().max(3000).default(""),
});
export type AiFeedback = z.infer<typeof aiFeedbackSchema>;

export const aiFeedbackJsonSchema = {
  type: "object",
  properties: {
    score: { type: "integer", minimum: 0, maximum: 10 },
    star: {
      type: ["object", "null"],
      properties: {
        situation: { type: "boolean" },
        task: { type: "boolean" },
        action: { type: "boolean" },
        result: { type: "boolean" },
      },
    },
    strengths: { type: "array", items: { type: "string" }, maxItems: 5 },
    improvements: { type: "array", items: { type: "string" }, maxItems: 5 },
    missingPoints: { type: "array", items: { type: "string" }, maxItems: 6 },
    sampleAnswer: { type: "string" },
  },
  required: ["score", "strengths", "improvements", "missingPoints", "sampleAnswer"],
};
