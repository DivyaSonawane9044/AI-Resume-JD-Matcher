import { Schema, Types, model, type HydratedDocument } from "mongoose";

/**
 * A user's public portfolio page (/p/:slug). It stores only the page's own settings: the
 * content itself (name, skills, experience, …) is read live from the Profile on every request,
 * so the page never shows stale data and nothing is duplicated.
 *
 * Privacy defaults: unpublished, email and phone hidden. Only sections switched on are sent.
 */

/** Accent presets. Each maps to an existing colour-token family in the frontend (no raw colours). */
export const PORTFOLIO_ACCENTS = ["violet", "emerald", "amber", "rose"] as const;
export type PortfolioAccent = (typeof PORTFOLIO_ACCENTS)[number];

export const PORTFOLIO_SECTIONS = ["photo", "location", "email", "phone", "experience", "projects", "education", "skills", "links"] as const;
export type PortfolioSection = (typeof PORTFOLIO_SECTIONS)[number];
export type PortfolioSections = Record<PortfolioSection, boolean>;

/** Contact details are opt-in; everything else is on by default. */
export const DEFAULT_SECTIONS: PortfolioSections = {
  photo: true,
  location: true,
  email: false,
  phone: false,
  experience: true,
  projects: true,
  education: true,
  skills: true,
  links: true,
};

export const PORTFOLIO_LIMITS = { slugMin: 3, slugMax: 40, headline: 160, about: 1200 } as const;
/** Lowercase letters, digits and single hyphens; starts and ends with a letter or digit. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const sectionsSchema = new Schema(
  Object.fromEntries(PORTFOLIO_SECTIONS.map((s) => [s, { type: Boolean, default: DEFAULT_SECTIONS[s] }])),
  { _id: false },
);

const portfolioSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: PORTFOLIO_LIMITS.slugMin,
      maxlength: PORTFOLIO_LIMITS.slugMax,
      match: SLUG_PATTERN,
    },
    published: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    headline: { type: String, default: "", trim: true, maxlength: PORTFOLIO_LIMITS.headline },
    about: { type: String, default: "", trim: true, maxlength: PORTFOLIO_LIMITS.about },
    accent: { type: String, enum: PORTFOLIO_ACCENTS, default: "violet" },
    sections: { type: sectionsSchema, default: () => ({ ...DEFAULT_SECTIONS }) },
  },
  { timestamps: true },
);

export type Portfolio = {
  userId: Types.ObjectId;
  slug: string;
  published: boolean;
  publishedAt: Date | null;
  headline: string;
  about: string;
  accent: PortfolioAccent;
  sections: PortfolioSections;
  createdAt: Date;
  updatedAt: Date;
};
export type PortfolioDoc = HydratedDocument<Portfolio>;
export const PortfolioModel = model<Portfolio>("Portfolio", portfolioSchema);

/** Fills any section flag missing on older documents with its default. */
export function sectionsOf(p: Pick<Portfolio, "sections">): PortfolioSections {
  const raw = (p.sections ?? {}) as Partial<PortfolioSections>;
  return Object.fromEntries(PORTFOLIO_SECTIONS.map((s) => [s, raw[s] ?? DEFAULT_SECTIONS[s]])) as PortfolioSections;
}

/** The owner's view of their portfolio settings. */
export function toPortfolioDTO(p: PortfolioDoc) {
  return {
    id: p.id as string,
    slug: p.slug,
    published: p.published,
    publishedAt: p.publishedAt ?? null,
    headline: p.headline,
    about: p.about,
    accent: p.accent,
    sections: sectionsOf(p),
    publicPath: `/p/${p.slug}`,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
export type PortfolioDTO = ReturnType<typeof toPortfolioDTO>;
