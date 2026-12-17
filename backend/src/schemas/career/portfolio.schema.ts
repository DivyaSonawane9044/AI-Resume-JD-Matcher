import { z } from "zod";
import { PORTFOLIO_ACCENTS, PORTFOLIO_LIMITS, PORTFOLIO_SECTIONS, SLUG_PATTERN, type PortfolioSection } from "../../models/career/Portfolio.js";

const { slugMin, slugMax, headline, about } = PORTFOLIO_LIMITS;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(slugMin, `Use at least ${slugMin} characters.`)
  .max(slugMax, `Use at most ${slugMax} characters.`)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens (no hyphen at the start or end).");

const sectionsPatch = z
  .object(Object.fromEntries(PORTFOLIO_SECTIONS.map((s) => [s, z.boolean().optional()])) as Record<PortfolioSection, z.ZodOptional<z.ZodBoolean>>)
  .strict();

/** PATCH /api/portfolio. Publishing has its own routes, so `published` is not accepted here. */
export const updatePortfolioSchema = z
  .object({
    slug: slugSchema.optional(),
    headline: z.string().trim().max(headline, `Keep the headline under ${headline} characters.`).optional(),
    about: z.string().trim().max(about, `Keep this under ${about.toLocaleString("en-US")} characters.`).optional(),
    accent: z.enum(PORTFOLIO_ACCENTS).optional(),
    sections: sectionsPatch.optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Nothing to update." });

export type UpdatePortfolioInput = z.infer<typeof updatePortfolioSchema>;

/** What the AI returns for POST /generate-about. */
export const portfolioAboutAiSchema = z.object({
  headline: z.string().trim().min(1).max(headline),
  about: z.string().trim().min(1).max(about),
});
export type PortfolioAboutAi = z.infer<typeof portfolioAboutAiSchema>;

export const portfolioAboutJsonSchema = {
  type: "object",
  properties: {
    headline: { type: "string", maxLength: headline },
    about: { type: "string", maxLength: about },
  },
  required: ["headline", "about"],
};
