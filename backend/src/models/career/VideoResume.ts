import { Schema, Types, model, type HydratedDocument } from "mongoose";

/**
 * A recorded (or uploaded) video introduction. The video bytes live in GridFS (see
 * services/career/fileStore.service.ts); this document holds the metadata.
 *
 * Privacy: videos are private by default. visibility "link" creates an unguessable shareToken;
 * switching back to "private" clears it, so old links stop working.
 */
export const VIDEO_LIMITS = {
  maxPerUser: 3,
  maxBytes: 40 * 1024 * 1024,
  minSec: 30,
  maxSec: 120,
  title: 80,
  transcript: 10_000,
} as const;

export const VIDEO_VISIBILITIES = ["private", "link"] as const;
export type VideoVisibility = (typeof VIDEO_VISIBILITIES)[number];
export const VIDEO_MIMES = ["video/webm", "video/mp4"] as const;

export type VideoFeedback = {
  summary: string;
  hook: { score: number; comment: string };
  clarity: { score: number; comment: string };
  pace: { wordsPerMinute: number | null; verdict: "slow" | "good" | "fast" | "unknown"; comment: string };
  fillerWords: { total: number; counts: { word: string; count: number }[] };
  confidenceTips: string[];
  suggestedScript: string;
  source: "gemini" | "mock";
  generatedAt: Date;
};

const videoResumeSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, default: "My video intro", trim: true, maxlength: VIDEO_LIMITS.title },
    fileId: { type: Types.ObjectId, required: true },
    mimeType: { type: String, enum: VIDEO_MIMES, required: true },
    size: { type: Number, required: true, min: 1, max: VIDEO_LIMITS.maxBytes },
    durationSec: { type: Number, default: null, min: 0 },
    transcript: { type: String, default: "", maxlength: VIDEO_LIMITS.transcript },
    feedback: { type: Schema.Types.Mixed, default: null },
    isPrimary: { type: Boolean, default: false },
    visibility: { type: String, enum: VIDEO_VISIBILITIES, default: "private" },
    shareToken: { type: String, default: null },
  },
  { timestamps: true },
);
videoResumeSchema.index({ shareToken: 1 }, { unique: true, partialFilterExpression: { shareToken: { $type: "string" } } });

export type VideoResume = {
  userId: Types.ObjectId;
  title: string;
  fileId: Types.ObjectId;
  mimeType: (typeof VIDEO_MIMES)[number];
  size: number;
  durationSec: number | null;
  transcript: string;
  feedback: VideoFeedback | null;
  isPrimary: boolean;
  visibility: VideoVisibility;
  shareToken: string | null;
  createdAt: Date;
  updatedAt: Date;
};
export type VideoResumeDoc = HydratedDocument<VideoResume>;
export const VideoResumeModel = model<VideoResume>("VideoResume", videoResumeSchema);

/** The owner's view. The GridFS file id is never sent. */
export function toVideoResumeDTO(v: VideoResumeDoc) {
  return {
    id: v.id as string,
    title: v.title,
    mimeType: v.mimeType,
    size: v.size,
    durationSec: v.durationSec ?? null,
    transcript: v.transcript ?? "",
    feedback: v.feedback ?? null,
    isPrimary: v.isPrimary,
    visibility: v.visibility,
    streamPath: `/api/video-resumes/${v.id as string}/stream`,
    sharePath: v.visibility === "link" && v.shareToken ? `/api/public/video/${v.shareToken}/stream` : null,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}
export type VideoResumeDTO = ReturnType<typeof toVideoResumeDTO>;
