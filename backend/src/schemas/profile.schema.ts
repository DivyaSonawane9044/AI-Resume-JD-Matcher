import { z } from "zod";
import { AiResponseError } from "./analysis.schema.js";

/* ─────────────────────────────────────────────────────────────────────────────
 * Profile validation. Every string is trimmed and length-capped, every array is
 * capped, URLs must be https (LinkedIn/GitHub must point at their real hosts).
 * The PATCH body is a partial of the whole profile; each onboarding step sends
 * only its own slice (see `stepSchemas`).
 * ──────────────────────────────────────────────────────────────────────────── */

export const STEP_IDS = ["personal", "professional", "preferences", "education", "skills", "experience"] as const;
export type StepId = (typeof STEP_IDS)[number];

export const EMPLOYMENT_STATUSES = ["employed", "unemployed", "student", "freelancing", "career_break"] as const;
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const JOB_TYPES = ["full_time", "part_time", "internship", "contract", "freelance"] as const;
export const SKILL_LEVELS = ["beginner", "intermediate", "advanced", "expert"] as const;
export const SALARY_PERIODS = ["annual", "monthly"] as const;
export const JOB_SEARCH_STATUSES = ["actively_looking", "open_to_offers", "not_looking"] as const;
export const LANGUAGE_PROFICIENCIES = ["basic", "conversational", "fluent", "native"] as const;

export const LIMITS = {
  shortText: 120,
  longText: 2000,
  url: 300,
  tags: 20,
  skills: 60,
  entries: 20,
  bullets: 12,
  achievements: 20,
} as const;

const text = (max: number = LIMITS.shortText) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const tagList = (max: number = LIMITS.tags) =>
  z
    .array(text())
    .max(max, `Add at most ${max} items.`)
    .transform((l) => dedupe(l.filter(Boolean)));

function dedupe(list: string[]): string[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    const k = s.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Adds https:// when the user typed a bare domain ("github.com/me"), so the https check is about intent, not typing. */
const withScheme = (v: unknown) => (typeof v === "string" && v.trim() && !/^[a-z][a-z0-9+.-]*:/i.test(v.trim()) ? `https://${v.trim()}` : v);

function hostMatches(host: string, domain: string) {
  return host === domain || host.endsWith(`.${domain}`);
}

/** "" clears the field. Otherwise an https URL, optionally on a given domain. */
const httpsUrl = (domain?: string, label = "a link") =>
  z.preprocess(
    withScheme,
    z
      .string()
      .trim()
      .max(LIMITS.url)
      .refine((v) => {
        if (!v) return true;
        try {
          const u = new URL(v);
          return u.protocol === "https:" && (!domain || hostMatches(u.hostname.toLowerCase(), domain));
        } catch {
          return false;
        }
      }, domain ? `Enter ${label} on ${domain} (https).` : "Enter a valid https:// link."),
  );

/** "YYYY" or "YYYY-MM" (month precision is all a resume needs), or "" when unknown. */
const monthDate = z
  .string()
  .trim()
  .refine((v) => !v || /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(v), "Use YYYY-MM.");

const year = z.coerce
  .number()
  .int()
  .min(1950, "Enter a year after 1950.")
  .max(new Date().getFullYear() + 8, "That year is too far ahead.")
  .nullable();

const money = z.coerce.number().min(0, "Must be 0 or more.").max(1e10).nullable();

/* ─── Sections ──────────────────────────────────────────────────────────────── */

export const personalSchema = z.object({
  fullName: text(80),
  email: z.union([z.literal(""), z.string().trim().max(160).email("Enter a valid email.")]),
  phone: z
    .string()
    .trim()
    .max(25)
    .refine((v) => !v || /^\+?[\d\s().-]{7,25}$/.test(v), "Enter a valid phone number."),
  city: text(),
  preferredLocations: tagList(),
  linkedinUrl: httpsUrl("linkedin.com", "your LinkedIn profile"),
  githubUrl: httpsUrl("github.com", "your GitHub profile"),
  portfolioUrl: httpsUrl(),
  dribbbleUrl: httpsUrl("dribbble.com", "your Dribbble profile"),
  behanceUrl: httpsUrl("behance.net", "your Behance profile"),
  otherUrl: httpsUrl(),
});

export const professionalSchema = z.object({
  currentTitle: text(),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).nullable(),
  industry: text(),
  jobCategory: text(),
  totalExperienceYears: z.coerce.number().min(0).max(60, "Enter 60 years or less.").nullable(),
  currentCompany: text(),
  currentSalary: money,
  expectedSalary: money,
  noticePeriod: text(60),
  employmentTypes: z.array(z.enum(JOB_TYPES)).max(JOB_TYPES.length).transform(dedupe),
});

const salaryRangeOk = (p: { salaryMin?: number | null; salaryMax?: number | null }) =>
  p.salaryMin == null || p.salaryMax == null || p.salaryMin <= p.salaryMax;
export const SALARY_RANGE_MESSAGE = "Minimum salary must not be more than the maximum.";

const preferencesShape = z.object({
  targetRoles: tagList(),
  preferredIndustries: tagList(),
  preferredCompanies: tagList(),
  workModes: z.array(z.enum(WORK_MODES)).max(WORK_MODES.length).transform(dedupe),
  jobTypes: z.array(z.enum(JOB_TYPES)).max(JOB_TYPES.length).transform(dedupe),
  salaryMin: money,
  salaryMax: money,
  salaryCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => !v || /^[A-Z]{3}$/.test(v), "Use a 3-letter currency code like INR or USD."),
  salaryPeriod: z.enum(SALARY_PERIODS),
  willingToRelocate: z.boolean(),
  jobSearchStatus: z.enum(JOB_SEARCH_STATUSES).nullable(),
});
export const preferencesSchema = preferencesShape.refine(salaryRangeOk, { message: SALARY_RANGE_MESSAGE, path: ["salaryMin"] });

export const educationItemSchema = z.object({
  qualification: text(),
  institution: text(160),
  graduationYear: year,
  grade: text(40),
});

export const certificationItemSchema = z.object({
  name: text(160),
  issuer: text(),
  year,
  url: httpsUrl(),
});

export const skillItemSchema = z.object({
  name: text(60).min(1, "Skill name is required."),
  level: z.enum(SKILL_LEVELS).nullable().optional().transform((v) => v ?? null),
});

export const experienceItemSchema = z
  .object({
    title: text(),
    company: text(),
    location: text(),
    startDate: monthDate,
    endDate: monthDate.nullable(),
    current: z.boolean(),
    bullets: z
      .array(text(400))
      .max(LIMITS.bullets, `Add at most ${LIMITS.bullets} bullet points.`)
      .transform((l) => l.filter(Boolean)),
  })
  .transform((e) => ({ ...e, endDate: e.current ? null : e.endDate || null }))
  .refine((e) => !e.startDate || !e.endDate || e.startDate <= e.endDate, {
    message: "End date must be after the start date.",
    path: ["endDate"],
  });

export const positionItemSchema = z
  .object({
    title: text(),
    organisation: text(160),
    startDate: monthDate,
    endDate: monthDate.nullable().transform((v) => v || null),
    description: text(LIMITS.longText),
  })
  .refine((e) => !e.startDate || !e.endDate || e.startDate <= e.endDate, {
    message: "End date must be after the start date.",
    path: ["endDate"],
  });

export const awardItemSchema = z.object({
  title: text(160),
  issuer: text(),
  year,
  description: text(LIMITS.longText),
});

export const languageItemSchema = z.object({
  name: text(60).min(1, "Language name is required."),
  proficiency: z.enum(LANGUAGE_PROFICIENCIES).nullable().optional().transform((v) => v ?? null),
});

export const projectItemSchema = z.object({
  name: text(),
  description: text(LIMITS.longText),
  tech: tagList(),
  url: httpsUrl(),
});

const entries = <T extends z.ZodType>(item: T, max: number = LIMITS.entries) => z.array(item).max(max, `Add at most ${max} entries.`);

const skillList = entries(skillItemSchema, LIMITS.skills).transform((list) => {
  const seen = new Set<string>();
  return list.filter((s) => !seen.has(s.name.toLowerCase()) && !!seen.add(s.name.toLowerCase()));
});

const onboardingPatchSchema = z.object({
  currentStep: z.enum(STEP_IDS).optional(),
  completedStep: z.enum(STEP_IDS).optional(),
  completed: z.boolean().optional(),
});

/** Body of PATCH /api/profile: any subset of sections. Sub-objects are merged; arrays replace. */
export const profileUpdateSchema = z
  .object({
    personal: personalSchema.partial().strict(),
    professional: professionalSchema.partial().strict(),
    preferences: preferencesShape.partial().strict().refine(salaryRangeOk, { message: SALARY_RANGE_MESSAGE, path: ["salaryMin"] }),
    education: entries(educationItemSchema),
    certifications: entries(certificationItemSchema),
    skills: skillList,
    experience: entries(experienceItemSchema),
    internships: entries(experienceItemSchema),
    projects: entries(projectItemSchema),
    positions: entries(positionItemSchema),
    awards: entries(awardItemSchema),
    languages: entries(languageItemSchema).transform((list) => {
      const seen = new Set<string>();
      return list.filter((l) => !seen.has(l.name.toLowerCase()) && !!seen.add(l.name.toLowerCase()));
    }),
    achievements: z
      .array(text(300))
      .max(LIMITS.achievements, `Add at most ${LIMITS.achievements} achievements.`)
      .transform((l) => l.filter(Boolean)),
    onboarding: onboardingPatchSchema.strict(),
  })
  .partial()
  .strict();
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/** Which part of the profile each onboarding step owns (also used to validate a single step's save). */
export const stepSchemas = {
  personal: profileUpdateSchema.pick({ personal: true, onboarding: true }),
  professional: profileUpdateSchema.pick({ professional: true, onboarding: true }),
  preferences: profileUpdateSchema.pick({ preferences: true, onboarding: true }),
  education: profileUpdateSchema.pick({ education: true, certifications: true, onboarding: true }),
  skills: profileUpdateSchema.pick({ skills: true, languages: true, onboarding: true }),
  experience: profileUpdateSchema.pick({
    experience: true,
    internships: true,
    projects: true,
    positions: true,
    awards: true,
    achievements: true,
    onboarding: true,
  }),
} satisfies Record<StepId, z.ZodType>;

export const skillSuggestionQuerySchema = z.object({ q: z.string().trim().max(60).optional().default("") });

/* ─── AI import (resume → profile suggestions) ──────────────────────────────── */

/** Lenient on purpose: a bad URL or date from the model becomes "" rather than failing the whole import. */
const lenientText = (max: number = LIMITS.shortText) =>
  z.preprocess((v) => (v == null ? "" : typeof v === "number" ? String(v) : v), z.string().transform((s) => s.trim().slice(0, max)));
const lenientList = (max: number, itemMax: number = LIMITS.shortText) =>
  z
    .array(z.unknown())
    .catch([])
    .default([])
    .transform((l) => dedupe(l.filter((s): s is string => typeof s === "string").map((s) => s.trim().slice(0, itemMax)).filter(Boolean)).slice(0, max));
const lenient = <T extends z.ZodType>(schema: T, fallback: z.infer<T>) => schema.catch(fallback as never);
const lenientUrl = (domain?: string) => lenient(httpsUrl(domain), "");
const lenientDate = lenient(monthDate, "");
const lenientYear = z.preprocess((v) => {
  const m = String(v ?? "").match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
}, z.number().nullable());

const aiEntry = z.object({
  title: lenientText(),
  company: lenientText(),
  location: lenientText(),
  startDate: lenientDate,
  endDate: lenientDate,
  current: lenient(z.boolean(), false),
  bullets: lenientList(LIMITS.bullets, 400),
});

export const aiProfileSchema = z.object({
  personal: z
    .object({
      fullName: lenientText(80),
      email: lenient(z.union([z.literal(""), z.string().trim().email()]), ""),
      phone: lenientText(25),
      city: lenientText(),
      linkedinUrl: lenientUrl("linkedin.com"),
      githubUrl: lenientUrl("github.com"),
      portfolioUrl: lenientUrl(),
      dribbbleUrl: lenientUrl("dribbble.com"),
      behanceUrl: lenientUrl("behance.net"),
    })
    .default({ fullName: "", email: "", phone: "", city: "", linkedinUrl: "", githubUrl: "", portfolioUrl: "", dribbbleUrl: "", behanceUrl: "" }),
  professional: z
    .object({
      currentTitle: lenientText(),
      currentCompany: lenientText(),
      totalExperienceYears: lenient(z.coerce.number().min(0).max(60).nullable(), null),
    })
    .default({ currentTitle: "", currentCompany: "", totalExperienceYears: null }),
  skills: lenientList(LIMITS.skills, 60),
  experience: z.array(aiEntry).catch([]).default([]).transform((l) => l.slice(0, LIMITS.entries)),
  internships: z.array(aiEntry).catch([]).default([]).transform((l) => l.slice(0, LIMITS.entries)),
  education: z
    .array(z.object({ qualification: lenientText(), institution: lenientText(160), graduationYear: lenientYear, grade: lenientText(40) }))
    .catch([])
    .default([])
    .transform((l) => l.slice(0, LIMITS.entries)),
  projects: z
    .array(z.object({ name: lenientText(), description: lenientText(LIMITS.longText), tech: lenientList(LIMITS.tags), url: lenientUrl() }))
    .catch([])
    .default([])
    .transform((l) => l.slice(0, LIMITS.entries)),
  certifications: z
    .array(z.object({ name: lenientText(160), issuer: lenientText(), year: lenientYear, url: lenientUrl() }))
    .catch([])
    .default([])
    .transform((l) => l.slice(0, LIMITS.entries)),
  positions: z
    .array(
      z.object({
        title: lenientText(),
        organisation: lenientText(160),
        startDate: lenientDate,
        endDate: lenientDate,
        description: lenientText(LIMITS.longText),
      }),
    )
    .catch([])
    .default([])
    .transform((l) => l.slice(0, LIMITS.entries)),
  awards: z
    .array(z.object({ title: lenientText(160), issuer: lenientText(), year: lenientYear, description: lenientText(LIMITS.longText) }))
    .catch([])
    .default([])
    .transform((l) => l.slice(0, LIMITS.entries)),
  languages: z
    .array(
      z.object({
        name: lenientText(60),
        proficiency: z.preprocess((v) => (typeof v === "string" ? v.toLowerCase().trim() : v), z.enum(LANGUAGE_PROFICIENCIES).nullable()).catch(null),
      }),
    )
    .catch([])
    .default([])
    .transform((l) => l.filter((x) => x.name).slice(0, LIMITS.entries)),
  achievements: lenientList(LIMITS.achievements, 300),
});
export type AiProfile = z.infer<typeof aiProfileSchema>;

/** JSON Schema sent to Gemini as `responseJsonSchema` (a hint; we still validate with Zod). */
export const aiProfileJsonSchema = (() => {
  const str = { type: "string" };
  const strList = { type: "array", items: str };
  const entry = {
    type: "object",
    properties: {
      title: str,
      company: str,
      location: str,
      startDate: { type: "string", description: "YYYY-MM or YYYY, empty if not stated" },
      endDate: { type: "string", description: "YYYY-MM or YYYY, empty if current or not stated" },
      current: { type: "boolean" },
      bullets: strList,
    },
    required: ["title", "company", "location", "startDate", "endDate", "current", "bullets"],
  };
  return {
    type: "object",
    properties: {
      personal: {
        type: "object",
        properties: { fullName: str, email: str, phone: str, city: str, linkedinUrl: str, githubUrl: str, portfolioUrl: str, dribbbleUrl: str, behanceUrl: str },
        required: ["fullName", "email", "phone", "city", "linkedinUrl", "githubUrl", "portfolioUrl", "dribbbleUrl", "behanceUrl"],
      },
      professional: {
        type: "object",
        properties: { currentTitle: str, currentCompany: str, totalExperienceYears: { type: ["number", "null"] } },
        required: ["currentTitle", "currentCompany", "totalExperienceYears"],
      },
      skills: { ...strList, maxItems: LIMITS.skills },
      experience: { type: "array", items: entry, maxItems: LIMITS.entries },
      internships: { type: "array", items: entry, maxItems: LIMITS.entries },
      education: {
        type: "array",
        items: {
          type: "object",
          properties: { qualification: str, institution: str, graduationYear: { type: ["integer", "null"] }, grade: str },
          required: ["qualification", "institution", "graduationYear", "grade"],
        },
      },
      projects: {
        type: "array",
        items: { type: "object", properties: { name: str, description: str, tech: strList, url: str }, required: ["name", "description", "tech", "url"] },
      },
      certifications: {
        type: "array",
        items: {
          type: "object",
          properties: { name: str, issuer: str, year: { type: ["integer", "null"] }, url: str },
          required: ["name", "issuer", "year", "url"],
        },
      },
      positions: {
        type: "array",
        description: "Positions of responsibility (clubs, societies, volunteering, student leadership), not jobs",
        items: {
          type: "object",
          properties: { title: str, organisation: str, startDate: str, endDate: str, description: str },
          required: ["title", "organisation", "startDate", "endDate", "description"],
        },
      },
      awards: {
        type: "array",
        items: {
          type: "object",
          properties: { title: str, issuer: str, year: { type: ["integer", "null"] }, description: str },
          required: ["title", "issuer", "year", "description"],
        },
      },
      languages: {
        type: "array",
        description: "Spoken languages (not programming languages)",
        items: {
          type: "object",
          properties: { name: str, proficiency: { type: ["string", "null"], enum: [...LANGUAGE_PROFICIENCIES, null] } },
          required: ["name", "proficiency"],
        },
      },
      achievements: strList,
    },
    required: [
      "personal",
      "professional",
      "skills",
      "experience",
      "internships",
      "education",
      "projects",
      "certifications",
      "positions",
      "awards",
      "languages",
      "achievements",
    ],
  };
})();

/** Raw model text → validated AiProfile. Throws AiResponseError so the caller can retry once. */
export function parseAiProfile(raw: string): AiProfile {
  const unfenced = raw.replace(/```(?:json)?/gi, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AiResponseError("No JSON object found in model output", raw);
  const json = unfenced.slice(start, end + 1);
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    try {
      data = JSON.parse(json.replace(/,\s*([}\]])/g, "$1"));
    } catch {
      throw new AiResponseError("Model did not return valid JSON", raw);
    }
  }
  const parsed = aiProfileSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AiResponseError(`Model JSON failed validation at "${issue?.path.join(".")}": ${issue?.message}`, raw);
  }
  return parsed.data;
}
