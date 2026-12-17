import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_STATUSES, SALARY_PERIODS, SOURCE_IDS, WORK_MODES } from "../services/jobs/types.js";

/**
 * One real job listing from a public source. Unique per (source, sourceJobId).
 * Copies of the same opening (same company + title + location, see `dedupeKey`) keep one
 * visible record, the most complete one; the others point to it with `duplicateOf` and are hidden.
 */
const riskFlagSchema = new Schema(
  {
    code: { type: String, required: true },
    severity: { type: String, enum: ["info", "low", "medium", "high"], required: true },
    evidence: { type: String, default: "" },
  },
  { _id: false },
);

const jobListingSchema = new Schema(
  {
    source: { type: String, enum: SOURCE_IDS, required: true },
    /** The feed that last returned it (e.g. "greenhouse:stripe"); expiry is scoped to it. */
    feed: { type: String, required: true },
    sourceJobId: { type: String, required: true },
    originalUrl: { type: String, required: true },
    applyUrl: { type: String, required: true },
    attribution: { name: { type: String, required: true }, url: { type: String, required: true } },
    company: {
      name: { type: String, required: true },
      domain: { type: String, default: null },
      logoUrl: { type: String, default: null },
    },
    title: { type: String, required: true },
    location: { type: String, default: "" },
    country: { type: String, default: null },
    city: { type: String, default: null },
    workMode: { type: String, enum: WORK_MODES, default: "unknown" },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: "unknown" },
    experienceMin: { type: Number, default: null },
    experienceMax: { type: Number, default: null },
    salary: {
      min: { type: Number, default: null },
      max: { type: Number, default: null },
      currency: { type: String, default: null },
      period: { type: String, enum: [...SALARY_PERIODS, null], default: null },
      disclosed: { type: Boolean, default: false },
      /** Annual equivalents in the listing's own currency, for filtering and sorting. */
      annualMin: { type: Number, default: null },
      annualMax: { type: Number, default: null },
    },
    skills: { type: [String], default: [] },
    description: { type: String, default: "" },
    category: { type: String, enum: JOB_CATEGORIES, default: "Other" },
    postedAt: { type: Date, default: null },
    deadline: { type: Date, default: null },
    firstSeenAt: { type: Date, required: true },
    fetchedAt: { type: Date, required: true },
    lastVerifiedAt: { type: Date, required: true },
    expiredAt: { type: Date, default: null },
    status: { type: String, enum: JOB_STATUSES, default: "active" },
    dedupeKey: { type: String, required: true },
    duplicateOf: { type: Types.ObjectId, ref: "JobListing", default: null },
    completeness: { type: Number, default: 0 },
    /** Content-based warnings computed at ingest (time-based ones are added when read). */
    riskFlags: { type: [riskFlagSchema], default: [] },
  },
  { timestamps: true },
);

jobListingSchema.index({ source: 1, sourceJobId: 1 }, { unique: true });
jobListingSchema.index({ title: "text", "company.name": "text", skills: "text", description: "text" }, {
  weights: { title: 10, "company.name": 6, skills: 4, description: 1 },
  name: "job_text",
  default_language: "english",
});
// Visible listings are { status: active|stale, duplicateOf: null }: every list query starts there.
jobListingSchema.index({ status: 1, duplicateOf: 1, postedAt: -1 });
jobListingSchema.index({ status: 1, duplicateOf: 1, "salary.annualMax": -1 });
jobListingSchema.index({ country: 1, city: 1 });
jobListingSchema.index({ category: 1 });
jobListingSchema.index({ workMode: 1 });
jobListingSchema.index({ employmentType: 1 });
jobListingSchema.index({ skills: 1 });
jobListingSchema.index({ dedupeKey: 1 });
jobListingSchema.index({ feed: 1, status: 1 });
jobListingSchema.index({ "company.name": 1 });

export type JobListing = InferSchemaType<typeof jobListingSchema>;
export type JobListingDoc = HydratedDocument<JobListing>;
export const JobListingModel = model("JobListing", jobListingSchema);
