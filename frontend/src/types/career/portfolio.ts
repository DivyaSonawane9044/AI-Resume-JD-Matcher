/** Mirrors backend models/career/Portfolio.ts and services/career/portfolio.service.ts. */
export const PORTFOLIO_ACCENTS = ["violet", "emerald", "amber", "rose"] as const;
export type PortfolioAccent = (typeof PORTFOLIO_ACCENTS)[number];

export const PORTFOLIO_SECTIONS = ["photo", "location", "email", "phone", "experience", "projects", "education", "skills", "links"] as const;
export type PortfolioSection = (typeof PORTFOLIO_SECTIONS)[number];
export type PortfolioSections = Record<PortfolioSection, boolean>;

export const PORTFOLIO_LIMITS = { slugMin: 3, slugMax: 40, headline: 160, about: 1200 } as const;

export type PortfolioSettings = {
  id: string;
  slug: string;
  published: boolean;
  publishedAt: string | null;
  headline: string;
  about: string;
  accent: PortfolioAccent;
  sections: PortfolioSections;
  publicPath: string;
  createdAt: string;
  updatedAt: string;
};

export type PortfolioExperienceItem = {
  kind: "job" | "internship";
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  bullets: string[];
};

/** What a visitor sees. Optional keys are absent when the owner hid that section. */
export type PortfolioView = {
  slug: string;
  accent: PortfolioAccent;
  name: string;
  headline: string;
  about: string;
  photo?: string | null;
  location?: string;
  email?: string;
  phone?: string;
  skills?: { name: string; level: string | null }[];
  experience?: PortfolioExperienceItem[];
  projects?: { name: string; description: string; tech: string[]; url: string }[];
  education?: { qualification: string; institution: string; graduationYear: number | null; grade: string }[];
  certifications?: { name: string; issuer: string; year: number | null; url: string }[];
  links?: { label: "LinkedIn" | "GitHub" | "Website"; url: string }[];
};

/** GET/PATCH /api/portfolio and the publish routes. `source` is the profile with every section on. */
export type PortfolioResponse = { portfolio: PortfolioSettings; source: PortfolioView };

export type PortfolioPatch = Partial<Pick<PortfolioSettings, "slug" | "headline" | "about" | "accent">> & {
  sections?: Partial<PortfolioSections>;
};
