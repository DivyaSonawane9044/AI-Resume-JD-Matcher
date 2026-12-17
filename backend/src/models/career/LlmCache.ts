import { Schema, model } from "mongoose";

/**
 * Results of services/llm/generate.ts keyed by sha256(task + system prompt + prompt),
 * so identical requests never use free-tier quota twice. Entries expire after 30 days.
 */
const llmCacheSchema = new Schema(
  {
    hash: { type: String, required: true, unique: true },
    task: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    model: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  },
  { versionKey: false },
);

export const LlmCacheModel = model("LlmCache", llmCacheSchema);
