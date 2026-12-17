/**
 * Server-side template metadata: only what the API needs (validation, default section order and
 * theme, whether the template may show a photo). The visual config (layout variants, typography)
 * lives in the frontend at src/lib/resume/templates.ts and uses the same ids.
 */
import type { FontFamily, SectionType } from "../../schemas/resume.schema.js";

export const TEMPLATE_IDS = [
  "ats-professional",
  "modern-corporate",
  "minimalist",
  "software-developer",
  "java-developer",
  "fullstack-developer",
  "frontend-developer",
  "backend-developer",
  "data-analyst",
  "fresher-graduate",
  "experienced-professional",
  "creative-professional",
  "executive",
  "academic",
  "international",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type TemplateMeta = {
  id: TemplateId;
  supportsPhoto: boolean;
  /** Single reading order (no side-by-side columns), so text extraction keeps the right order. */
  atsSafe: boolean;
  sectionOrder: SectionType[];
  theme: { accent: string; font: FontFamily };
};

const PRO: SectionType[] = ["header", "headline", "summary", "experience", "internships", "projects", "skills", "education", "certifications", "achievements", "awards", "languages", "publications", "volunteer", "custom"];
const TECH: SectionType[] = ["header", "headline", "summary", "skills", "experience", "projects", "internships", "education", "certifications", "achievements", "awards", "languages", "publications", "volunteer", "custom"];
const GRAD: SectionType[] = ["header", "headline", "summary", "education", "skills", "projects", "internships", "experience", "certifications", "achievements", "awards", "volunteer", "languages", "publications", "custom"];
const ACADEMIC: SectionType[] = ["header", "headline", "summary", "education", "publications", "experience", "awards", "achievements", "projects", "skills", "certifications", "languages", "internships", "volunteer", "custom"];
const INTL: SectionType[] = ["header", "headline", "summary", "experience", "education", "languages", "skills", "projects", "certifications", "internships", "achievements", "awards", "volunteer", "publications", "custom"];

const t = (id: TemplateId, supportsPhoto: boolean, atsSafe: boolean, sectionOrder: SectionType[], accent: string, font: FontFamily): TemplateMeta => ({
  id,
  supportsPhoto,
  atsSafe,
  sectionOrder,
  theme: { accent, font },
});

export const TEMPLATES: Record<TemplateId, TemplateMeta> = {
  "ats-professional": t("ats-professional", false, true, PRO, "#1f2937", "helvetica"),
  "modern-corporate": t("modern-corporate", true, true, PRO, "#1d4ed8", "inter"),
  minimalist: t("minimalist", false, true, PRO, "#374151", "inter"),
  "software-developer": t("software-developer", true, false, TECH, "#0f766e", "inter"),
  "java-developer": t("java-developer", false, true, TECH, "#b45309", "helvetica"),
  "fullstack-developer": t("fullstack-developer", true, true, TECH, "#6d28d9", "inter"),
  "frontend-developer": t("frontend-developer", true, false, TECH, "#db2777", "inter"),
  "backend-developer": t("backend-developer", false, true, TECH, "#15803d", "helvetica"),
  "data-analyst": t("data-analyst", false, true, TECH, "#0369a1", "calibri"),
  "fresher-graduate": t("fresher-graduate", true, true, GRAD, "#4f46e5", "inter"),
  "experienced-professional": t("experienced-professional", false, true, PRO, "#1e3a5f", "georgia"),
  "creative-professional": t("creative-professional", true, false, PRO, "#c2410c", "trebuchet"),
  executive: t("executive", false, true, PRO, "#7f1d1d", "garamond"),
  academic: t("academic", false, true, ACADEMIC, "#1e293b", "times"),
  international: t("international", true, true, INTL, "#0e7490", "verdana"),
};

export const DEFAULT_TEMPLATE: TemplateId = "ats-professional";

export function templateMeta(id: string): TemplateMeta {
  return TEMPLATES[id as TemplateId] ?? TEMPLATES[DEFAULT_TEMPLATE];
}
