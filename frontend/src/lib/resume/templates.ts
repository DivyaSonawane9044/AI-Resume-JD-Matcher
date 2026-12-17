import type { FontFamily, ResumeDraft, SectionType } from "../../types/resume";

/** What the document renderer needs. */
export type DocumentResume = Pick<ResumeDraft, "templateId" | "theme" | "photo" | "sections">;

/** Page size in CSS pixels (96 dpi). */
export const PAGE_PX = { a4: { width: 794, height: 1123 }, letter: { width: 816, height: 1056 } } as const;

/**
 * Template config system: every template is data rendered by ONE shared renderer
 * (components/resume/ResumeDocument.tsx) plus scoped CSS variants (styles/resume-print.css).
 * Ids, photo support, ATS safety, section order and default theme mirror
 * backend/src/services/resume/templates.ts.
 */

export type TemplateCategory = "ATS" | "Corporate" | "Tech" | "Data" | "Early career" | "Senior" | "Creative" | "Academic" | "International";

export type TemplateLayout = "single" | "sidebar" | "split-header";

export type TemplateStyle = {
  /** How the name/contact block is laid out. */
  header: "left" | "center" | "split" | "band" | "rule";
  /** Section heading treatment. */
  heading: "rule" | "plain" | "accent-caps" | "bar" | "underline" | "boxed" | "mono" | "center";
  skills: "inline" | "chips" | "columns";
  /** Where dates go: right-aligned, in a left gutter (timeline), or under the title. */
  dates: "right" | "left" | "below";
  nameCase: "normal" | "upper";
  /** Sidebar layouts only. */
  sidebar?: { side: "left" | "right"; tone: "tint" | "solid"; sections: SectionType[] };
};

export type Typography = {
  /** px at 96 dpi, before the user's size scale. */
  name: number;
  headline: number;
  heading: number;
  body: number;
  small: number;
  lineHeight: number;
  nameWeight: number;
  headingTracking: number;
};

export type TemplateConfig = {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  layout: TemplateLayout;
  /** One reading order, no side-by-side columns: survives ATS text extraction. */
  atsSafe: boolean;
  supportsPhoto: boolean;
  sectionOrder: SectionType[];
  theme: { accent: string; font: FontFamily };
  typography: Typography;
  style: TemplateStyle;
};

const PRO: SectionType[] = ["header", "headline", "summary", "experience", "internships", "projects", "skills", "education", "certifications", "achievements", "awards", "languages", "publications", "volunteer", "custom"];
const TECH: SectionType[] = ["header", "headline", "summary", "skills", "experience", "projects", "internships", "education", "certifications", "achievements", "awards", "languages", "publications", "volunteer", "custom"];
const GRAD: SectionType[] = ["header", "headline", "summary", "education", "skills", "projects", "internships", "experience", "certifications", "achievements", "awards", "volunteer", "languages", "publications", "custom"];
const ACADEMIC: SectionType[] = ["header", "headline", "summary", "education", "publications", "experience", "awards", "achievements", "projects", "skills", "certifications", "languages", "internships", "volunteer", "custom"];
const INTL: SectionType[] = ["header", "headline", "summary", "experience", "education", "languages", "skills", "projects", "certifications", "internships", "achievements", "awards", "volunteer", "publications", "custom"];

const type = (over: Partial<Typography> = {}): Typography => ({
  name: 30,
  headline: 15,
  heading: 12.5,
  body: 13,
  small: 11.5,
  lineHeight: 1.45,
  nameWeight: 700,
  headingTracking: 0.08,
  ...over,
});

export const TEMPLATES: TemplateConfig[] = [
  {
    id: "ats-professional",
    name: "ATS Professional",
    category: "ATS",
    description: "Plain, centred and single-column. Reads perfectly in every applicant tracking system.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: PRO,
    theme: { accent: "#1f2937", font: "helvetica" },
    typography: type({ name: 26, headingTracking: 0.12 }),
    style: { header: "center", heading: "rule", skills: "inline", dates: "right", nameCase: "upper" },
  },
  {
    id: "modern-corporate",
    name: "Modern Corporate",
    category: "Corporate",
    description: "Confident split header with a photo option and crisp blue accents.",
    layout: "split-header",
    atsSafe: true,
    supportsPhoto: true,
    sectionOrder: PRO,
    theme: { accent: "#1d4ed8", font: "inter" },
    typography: type({ name: 32, nameWeight: 750 }),
    style: { header: "split", heading: "underline", skills: "inline", dates: "right", nameCase: "normal" },
  },
  {
    id: "minimalist",
    name: "Minimalist",
    category: "ATS",
    description: "Lots of white space, light type and quiet headings. Nothing competes with your content.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: PRO,
    theme: { accent: "#374151", font: "inter" },
    typography: type({ name: 34, nameWeight: 300, heading: 11, headingTracking: 0.22, lineHeight: 1.55 }),
    style: { header: "left", heading: "plain", skills: "inline", dates: "right", nameCase: "normal" },
  },
  {
    id: "software-developer",
    name: "Software Developer",
    category: "Tech",
    description: "Tinted sidebar for contact, skills and languages; experience gets the wide column.",
    layout: "sidebar",
    atsSafe: false,
    supportsPhoto: true,
    sectionOrder: TECH,
    theme: { accent: "#0f766e", font: "inter" },
    typography: type({ name: 30 }),
    style: {
      header: "left",
      heading: "accent-caps",
      skills: "chips",
      dates: "right",
      nameCase: "normal",
      sidebar: { side: "left", tone: "tint", sections: ["skills", "languages", "certifications", "awards"] },
    },
  },
  {
    id: "java-developer",
    name: "Java Developer",
    category: "Tech",
    description: "Single column with a bold accent rule and bar headings. Built for enterprise backend roles.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: TECH,
    theme: { accent: "#b45309", font: "helvetica" },
    typography: type({ name: 30, headingTracking: 0.06 }),
    style: { header: "rule", heading: "bar", skills: "inline", dates: "right", nameCase: "normal" },
  },
  {
    id: "fullstack-developer",
    name: "Full-stack Developer",
    category: "Tech",
    description: "Colour band header with photo, skill chips and clean underlined headings.",
    layout: "split-header",
    atsSafe: true,
    supportsPhoto: true,
    sectionOrder: TECH,
    theme: { accent: "#6d28d9", font: "inter" },
    typography: type({ name: 30 }),
    style: { header: "band", heading: "underline", skills: "chips", dates: "right", nameCase: "normal" },
  },
  {
    id: "frontend-developer",
    name: "Frontend Developer",
    category: "Tech",
    description: "Playful right sidebar with chips and boxed headings, for product-minded engineers.",
    layout: "sidebar",
    atsSafe: false,
    supportsPhoto: true,
    sectionOrder: TECH,
    theme: { accent: "#db2777", font: "inter" },
    typography: type({ name: 32, nameWeight: 800 }),
    style: {
      header: "left",
      heading: "boxed",
      skills: "chips",
      dates: "below",
      nameCase: "normal",
      sidebar: { side: "right", tone: "tint", sections: ["skills", "languages", "certifications", "awards", "achievements"] },
    },
  },
  {
    id: "backend-developer",
    name: "Backend Developer",
    category: "Tech",
    description: "Monospace headings and a terminal-calm palette. Dense, readable, ATS-safe.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: TECH,
    theme: { accent: "#15803d", font: "helvetica" },
    typography: type({ name: 28, heading: 12.5, headingTracking: 0.02 }),
    style: { header: "left", heading: "mono", skills: "inline", dates: "right", nameCase: "normal" },
  },
  {
    id: "data-analyst",
    name: "Data Analyst",
    category: "Data",
    description: "Split header and tinted heading strips; skills laid out in a tidy grid.",
    layout: "split-header",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: TECH,
    theme: { accent: "#0369a1", font: "calibri" },
    typography: type({ name: 30, body: 13.5 }),
    style: { header: "split", heading: "boxed", skills: "columns", dates: "right", nameCase: "normal" },
  },
  {
    id: "fresher-graduate",
    name: "Fresher / Graduate",
    category: "Early career",
    description: "Education and projects first, friendly centred header with an optional photo.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: true,
    sectionOrder: GRAD,
    theme: { accent: "#4f46e5", font: "inter" },
    typography: type({ name: 30 }),
    style: { header: "center", heading: "accent-caps", skills: "chips", dates: "right", nameCase: "normal" },
  },
  {
    id: "experienced-professional",
    name: "Experienced Professional",
    category: "Senior",
    description: "Classic serif, generous spacing and ruled headings for long, strong careers.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: PRO,
    theme: { accent: "#1e3a5f", font: "georgia" },
    typography: type({ name: 30, nameWeight: 700, body: 13, headingTracking: 0.1 }),
    style: { header: "rule", heading: "rule", skills: "inline", dates: "right", nameCase: "normal" },
  },
  {
    id: "creative-professional",
    name: "Creative Professional",
    category: "Creative",
    description: "Bold colour sidebar with your photo. Best when a human reads it first.",
    layout: "sidebar",
    atsSafe: false,
    supportsPhoto: true,
    sectionOrder: PRO,
    theme: { accent: "#c2410c", font: "trebuchet" },
    typography: type({ name: 34, nameWeight: 800 }),
    style: {
      header: "left",
      heading: "bar",
      skills: "chips",
      dates: "below",
      nameCase: "normal",
      sidebar: { side: "left", tone: "solid", sections: ["skills", "languages", "certifications", "achievements", "awards"] },
    },
  },
  {
    id: "executive",
    name: "Executive",
    category: "Senior",
    description: "Garamond, centred headings between fine rules. Understated and authoritative.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: PRO,
    theme: { accent: "#7f1d1d", font: "garamond" },
    typography: type({ name: 34, nameWeight: 600, headline: 16, heading: 13, body: 13.5, headingTracking: 0.18 }),
    style: { header: "center", heading: "center", skills: "inline", dates: "right", nameCase: "upper" },
  },
  {
    id: "academic",
    name: "Academic CV",
    category: "Academic",
    description: "Times, education and publications first, sober ruled headings. A proper CV.",
    layout: "single",
    atsSafe: true,
    supportsPhoto: false,
    sectionOrder: ACADEMIC,
    theme: { accent: "#1e293b", font: "times" },
    typography: type({ name: 26, nameWeight: 700, heading: 13, body: 13.5, headingTracking: 0.04 }),
    style: { header: "center", heading: "rule", skills: "inline", dates: "left", nameCase: "normal" },
  },
  {
    id: "international",
    name: "International",
    category: "International",
    description: "Europass-style timeline with dates in a left column, photo and languages up front.",
    layout: "split-header",
    atsSafe: true,
    supportsPhoto: true,
    sectionOrder: INTL,
    theme: { accent: "#0e7490", font: "verdana" },
    typography: type({ name: 26, body: 12.5, heading: 12, small: 11 }),
    style: { header: "split", heading: "bar", skills: "inline", dates: "left", nameCase: "normal" },
  },
];

export const TEMPLATE_BY_ID: Record<string, TemplateConfig> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
export const DEFAULT_TEMPLATE_ID = "ats-professional";

export function getTemplate(id: string | undefined): TemplateConfig {
  return TEMPLATE_BY_ID[id ?? ""] ?? TEMPLATE_BY_ID[DEFAULT_TEMPLATE_ID]!;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [...new Set(TEMPLATES.map((t) => t.category))];

export const LAYOUT_LABELS: Record<TemplateLayout, string> = {
  single: "Single column",
  sidebar: "Sidebar",
  "split-header": "Two-column header",
};

export const FONT_OPTIONS: { value: FontFamily; label: string; stack: string }[] = [
  { value: "inter", label: "Inter", stack: '"Inter Variable", Inter, ui-sans-serif, system-ui, sans-serif' },
  { value: "helvetica", label: "Helvetica / Arial", stack: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  { value: "calibri", label: "Calibri", stack: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' },
  { value: "georgia", label: "Georgia", stack: 'Georgia, "Times New Roman", serif' },
  { value: "garamond", label: "Garamond", stack: '"EB Garamond", Garamond, "Garamond Premier Pro", "Times New Roman", serif' },
  { value: "times", label: "Times New Roman", stack: '"Times New Roman", Times, serif' },
  { value: "verdana", label: "Verdana", stack: "Verdana, Geneva, sans-serif" },
  { value: "trebuchet", label: "Trebuchet", stack: '"Trebuchet MS", "Lucida Grande", sans-serif' },
];
export const fontStack = (f: FontFamily) => FONT_OPTIONS.find((o) => o.value === f)?.stack ?? FONT_OPTIONS[0]!.stack;

/** A few accessible accent colours (all ≥ 4.5:1 on white). The picker also accepts any colour. */
export const ACCENT_SWATCHES = ["#1f2937", "#1e3a5f", "#1d4ed8", "#0369a1", "#0e7490", "#0f766e", "#15803d", "#b45309", "#c2410c", "#7f1d1d", "#db2777", "#6d28d9", "#4f46e5"];
