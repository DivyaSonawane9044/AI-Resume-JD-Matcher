import { Schema, model } from "mongoose";

/**
 * Gemini results keyed by sha256(prompt version + model + resume text + JD).
 * The same resume + JD is never sent to the API twice (free-tier quota). Entries expire after 30 days.
 */
const cacheSchema = new Schema(
  {
    hash: { type: String, required: true, unique: true },
    analysis: { type: Schema.Types.Mixed, required: true },
    model: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  },
  { versionKey: false },
);

export const AnalysisCacheModel = model("AnalysisCache", cacheSchema);
