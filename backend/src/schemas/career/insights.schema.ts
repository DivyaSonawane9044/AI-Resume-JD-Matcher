import { z } from "zod";
import { EXPERIENCE_BANDS } from "../jobs.schema.js";

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((s) => s || undefined);

/** GET /api/insights/salary */
export const salaryQuerySchema = z.object({
  q: optText(100),
  city: optText(60),
  country: optText(60),
  experience: z.enum(EXPERIENCE_BANDS).optional().or(z.literal("").transform(() => undefined)),
});
export type SalaryQuery = z.infer<typeof salaryQuerySchema>;

/** GET /api/insights/companies */
export const companiesQuerySchema = z.object({ q: optText(100) });
export type CompaniesQuery = z.infer<typeof companiesQuerySchema>;
