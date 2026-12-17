import { z } from "zod";
import { QUEST_TRACKS } from "../../data/career/questionBanks.js";
import { PERSONALITY_ITEMS } from "../../data/career/personalityItems.js";
import { ATTEMPT_DIFFICULTIES } from "../../models/career/QuizAttempt.js";

/* ── Requests ──────────────────────────────────────────────────────────────── */

export const QUIZ_MIN = 5;
export const QUIZ_MAX = 20;

export const startQuestSchema = z
  .object({
    track: z.enum(QUEST_TRACKS),
    topic: z
      .string()
      .trim()
      .max(80, "Keep the topic under 80 characters.")
      .optional()
      .transform((t) => t || undefined),
    difficulty: z.enum(ATTEMPT_DIFFICULTIES).default("mixed"),
    count: z.coerce
      .number()
      .int()
      .min(QUIZ_MIN, `Pick ${QUIZ_MIN}–${QUIZ_MAX} questions.`)
      .max(QUIZ_MAX, `Pick ${QUIZ_MIN}–${QUIZ_MAX} questions.`)
      .default(10),
    source: z.enum(["bank", "ai"]).default("bank"),
  })
  .refine((v) => v.track !== "custom" || (v.topic && v.topic.length >= 2), {
    message: "Enter a topic for a custom quest.",
    path: ["topic"],
  });
export type StartQuestInput = z.infer<typeof startQuestSchema>;

export const submitQuestSchema = z.object({
  responses: z
    .array(
      z.object({
        questionId: z.string().trim().min(1).max(40),
        choiceIndex: z.number().int().min(0).max(3).nullable(),
      }),
    )
    .max(QUIZ_MAX),
  durationSec: z.number().finite().min(0).max(24 * 3600).default(0),
});
export type SubmitQuestInput = z.infer<typeof submitQuestSchema>;

const ITEM_IDS = new Set(PERSONALITY_ITEMS.map((i) => i.id));

export const submitPersonalitySchema = z.object({
  answers: z
    .array(z.object({ itemId: z.string().refine((id) => ITEM_IDS.has(id), "Unknown item."), value: z.number().int().min(1).max(5) }))
    .length(PERSONALITY_ITEMS.length, `Answer all ${PERSONALITY_ITEMS.length} statements.`)
    .refine((a) => new Set(a.map((x) => x.itemId)).size === a.length, "Each statement can be answered once."),
});
export type SubmitPersonalityInput = z.infer<typeof submitPersonalitySchema>;

/* ── AI output ─────────────────────────────────────────────────────────────── */

/**
 * Deliberately lenient: one malformed question shouldn't throw away the whole reply.
 * validateAiQuestions() (services/career/quest.service.ts) does the strict per-question checks.
 */
export const aiQuizSchema = z.object({
  questions: z
    .array(
      z.object({
        text: z.string(),
        options: z.array(z.string()),
        answerIndex: z.coerce.number(),
        explanation: z.string().default(""),
        topic: z.string().default(""),
      }),
    )
    .min(1),
});
export type AiQuiz = z.infer<typeof aiQuizSchema>;

export const aiQuizJsonSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          answerIndex: { type: "integer", minimum: 0, maximum: 3 },
          explanation: { type: "string" },
          topic: { type: "string" },
        },
        required: ["text", "options", "answerIndex", "explanation", "topic"],
      },
    },
  },
  required: ["questions"],
};
