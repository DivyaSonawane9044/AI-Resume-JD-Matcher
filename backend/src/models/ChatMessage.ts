import { Schema, Types, model } from "mongoose";

const chatMessageSchema = new Schema(
  {
    analysisId: { type: Types.ObjectId, ref: "Analysis", required: true },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true, maxlength: 8000 },
    source: { type: String, enum: ["gemini", "mock"], default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

chatMessageSchema.index({ analysisId: 1, createdAt: 1 });

export const ChatMessageModel = model("ChatMessage", chatMessageSchema);
