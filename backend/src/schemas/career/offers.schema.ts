import { z } from "zod";

export const WORK_MODES = ["onsite", "hybrid", "remote"] as const;

const rupees = (label: string) =>
  z.coerce.number({ error: `${label} must be a number.` }).finite().min(0, `${label} can't be negative.`).max(100_000_000, `${label} looks too large.`);

const shortText = (max: number) => z.string().trim().max(max);

export const offerInputSchema = z
  .object({
    company: z.string().trim().min(1, "Company is required.").max(120),
    role: z.string().trim().min(1, "Role is required.").max(120),
    /** All money is annual, in rupees. */
    ctcAnnual: rupees("CTC").refine((n) => n > 0, "CTC must be more than 0."),
    fixed: rupees("Fixed pay").refine((n) => n > 0, "Fixed pay must be more than 0."),
    variable: rupees("Variable pay").optional().default(0),
    joiningBonus: rupees("Joining bonus").optional().default(0),
    location: z.string().trim().min(1, "Location is required.").max(120),
    workMode: z.enum(WORK_MODES),
    noticeOrStart: shortText(200).optional().default(""),
    growthNotes: shortText(1000).optional().default(""),
    benefits: shortText(1000).optional().default(""),
  })
  .refine((o) => o.fixed <= o.ctcAnnual, { message: "Fixed pay can't be more than the CTC.", path: ["fixed"] })
  .refine((o) => o.fixed + o.variable <= o.ctcAnnual * 1.0001 + o.joiningBonus, {
    message: "Fixed + variable is more than the CTC.",
    path: ["variable"],
  });

export type OfferInput = z.infer<typeof offerInputSchema>;

export const compareOffersRequestSchema = z.object({
  offers: z.array(offerInputSchema).min(2, "Add at least 2 offers.").max(3, "Compare at most 3 offers."),
});

export const offerSummaryAiSchema = z.object({
  verdict: z.string().trim().min(1).max(1200),
  prosCons: z
    .array(
      z.object({
        company: z.string().trim().min(1).max(120),
        pros: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
        cons: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
      }),
    )
    .min(2)
    .max(3),
  questionsToAskHR: z
    .array(z.string().trim())
    .default([])
    .transform((l) => l.filter(Boolean).slice(0, 10)),
});

export type OfferSummaryAi = z.infer<typeof offerSummaryAiSchema>;

export const offerSummaryJsonSchema = {
  type: "object",
  properties: {
    verdict: { type: "string" },
    prosCons: {
      type: "array",
      minItems: 2,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          company: { type: "string" },
          pros: { type: "array", items: { type: "string" }, maxItems: 6 },
          cons: { type: "array", items: { type: "string" }, maxItems: 6 },
        },
        required: ["company", "pros", "cons"],
      },
    },
    questionsToAskHR: { type: "array", items: { type: "string" }, maxItems: 10 },
  },
  required: ["verdict", "prosCons", "questionsToAskHR"],
};
