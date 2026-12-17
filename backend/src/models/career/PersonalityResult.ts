import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { WORK_STYLE_DIMENSIONS } from "../../data/career/personalityItems.js";

/** The user's latest work-style self-reflection result (one per user; retaking replaces it). */
const dimensionScoreSchema = new Schema(
  {
    dimension: { type: String, enum: WORK_STYLE_DIMENSIONS, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false },
);

const personalityResultSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    scores: { type: [dimensionScoreSchema], default: [] },
    /** Raw answers (itemId → 1–5) so a result can be re-scored if the scoring ever changes. */
    answers: { type: Map, of: Number, default: {} },
    takenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export type PersonalityResult = InferSchemaType<typeof personalityResultSchema>;
export type PersonalityResultDoc = HydratedDocument<PersonalityResult>;
export const PersonalityResultModel = model("PersonalityResult", personalityResultSchema);
