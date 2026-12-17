import { z } from "zod";
import { APPLICATION_STAGES } from "../../models/career/Application.js";

/* No .default()s here on purpose: Mongoose fills defaults on create, and PATCH must only touch
 * the fields that were actually sent. */

const emptyToNull = (v: unknown) => (v === "" ? null : v);

/** ISO date string (or anything Date understands), null to clear. "" also clears. */
const nullableDate = z.preprocess(emptyToNull, z.coerce.date({ error: "Enter a valid date." }).nullable());

const jobUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a full link starting with http:// or https://.");

const money = z.preprocess(emptyToNull, z.number().finite().min(0, "Salary can't be negative.").max(1e10).nullable());

const salarySchema = z
  .object({
    min: money.optional(),
    max: money.optional(),
    currency: z.string().trim().min(1).max(8).optional(),
  })
  .refine((s) => s.min == null || s.max == null || s.min <= s.max, { message: "Minimum salary must be below the maximum.", path: ["max"] });

const fields = {
  title: z.string().trim().min(1, "Enter the job title.").max(160),
  company: z.string().trim().min(1, "Enter the company.").max(120),
  location: z.string().trim().max(120),
  jobUrl,
  jobId: z.string().trim().min(1).max(200).nullable(),
  source: z.string().trim().min(1).max(40),
  platform: z.string().trim().max(60),
  analysisId: z.preprocess(emptyToNull, z.string().regex(/^[a-f0-9]{24}$/i, "Invalid analysis id.").nullable()),
  stage: z.enum(APPLICATION_STAGES),
  appliedAt: nullableDate,
  repliedAt: nullableDate,
  salary: salarySchema,
  notes: z.string().max(4000, "Notes are too long (max 4,000 characters)."),
  reminderAt: nullableDate,
  archived: z.boolean(),
};

export const createApplicationSchema = z.object({
  title: fields.title,
  company: fields.company,
  location: fields.location.optional(),
  jobUrl: fields.jobUrl.optional(),
  jobId: fields.jobId.optional(),
  source: fields.source.optional(),
  platform: fields.platform.optional(),
  analysisId: fields.analysisId.optional(),
  stage: fields.stage.optional(),
  appliedAt: fields.appliedAt.optional(),
  salary: fields.salary.optional(),
  notes: fields.notes.optional(),
  reminderAt: fields.reminderAt.optional(),
});

export const updateApplicationSchema = z
  .object({
    title: fields.title.optional(),
    company: fields.company.optional(),
    location: fields.location.optional(),
    jobUrl: fields.jobUrl.optional(),
    platform: fields.platform.optional(),
    analysisId: fields.analysisId.optional(),
    stage: fields.stage.optional(),
    appliedAt: fields.appliedAt.optional(),
    repliedAt: fields.repliedAt.optional(),
    salary: fields.salary.optional(),
    notes: fields.notes.optional(),
    reminderAt: fields.reminderAt.optional(),
    archived: fields.archived.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Nothing to update.");

const booleanParam = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1")
  .optional();

export const applicationQuerySchema = z.object({
  stage: z.enum(APPLICATION_STAGES).optional(),
  q: z.string().trim().max(100).optional(),
  includeArchived: booleanParam,
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type ApplicationQuery = z.infer<typeof applicationQuerySchema>;
