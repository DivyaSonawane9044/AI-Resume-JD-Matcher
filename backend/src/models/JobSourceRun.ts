import { Schema, model, type InferSchemaType } from "mongoose";

/** One fetch of one feed: the source-health record. */
const jobSourceRunSchema = new Schema({
  feed: { type: String, required: true },
  source: { type: String, required: true },
  startedAt: { type: Date, required: true },
  finishedAt: { type: Date, default: null },
  ok: { type: Boolean, default: false },
  fetched: { type: Number, default: 0 },
  inserted: { type: Number, default: 0 },
  updated: { type: Number, default: 0 },
  expired: { type: Number, default: 0 },
  error: { type: String, default: null },
});

jobSourceRunSchema.index({ feed: 1, startedAt: -1 });
jobSourceRunSchema.index({ feed: 1, ok: 1, startedAt: -1 });
// Health history doesn't need to live forever.
jobSourceRunSchema.index({ startedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export type JobSourceRun = InferSchemaType<typeof jobSourceRunSchema>;
export const JobSourceRunModel = model("JobSourceRun", jobSourceRunSchema);
