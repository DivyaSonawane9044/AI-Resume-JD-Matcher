import { z } from "zod";
import { VIDEO_LIMITS, VIDEO_VISIBILITIES } from "../../models/career/VideoResume.js";

/** Text fields that come with the multipart upload (all strings on the wire). */
export const videoUploadFieldsSchema = z.object({
  title: z.string().trim().max(VIDEO_LIMITS.title, `Keep the title under ${VIDEO_LIMITS.title} characters.`).optional(),
  transcript: z.string().trim().max(VIDEO_LIMITS.transcript, "That transcript is too long.").optional(),
  durationSec: z
    .union([z.literal(""), z.coerce.number().min(1, "That video is too short.").max(VIDEO_LIMITS.maxSec + 5, `Keep the video under ${VIDEO_LIMITS.maxSec} seconds.`)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : Math.round(v * 10) / 10)),
});
export type VideoUploadFields = z.infer<typeof videoUploadFieldsSchema>;

/** PATCH /api/video-resumes/:id. Transcript is editable so browsers without speech recognition can paste one. */
export const updateVideoResumeSchema = z
  .object({
    title: z.string().trim().min(1, "Give the video a title.").max(VIDEO_LIMITS.title).optional(),
    isPrimary: z.boolean().optional(),
    visibility: z.enum(VIDEO_VISIBILITIES).optional(),
    transcript: z.string().trim().max(VIDEO_LIMITS.transcript).optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Nothing to update." });
export type UpdateVideoResumeInput = z.infer<typeof updateVideoResumeSchema>;

/** The qualitative part of the feedback the model writes. Numbers (pace, fillers) are computed, not asked for. */
export const videoFeedbackAiSchema = z.object({
  summary: z.string().trim().min(1).max(400),
  hook: z.object({ score: z.number().int().min(1).max(10), comment: z.string().trim().min(1).max(400) }),
  clarity: z.object({ score: z.number().int().min(1).max(10), comment: z.string().trim().min(1).max(400) }),
  confidenceTips: z.array(z.string().trim().min(1).max(240)).min(1).max(5),
  suggestedScript: z.string().trim().min(1).max(1200),
});
export type VideoFeedbackAi = z.infer<typeof videoFeedbackAiSchema>;

const scored = {
  type: "object",
  properties: { score: { type: "integer", minimum: 1, maximum: 10 }, comment: { type: "string" } },
  required: ["score", "comment"],
};
export const videoFeedbackJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    hook: scored,
    clarity: scored,
    confidenceTips: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 },
    suggestedScript: { type: "string" },
  },
  required: ["summary", "hook", "clarity", "confidenceTips", "suggestedScript"],
};
