import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * One job the user is tracking: from "saved" on the Jobs page through to an offer or rejection.
 * Shared with the jobs/recruiter features (they set jobId/source/jobUrl and link outreach via applicationId).
 */
export const APPLICATION_STAGES = ["saved", "applied", "test", "interview", "offer", "rejected"] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

const applicationSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, default: "", trim: true, maxlength: 120 },
    jobUrl: { type: String, default: "", trim: true, maxlength: 2000 },
    /** Id of a JobListing from the jobs feature, when the job came from search. */
    jobId: { type: String, default: null },
    /** Where the listing came from: "jsearch", "serpapi", "adzuna", "manual", … */
    source: { type: String, default: "manual", maxlength: 40 },
    /** Where the user applied ("LinkedIn", "Naukri", "Cutshort", "Referral", …). Drives reply-rate stats. */
    platform: { type: String, default: "", trim: true, maxlength: 60 },
    /** Resume version (analysis) used for this application. */
    analysisId: { type: Types.ObjectId, ref: "Analysis", default: null },
    stage: { type: String, enum: APPLICATION_STAGES, default: "saved", index: true },
    stageChangedAt: { type: Date, default: Date.now },
    appliedAt: { type: Date, default: null },
    /** First response of any kind from the company (test invite, interview call, rejection). */
    repliedAt: { type: Date, default: null },
    salary: {
      min: { type: Number, default: null },
      max: { type: Number, default: null },
      currency: { type: String, default: "INR", maxlength: 8 },
    },
    notes: { type: String, default: "", maxlength: 4000 },
    reminderAt: { type: Date, default: null },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

applicationSchema.index({ userId: 1, updatedAt: -1 });
// "Save job" is idempotent for search results.
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true, partialFilterExpression: { jobId: { $type: "string" } } });

export type Application = InferSchemaType<typeof applicationSchema>;
export type ApplicationDoc = HydratedDocument<Application>;
export const ApplicationModel = model("Application", applicationSchema);

export function toApplicationDTO(a: ApplicationDoc) {
  return {
    id: a.id as string,
    title: a.title,
    company: a.company,
    location: a.location,
    jobUrl: a.jobUrl,
    jobId: a.jobId ?? null,
    source: a.source,
    platform: a.platform,
    analysisId: a.analysisId ? String(a.analysisId) : null,
    stage: a.stage as ApplicationStage,
    stageChangedAt: a.stageChangedAt,
    appliedAt: a.appliedAt ?? null,
    repliedAt: a.repliedAt ?? null,
    salary: { min: a.salary?.min ?? null, max: a.salary?.max ?? null, currency: a.salary?.currency ?? "INR" },
    notes: a.notes,
    reminderAt: a.reminderAt ?? null,
    archived: a.archived,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}
export type ApplicationDTO = ReturnType<typeof toApplicationDTO>;
