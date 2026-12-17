import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { QUEST_TRACKS, QUESTION_DIFFICULTIES } from "../../data/career/questionBanks.js";

/**
 * One quiz attempt. The questions (with answers) are stored here when the quiz starts; the client only
 * ever sees `answerIndex`/`explanation` after the attempt is submitted (see toQuizAttemptDTO).
 */
export const ATTEMPT_DIFFICULTIES = [...QUESTION_DIFFICULTIES, "mixed"] as const;
export type AttemptDifficulty = (typeof ATTEMPT_DIFFICULTIES)[number];
export const QUIZ_SOURCES = ["bank", "gemini", "mock"] as const;
export type QuizSource = (typeof QUIZ_SOURCES)[number];

const questionSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, maxlength: 1200 },
    options: { type: [String], required: true },
    answerIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: "", maxlength: 1200 },
    topic: { type: String, default: "", maxlength: 80 },
    difficulty: { type: String, enum: QUESTION_DIFFICULTIES, default: "medium" },
  },
  { _id: false },
);

const responseSchema = new Schema(
  {
    questionId: { type: String, required: true },
    choiceIndex: { type: Number, default: null, min: 0, max: 3 },
    correct: { type: Boolean, required: true },
  },
  { _id: false },
);

const topicScoreSchema = new Schema(
  { topic: { type: String, required: true }, correct: { type: Number, required: true }, total: { type: Number, required: true } },
  { _id: false },
);

const quizAttemptSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    track: { type: String, enum: QUEST_TRACKS, required: true },
    /** The topic the user asked for ("" = any topic in the track). */
    topic: { type: String, default: "", trim: true, maxlength: 80 },
    difficulty: { type: String, enum: ATTEMPT_DIFFICULTIES, default: "mixed" },
    questions: { type: [questionSchema], default: [] },
    responses: { type: [responseSchema], default: [] },
    /** 0–100 (percentage correct). Null until submitted. */
    score: { type: Number, default: null, min: 0, max: 100 },
    correct: { type: Number, default: null },
    total: { type: Number, required: true },
    topicBreakdown: { type: [topicScoreSchema], default: [] },
    timeLimitSec: { type: Number, required: true },
    durationSec: { type: Number, default: null },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: null },
    /** What the user asked for ("bank" | "ai") and where the questions actually came from. */
    requestedSource: { type: String, enum: ["bank", "ai"], required: true },
    source: { type: String, enum: QUIZ_SOURCES, required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", null], default: null },
    /** Short, user-facing note, e.g. when AI questions were topped up from the bank. */
    note: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true },
);

quizAttemptSchema.index({ userId: 1, createdAt: -1 });
quizAttemptSchema.index({ userId: 1, submittedAt: -1 });

export type QuizAttempt = InferSchemaType<typeof quizAttemptSchema>;
export type QuizAttemptDoc = HydratedDocument<QuizAttempt>;
export const QuizAttemptModel = model("QuizAttempt", quizAttemptSchema);

export function remainingSeconds(a: { startedAt: Date; timeLimitSec: number }, now = Date.now()): number {
  return Math.max(0, Math.ceil(a.timeLimitSec - (now - new Date(a.startedAt).getTime()) / 1000));
}

/** The only attempt shape sent to the client. Answers and explanations appear only once submitted. */
export function toQuizAttemptDTO(a: QuizAttemptDoc) {
  const submitted = !!a.submittedAt;
  const byId = new Map(a.responses.map((r) => [r.questionId, r]));
  return {
    id: a.id as string,
    track: a.track,
    topic: a.topic,
    difficulty: a.difficulty as AttemptDifficulty,
    status: submitted ? ("submitted" as const) : ("in_progress" as const),
    requestedSource: a.requestedSource as "bank" | "ai",
    source: a.source as QuizSource,
    mockReason: a.mockReason ?? null,
    note: a.note,
    timeLimitSec: a.timeLimitSec,
    remainingSec: submitted ? 0 : remainingSeconds(a),
    startedAt: a.startedAt,
    submittedAt: a.submittedAt ?? null,
    total: a.total,
    questions: a.questions.map((q) => {
      const base = { id: q.id, text: q.text, options: [...q.options], topic: q.topic };
      if (!submitted) return base;
      const r = byId.get(q.id);
      return {
        ...base,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
        choiceIndex: r?.choiceIndex ?? null,
        correct: r?.correct ?? false,
      };
    }),
    result: submitted
      ? {
          score: a.score ?? 0,
          correct: a.correct ?? 0,
          total: a.total,
          durationSec: a.durationSec ?? 0,
          topicBreakdown: a.topicBreakdown.map((t) => ({ topic: t.topic, correct: t.correct, total: t.total })),
        }
      : null,
  };
}
export type QuizAttemptDTO = ReturnType<typeof toQuizAttemptDTO>;
