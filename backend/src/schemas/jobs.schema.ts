import { z } from "zod";
import { EMPLOYMENT_TYPES, JOB_CATEGORIES, SOURCE_IDS, WORK_MODES } from "../services/jobs/types.js";

/** Accepts `?a=x&a=y`, `?a=x,y` or a JSON array (saved searches). Empty values are dropped. */
const list = <T extends z.ZodType>(item: T, max = 20) =>
  z.preprocess((v) => {
    if (v === undefined || v === null || v === "") return undefined;
    const arr = Array.isArray(v) ? v : [v];
    const out = arr.flatMap((x) => String(x).split(",")).map((s) => s.trim()).filter(Boolean);
    return out.length ? [...new Set(out)] : undefined;
  }, z.array(item).max(max).optional());

const bool = z.preprocess((v) => (v === "true" || v === "1" || v === true ? true : v === "false" || v === "0" || v === false ? false : v), z.boolean().optional());
const optNumber = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().finite().min(0).max(1e9).optional());

export const EXPERIENCE_BANDS = ["fresher", "0-1", "1-2", "2-3", "3-5", "5+"] as const;
export type ExperienceBand = (typeof EXPERIENCE_BANDS)[number];
export const POSTED_WITHIN = ["1", "3", "7", "30"] as const;
export const JOB_SORTS = ["best_match", "latest", "salary"] as const;

/** Everything a search can filter on (shared by GET /api/jobs and saved searches). */
export const jobFiltersSchema = z.object({
  q: z.string().trim().max(120).optional().transform((s) => s || undefined),
  country: z.string().trim().max(60).optional().transform((s) => s || undefined),
  city: z.string().trim().max(60).optional().transform((s) => s || undefined),
  workMode: list(z.enum(WORK_MODES)),
  employmentType: list(z.enum(EMPLOYMENT_TYPES)),
  category: list(z.enum(JOB_CATEGORIES)),
  experience: z.enum(EXPERIENCE_BANDS).optional().or(z.literal("").transform(() => undefined)),
  salaryMin: optNumber,
  salaryMax: optNumber,
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/)
    .transform((s) => s.toUpperCase())
    .optional()
    .or(z.literal("").transform(() => undefined)),
  disclosedOnly: bool,
  postedWithin: z.enum(POSTED_WITHIN).optional().or(z.literal("").transform(() => undefined)),
  source: list(z.enum(SOURCE_IDS)),
  skills: list(z.string().trim().min(1).max(40)),
  sort: z.enum(JOB_SORTS).default("best_match"),
});

export const jobListQuerySchema = jobFiltersSchema.extend({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type JobListQuery = z.infer<typeof jobListQuerySchema>;
export type JobFilters = z.infer<typeof jobFiltersSchema>;

export const createSavedSearchSchema = z.object({
  name: z.string().trim().min(1, "Give the search a name.").max(60),
  filters: z.record(z.string(), z.unknown()).default({}),
});

export const refreshBodySchema = z.object({ feeds: z.array(z.string().max(80)).max(100).optional() }).default({});
