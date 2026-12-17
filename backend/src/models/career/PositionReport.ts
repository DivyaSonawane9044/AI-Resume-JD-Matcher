import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * A saved Position AI run: per-role fit estimates against common requirements, the best-fit roles,
 * and Divya's summary. `roles`/`bestFit` are built by services/career/position.ts (typed there).
 */
const positionReportSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    targetRoles: { type: [String], default: [] },
    roles: { type: Schema.Types.Mixed, required: true },
    bestFit: { type: Schema.Types.Mixed, required: true },
    summary: {
      text: { type: String, default: "", maxlength: 1200 },
      strengths: { type: [String], default: [] },
      nextSteps: { type: [String], default: [] },
    },
    source: { type: String, enum: ["gemini", "mock"], required: true },
    mockReason: { type: String, enum: ["no_key", "rate_limited", "ai_error", null], default: null },
  },
  { timestamps: true },
);

positionReportSchema.index({ userId: 1, createdAt: -1 });

export type PositionReport = InferSchemaType<typeof positionReportSchema>;
export type PositionReportDoc = HydratedDocument<PositionReport>;
export const PositionReportModel = model("PositionReport", positionReportSchema);
