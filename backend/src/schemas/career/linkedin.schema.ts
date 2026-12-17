import { z } from "zod";

/** LinkedIn's own limits (headline 220, About 2,600 characters). */
export const LINKEDIN_LIMITS = { headline: 220, about: 2600, skill: 80, skills: 50 } as const;

export const linkedinRequestSchema = z.object({
  headline: z.string().trim().max(LINKEDIN_LIMITS.headline, `Headline is too long (max ${LINKEDIN_LIMITS.headline} characters).`).default(""),
  about: z
    .string()
    .trim()
    .min(50, "Paste your current About section (at least 50 characters).")
    .max(LINKEDIN_LIMITS.about, `About is too long (max ${LINKEDIN_LIMITS.about.toLocaleString("en-US")} characters).`),
  targetRole: z.string().trim().min(2, "Enter the role you're targeting.").max(120),
  skills: z
    .array(z.string().trim().min(1).max(LINKEDIN_LIMITS.skill))
    .max(LINKEDIN_LIMITS.skills, `List at most ${LINKEDIN_LIMITS.skills} skills.`)
    .optional()
    .default([]),
});

export type LinkedinRequest = z.infer<typeof linkedinRequestSchema>;

export const linkedinAiSchema = z.object({
  headlines: z.array(z.string().trim().min(1).max(LINKEDIN_LIMITS.headline)).length(3),
  about: z.string().trim().min(1).max(LINKEDIN_LIMITS.about),
  suggestedSkills: z
    .array(z.string().trim())
    .default([])
    .transform((l) => l.filter(Boolean).slice(0, 15)),
  tips: z
    .array(z.string().trim())
    .default([])
    .transform((l) => l.filter(Boolean).slice(0, 8)),
});

export type LinkedinAi = z.infer<typeof linkedinAiSchema>;

export const linkedinJsonSchema = {
  type: "object",
  properties: {
    headlines: { type: "array", items: { type: "string", maxLength: LINKEDIN_LIMITS.headline }, minItems: 3, maxItems: 3 },
    about: { type: "string", maxLength: LINKEDIN_LIMITS.about },
    suggestedSkills: { type: "array", items: { type: "string" }, maxItems: 15 },
    tips: { type: "array", items: { type: "string" }, maxItems: 8 },
  },
  required: ["headlines", "about", "suggestedSkills", "tips"],
};
