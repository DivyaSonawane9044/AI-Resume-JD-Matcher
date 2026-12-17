import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/** A mock interview with Divya: questions predicted from a JD (+ resume), answered one at a time. */
export const QUESTION_TYPES = ["technical", "behavioural", "hr", "role"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const SESSION_STATUSES = ["active", "completed"] as const;

const questionSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: QUESTION_TYPES, required: true },
    text: { type: String, required: true, maxlength: 600 },
    whyAsked: { type: String, default: "", maxlength: 600 },
    idealPoints: { type: [String], default: [] },
  },
  { _id: false },
);

const feedbackSchema = new Schema(
  {
    score: { type: Number, required: true, min: 0, max: 10 },
    /** STAR checklist; only set for behavioural questions. */
    star: {
      type: new Schema(
        { situation: Boolean, task: Boolean, action: Boolean, result: Boolean },
        { _id: false },
      ),
      default: null,
    },
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    missingPoints: { type: [String], default: [] },
    sampleAnswer: { type: String, default: "" },
  },
  { _id: false },
);

const answerSchema = new Schema(
  {
    questionId: { type: String, required: true },
    answer: { type: String, required: true, maxlength: 4000 },
    feedback: { type: feedbackSchema, required: true },
    source: { type: String, enum: ["gemini", "mock"], required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", null], default: null },
    answeredAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const interviewSessionSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    analysisId: { type: Types.ObjectId, ref: "Analysis", default: null },
    jobTitle: { type: String, default: "", trim: true, maxlength: 120 },
    /** Trimmed copy of the JD (first 8,000 chars): enough context for feedback. */
    jobDescription: { type: String, required: true, maxlength: 8000 },
    questions: { type: [questionSchema], default: [] },
    answers: { type: [answerSchema], default: [] },
    status: { type: String, enum: SESSION_STATUSES, default: "active" },
    /** 0–100, recomputed by services/career/readiness.ts on every answer. */
    readiness: { type: Number, default: 0, min: 0, max: 100 },
    /** Where the questions came from (the UI shows the demo-data badge for "mock"). */
    source: { type: String, enum: ["gemini", "mock"], required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", null], default: null },
  },
  { timestamps: true },
);

interviewSessionSchema.index({ userId: 1, createdAt: -1 });

export type InterviewSession = InferSchemaType<typeof interviewSessionSchema>;
export type InterviewSessionDoc = HydratedDocument<InterviewSession>;
export const InterviewSessionModel = model("InterviewSession", interviewSessionSchema);

type Star = { situation: boolean; task: boolean; action: boolean; result: boolean };

export function toInterviewAnswerDTO(a: InterviewSession["answers"][number]) {
  const f = a.feedback;
  return {
    questionId: a.questionId,
    answer: a.answer,
    feedback: {
      score: f.score,
      star: f.star
        ? ({ situation: !!f.star.situation, task: !!f.star.task, action: !!f.star.action, result: !!f.star.result } satisfies Star)
        : null,
      strengths: [...f.strengths],
      improvements: [...f.improvements],
      missingPoints: [...f.missingPoints],
      sampleAnswer: f.sampleAnswer,
    },
    source: a.source as "gemini" | "mock",
    mockReason: a.mockReason ?? null,
    answeredAt: a.answeredAt,
  };
}

export function toInterviewSessionDTO(s: InterviewSessionDoc) {
  return {
    id: s.id as string,
    analysisId: s.analysisId ? String(s.analysisId) : null,
    jobTitle: s.jobTitle,
    jobDescription: s.jobDescription,
    questions: s.questions.map((q) => ({
      id: q.id,
      type: q.type as QuestionType,
      text: q.text,
      whyAsked: q.whyAsked,
      idealPoints: [...q.idealPoints],
    })),
    answers: s.answers.map(toInterviewAnswerDTO),
    status: s.status as (typeof SESSION_STATUSES)[number],
    readiness: s.readiness,
    source: s.source as "gemini" | "mock",
    mockReason: s.mockReason ?? null,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}
export type InterviewSessionDTO = ReturnType<typeof toInterviewSessionDTO>;
