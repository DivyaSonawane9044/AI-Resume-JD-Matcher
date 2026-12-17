import { Schema, Types, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import type { AnalysisResult } from "../schemas/analysis.schema.js";

const analysisSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    jobTitle: { type: String, default: "", maxlength: 120 },
    company: { type: String, default: "", maxlength: 120 },
    jobDescription: { type: String, required: true },
    resumeFileName: { type: String, required: true },
    resumeText: { type: String, required: true }, // kept for chat context and the ATS check
    resumePages: { type: Number, default: null }, // from the PDF; null for DOCX (estimated from words)
    score: { type: Number, required: true, min: 0, max: 100 },
    // Validated by Zod (AnalysisResult) before it is saved, so Mixed is safe here.
    result: { type: Schema.Types.Mixed, required: true },
    source: { type: String, enum: ["gemini", "mock"], required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", "sample", null], default: null },
    model: { type: String, default: null },
    cached: { type: Boolean, default: false },
    inputHash: { type: String, required: true },
  },
  { timestamps: true },
);

analysisSchema.index({ userId: 1, createdAt: -1 });

export type Analysis = InferSchemaType<typeof analysisSchema> & { result: AnalysisResult };
export type AnalysisDoc = HydratedDocument<Analysis>;
export const AnalysisModel = model("Analysis", analysisSchema);

export function toAnalysisDTO(a: AnalysisDoc) {
  return {
    id: a.id as string,
    jobTitle: a.jobTitle,
    company: a.company,
    jobDescription: a.jobDescription,
    resumeFileName: a.resumeFileName,
    score: a.score,
    result: a.result as AnalysisResult,
    source: a.source,
    mockReason: a.mockReason ?? null,
    model: a.model ?? null,
    cached: a.cached,
    createdAt: a.createdAt,
  };
}
