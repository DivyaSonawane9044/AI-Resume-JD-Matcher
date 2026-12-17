import { z } from "zod";
import { TEMPLATE_IDS } from "../services/resume/templates.js";

/* ─────────────────────────────────────────────────────────────────────────────
 * Resume builder validation. Every string is trimmed, length-capped and must be
 * plain text (anything that looks like an HTML tag is rejected, so markup is never
 * stored). Every array is capped. Links must be https.
 * ──────────────────────────────────────────────────────────────────────────── */

export const SECTION_TYPES = [
  "header",
  "headline",
  "summary",
  "experience",
  "internships",
  "skills",
  "education",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "publications",
  "volunteer",
  "awards",
  "custom",
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

/** Sections whose items are dated entries (role, degree, project, certificate, …). */
export const ENTRY_TYPES = [
  "experience",
  "internships",
  "education",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "publications",
  "volunteer",
  "awards",
  "custom",
] as const satisfies readonly SectionType[];
export type EntryType = (typeof ENTRY_TYPES)[number];

export const FONT_FAMILIES = ["inter", "helvetica", "calibri", "georgia", "garamond", "times", "verdana", "trebuchet"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];
export const SPACINGS = ["compact", "normal", "relaxed"] as const;
export const PAGE_MODES = ["one", "multi"] as const;
export const PAPER_SIZES = ["a4", "letter"] as const;
export const PHOTO_SHAPES = ["circle", "square"] as const;
export const CREATED_FROM = ["blank", "profile", "upload", "ai", "copy", "tailored"] as const;

export const RESUME_LIMITS = {
  title: 120,
  short: 120,
  sectionTitle: 60,
  text: 1500,
  bullet: 400,
  bullets: 12,
  items: 30,
  sections: 25,
  skillGroups: 10,
  skillsPerGroup: 40,
  tags: 20,
  url: 300,
} as const;

const HTML_RE = /<\s*\/?\s*[a-z!?][^>]*>/i;
const PLAIN_MESSAGE = "Use plain text only (no HTML).";

/** Trimmed, capped, plain-text string. */
export const plain = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .refine((v) => !HTML_RE.test(v), PLAIN_MESSAGE);

const withScheme = (v: unknown) => (typeof v === "string" && v.trim() && !/^[a-z][a-z0-9+.-]*:/i.test(v.trim()) ? `https://${v.trim()}` : v);

/** "" or an https:// URL. A bare "github.com/me" gets https:// added. */
export const httpsUrl = z.preprocess(
  withScheme,
  z
    .string()
    .trim()
    .max(RESUME_LIMITS.url)
    .refine((v) => {
      if (!v) return true;
      try {
        return new URL(v).protocol === "https:";
      } catch {
        return false;
      }
    }, "Enter a valid https:// link."),
);

/** "YYYY" or "YYYY-MM", or "" when unknown. */
const monthDate = z
  .string()
  .trim()
  .refine((v) => !v || /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(v), "Use YYYY-MM or YYYY.");

const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "Invalid id.");

/* ─── Items ─────────────────────────────────────────────────────────────────── */

export const headerItemSchema = z.object({
  id,
  fullName: plain(80).default(""),
  email: z.union([z.literal(""), z.string().trim().max(160).email("Enter a valid email.")]).default(""),
  phone: plain(30).default(""),
  location: plain(RESUME_LIMITS.short).default(""),
  linkedinUrl: httpsUrl.default(""),
  githubUrl: httpsUrl.default(""),
  websiteUrl: httpsUrl.default(""),
});

export const textItemSchema = z.object({ id, text: plain(RESUME_LIMITS.text).default("") });

export const skillGroupSchema = z.object({
  id,
  label: plain(40).default(""),
  skills: z
    .array(plain(60))
    .max(RESUME_LIMITS.skillsPerGroup, `Add at most ${RESUME_LIMITS.skillsPerGroup} skills per group.`)
    .default([])
    .transform((l) => l.filter(Boolean)),
});

export const entryItemSchema = z.object({
  id,
  title: plain(RESUME_LIMITS.short).default(""),
  subtitle: plain(RESUME_LIMITS.short).default(""),
  location: plain(RESUME_LIMITS.short).default(""),
  startDate: monthDate.default(""),
  endDate: monthDate.default(""),
  current: z.boolean().default(false),
  url: httpsUrl.default(""),
  description: plain(RESUME_LIMITS.text).default(""),
  bullets: z
    .array(plain(RESUME_LIMITS.bullet))
    .max(RESUME_LIMITS.bullets, `Add at most ${RESUME_LIMITS.bullets} bullet points.`)
    .default([])
    // Empty lines are allowed while typing; they are never stored.
    .transform((l) => l.filter(Boolean)),
  tags: z
    .array(plain(60))
    .max(RESUME_LIMITS.tags)
    .default([])
    .transform((l) => l.filter(Boolean)),
});

export type HeaderItem = z.infer<typeof headerItemSchema>;
export type TextItem = z.infer<typeof textItemSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
export type EntryItem = z.infer<typeof entryItemSchema>;

/* ─── Sections ──────────────────────────────────────────────────────────────── */

const sectionBase = {
  id,
  title: plain(RESUME_LIMITS.sectionTitle).default(""),
  visible: z.boolean().default(true),
};
const items = <T extends z.ZodType>(schema: T, max: number) => z.array(schema).max(max, `Add at most ${max} items.`).default([]);

export const sectionSchema = z.discriminatedUnion("type", [
  z.object({ ...sectionBase, type: z.literal("header"), items: items(headerItemSchema, 1) }),
  z.object({ ...sectionBase, type: z.enum(["headline", "summary"]), items: items(textItemSchema, 3) }),
  z.object({ ...sectionBase, type: z.literal("skills"), items: items(skillGroupSchema, RESUME_LIMITS.skillGroups) }),
  z.object({ ...sectionBase, type: z.enum(ENTRY_TYPES), items: items(entryItemSchema, RESUME_LIMITS.items) }),
]);
export type ResumeSection = z.infer<typeof sectionSchema>;

export const sectionsSchema = z
  .array(sectionSchema)
  .max(RESUME_LIMITS.sections, `A resume can have at most ${RESUME_LIMITS.sections} sections.`)
  .superRefine((sections, ctx) => {
    const seen = new Set<string>();
    sections.forEach((s, i) => {
      if (seen.has(s.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: "Section ids must be unique." });
      seen.add(s.id);
      const itemIds = new Set<string>();
      s.items.forEach((it, j) => {
        if (itemIds.has(it.id)) ctx.addIssue({ code: "custom", path: [i, "items", j, "id"], message: "Item ids must be unique." });
        itemIds.add(it.id);
      });
    });
    if (sections.filter((s) => s.type === "header").length > 1) ctx.addIssue({ code: "custom", path: [], message: "Only one header section is allowed." });
  });

/* ─── Theme, photo, resume ──────────────────────────────────────────────────── */

export const themeSchema = z.object({
  accent: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #1d4ed8."),
  font: z.enum(FONT_FAMILIES),
  fontScale: z.number().min(0.85).max(1.15),
  spacing: z.enum(SPACINGS),
  pageMode: z.enum(PAGE_MODES),
  paperSize: z.enum(PAPER_SIZES),
});
export type ResumeTheme = z.infer<typeof themeSchema>;

export const photoSchema = z.object({ show: z.boolean(), shape: z.enum(PHOTO_SHAPES) });
export type ResumePhoto = z.infer<typeof photoSchema>;

export const templateIdSchema = z.enum(TEMPLATE_IDS, { message: "Unknown template." });

/** PATCH /api/resumes/:id: any subset. theme/photo merge field by field; sections replace wholesale. */
export const resumeUpdateSchema = z.object({
  title: plain(RESUME_LIMITS.title).min(1, "Give your resume a name.").optional(),
  targetRole: plain(RESUME_LIMITS.short).optional(),
  versionLabel: plain(80).optional(),
  templateId: templateIdSchema.optional(),
  theme: themeSchema.partial().optional(),
  photo: photoSchema.partial().optional(),
  sections: sectionsSchema.optional(),
});
export type ResumeUpdate = z.infer<typeof resumeUpdateSchema>;

/** POST /api/resumes. Multipart uploads send the same fields as strings. */
export const resumeCreateSchema = z.object({
  mode: z.enum(["blank", "profile", "upload"]).default("blank"),
  title: plain(RESUME_LIMITS.title).optional(),
  targetRole: plain(RESUME_LIMITS.short).optional(),
  templateId: templateIdSchema.optional(),
});

export const analyzeResumeSchema = z.object({
  jobDescription: z
    .string()
    .trim()
    .min(80, "Paste the full job description (at least 80 characters).")
    .max(12_000, "Job description is too long (max 12,000 characters)."),
  jobTitle: plain(RESUME_LIMITS.short).optional().default(""),
});

export const SUGGEST_TARGETS = ["summary", "experience", "project", "achievement", "skills"] as const;
export type SuggestTarget = (typeof SUGGEST_TARGETS)[number];

export const suggestSchema = z.object({
  section: z.enum(SUGGEST_TARGETS),
  /** Which section (when the resume has more than one of that type). Defaults to the first. */
  sectionId: id.optional(),
  itemIndex: z.number().int().min(0).max(RESUME_LIMITS.items).optional(),
});

/** What the model returns for a suggestion request (validated by generateJson). */
export const aiSuggestionsSchema = z.object({
  suggestions: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(RESUME_LIMITS.text),
        original: z.string().trim().max(RESUME_LIMITS.text).optional().default(""),
        group: z.enum(["technical", "soft"]).optional(),
      }),
    )
    .min(1)
    .max(8),
});
export type AiSuggestions = z.infer<typeof aiSuggestionsSchema>;

export const aiSuggestionsJsonSchema = {
  type: "object",
  properties: {
    suggestions: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          original: { type: "string" },
          group: { type: "string", enum: ["technical", "soft"] },
        },
        required: ["text"],
      },
    },
  },
  required: ["suggestions"],
} as const;

/* ─── Tailor to a job ─────────────────────────────────────────────────────── */

const tailorBase = z.object({
  jobId: z.string().trim().min(1).max(80).optional(),
  jobDescription: z.string().trim().max(12_000, "Job description is too long (max 12,000 characters).").optional(),
  jobTitle: plain(RESUME_LIMITS.short).optional().default(""),
  company: plain(RESUME_LIMITS.short).optional().default(""),
});
const needsJob = (v: { jobId?: string; jobDescription?: string }) => Boolean(v.jobId) || (v.jobDescription ?? "").length >= 80;
const needsJobMsg = { message: "Choose a job, or paste the full job description (at least 80 characters).", path: ["jobDescription"] };

/** POST /api/resumes/:id/tailor: a saved job (jobId) or a pasted description. */
export const tailorSchema = tailorBase.refine(needsJob, needsJobMsg);

/** POST /api/resumes/:id/tailor/apply: the same job, the accepted change ids and (optionally) their edited text. */
export const tailorApplySchema = tailorBase
  .extend({
    acceptedChangeIds: z.array(z.string().max(120)).max(60).default([]),
    edits: z.record(z.string().max(120), plain(1500)).optional().default({}),
  })
  .refine(needsJob, needsJobMsg);
