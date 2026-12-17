import type {
  EmploymentStatus,
  Entry,
  JobSearchStatus,
  JobType,
  LanguageProficiency,
  Position,
  Profile,
  ProfileDraft,
  ProfileSuggestions,
  ProfileUpdate,
  SkillLevel,
  StepId,
  WorkMode,
} from "../types/profile";
import { STEP_IDS } from "../types/profile";

/* ─── Steps & options ──────────────────────────────────────────────────────── */

export const STEPS: { id: StepId; label: string; title: string; description: string }[] = [
  { id: "personal", label: "Personal", title: "About you", description: "How recruiters see and reach you." },
  { id: "professional", label: "Professional", title: "Where you are now", description: "Your current situation helps us ask only what matters." },
  { id: "preferences", label: "Preferences", title: "What you're looking for", description: "We use this to find jobs that fit." },
  { id: "education", label: "Education", title: "Education & certifications", description: "Degrees, diplomas and courses." },
  { id: "skills", label: "Skills", title: "Your skills", description: "Add the skills you'd want an employer to know about." },
  { id: "experience", label: "Resume & experience", title: "Resume & experience", description: "Import from your resume, or add roles and projects yourself." },
];

export const stepIndex = (id: StepId) => STEP_IDS.indexOf(id);
export const isStepId = (v: unknown): v is StepId => typeof v === "string" && (STEP_IDS as readonly string[]).includes(v);

export const EMPLOYMENT_STATUS_OPTIONS: { value: EmploymentStatus; label: string }[] = [
  { value: "employed", label: "Employed" },
  { value: "unemployed", label: "Looking for work" },
  { value: "student", label: "Student" },
  { value: "freelancing", label: "Freelancing" },
  { value: "career_break", label: "On a career break" },
];
export const WORK_MODE_OPTIONS: { value: WorkMode; label: string }[] = [
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];
export const JOB_TYPE_OPTIONS: { value: JobType; label: string }[] = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "internship", label: "Internship" },
  { value: "contract", label: "Contract" },
  { value: "freelance", label: "Freelance" },
];
export const SKILL_LEVEL_OPTIONS: { value: SkillLevel; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "expert", label: "Expert" },
];
export const JOB_SEARCH_STATUS_OPTIONS: { value: JobSearchStatus; label: string; description: string }[] = [
  { value: "actively_looking", label: "Actively looking", description: "Applying now and open to calls." },
  { value: "open_to_offers", label: "Open to offers", description: "Not searching, but happy to hear about good roles." },
  { value: "not_looking", label: "Not looking", description: "Happy where you are for now." },
];
export const LANGUAGE_PROFICIENCY_OPTIONS: { value: LanguageProficiency; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "conversational", label: "Conversational" },
  { value: "fluent", label: "Fluent" },
  { value: "native", label: "Native" },
];
export const labelOf = <T extends string>(options: { value: T; label: string }[], v: T | null | undefined) =>
  options.find((o) => o.value === v)?.label ?? "";

export const NOTICE_PERIOD_OPTIONS = ["Immediately", "15 days", "30 days", "60 days", "90 days"];
export const INDUSTRY_OPTIONS = [
  "Information Technology", "Software / SaaS", "E-commerce", "Fintech", "Banking & Finance", "Healthcare", "Education / EdTech",
  "Consulting", "Manufacturing", "Telecom", "Media & Entertainment", "Retail", "Logistics", "Government", "Non-profit",
];
export const CURRENCY_OPTIONS = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"];

/* ─── Relevance: ask only what applies ─────────────────────────────────────── */

/** Students and people on a break have no current salary, notice period or employer to ask about. */
export const hidesCurrentJobFields = (status: EmploymentStatus | null) => status === "student" || status === "career_break";

/** Students and people with under a year of experience see internships before experience. */
export const isEarlyCareer = (p: { employmentStatus: EmploymentStatus | null; totalExperienceYears: number | null }) =>
  p.employmentStatus === "student" || (p.totalExperienceYears != null && p.totalExperienceYears < 1);

/* ─── Empty values ─────────────────────────────────────────────────────────── */

export const emptyEntry = (): Entry => ({ title: "", company: "", location: "", startDate: "", endDate: null, current: false, bullets: [] });
export const emptyEducation = () => ({ qualification: "", institution: "", graduationYear: null, grade: "" });
export const emptyCertification = () => ({ name: "", issuer: "", year: null, url: "" });
export const emptyProject = () => ({ name: "", description: "", tech: [] as string[], url: "" });
export const emptyPosition = (): Position => ({ title: "", organisation: "", startDate: "", endDate: null, description: "" });
export const emptyAward = () => ({ title: "", issuer: "", year: null, description: "" });
export const emptyLanguage = () => ({ name: "", proficiency: null });

export function draftFromProfile(p: Profile): ProfileDraft {
  return structuredClone({
    // Defaults keep older cached responses (before these fields existed) working.
    personal: {
      ...p.personal,
      dribbbleUrl: p.personal.dribbbleUrl ?? "",
      behanceUrl: p.personal.behanceUrl ?? "",
      otherUrl: p.personal.otherUrl ?? "",
    },
    professional: p.professional,
    preferences: { ...p.preferences, jobSearchStatus: p.preferences.jobSearchStatus ?? null },
    education: p.education,
    certifications: p.certifications,
    skills: p.skills,
    experience: p.experience,
    internships: p.internships,
    projects: p.projects,
    positions: p.positions ?? [],
    awards: p.awards ?? [],
    languages: p.languages ?? [],
    achievements: p.achievements,
  });
}

/* ─── Validation (mirrors backend/src/schemas/profile.schema.ts) ───────────── */

export type FieldErrors = Record<string, string>;

const withScheme = (v: string) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v);

/** "" is fine. Otherwise must be https, and on `domain` when given. */
export function urlError(raw: string, domain?: string): string | undefined {
  const v = raw.trim();
  if (!v) return undefined;
  try {
    const u = new URL(withScheme(v));
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:") return "Use an https:// link.";
    if (domain && host !== domain && !host.endsWith(`.${domain}`)) return `Enter a link on ${domain}.`;
    return undefined;
  } catch {
    return "Enter a valid link.";
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[\d\s().-]{7,25}$/;
const DATE_RE = /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/;
const thisYear = new Date().getFullYear();

function entryErrors(prefix: string, list: Entry[], errors: FieldErrors) {
  list.forEach((e, i) => {
    const p = `${prefix}.${i}`;
    if (!e.title.trim()) errors[`${p}.title`] = "Add a title.";
    if (!e.company.trim()) errors[`${p}.company`] = "Add the organisation.";
    if (e.startDate && !DATE_RE.test(e.startDate)) errors[`${p}.startDate`] = "Use YYYY-MM.";
    if (!e.current && e.endDate && !DATE_RE.test(e.endDate)) errors[`${p}.endDate`] = "Use YYYY-MM.";
    else if (!e.current && e.startDate && e.endDate && e.endDate < e.startDate) errors[`${p}.endDate`] = "End date must be after the start date.";
  });
}

/** Client-side checks for one step. Keys are the same paths the API uses ("personal.phone", "education.0.institution"). */
export function validateStep(step: StepId, d: ProfileDraft): FieldErrors {
  const errors: FieldErrors = {};
  switch (step) {
    case "personal": {
      const p = d.personal;
      if (!p.fullName.trim()) errors["personal.fullName"] = "Please enter your name.";
      if (p.email.trim() && !EMAIL_RE.test(p.email.trim())) errors["personal.email"] = "Enter a valid email.";
      if (p.phone.trim() && !PHONE_RE.test(p.phone.trim())) errors["personal.phone"] = "Enter a valid phone number.";
      const li = urlError(p.linkedinUrl, "linkedin.com");
      const gh = urlError(p.githubUrl, "github.com");
      const pf = urlError(p.portfolioUrl);
      if (li) errors["personal.linkedinUrl"] = li;
      if (gh) errors["personal.githubUrl"] = gh;
      if (pf) errors["personal.portfolioUrl"] = pf;
      const dr = urlError(p.dribbbleUrl, "dribbble.com");
      const be = urlError(p.behanceUrl, "behance.net");
      const ot = urlError(p.otherUrl);
      if (dr) errors["personal.dribbbleUrl"] = dr;
      if (be) errors["personal.behanceUrl"] = be;
      if (ot) errors["personal.otherUrl"] = ot;
      break;
    }
    case "professional": {
      const p = d.professional;
      if (!p.employmentStatus) errors["professional.employmentStatus"] = "Choose the option that fits best.";
      if (p.totalExperienceYears != null && (p.totalExperienceYears < 0 || p.totalExperienceYears > 60))
        errors["professional.totalExperienceYears"] = "Enter between 0 and 60.";
      for (const k of ["currentSalary", "expectedSalary"] as const) {
        if (p[k] != null && p[k]! < 0) errors[`professional.${k}`] = "Must be 0 or more.";
      }
      break;
    }
    case "preferences": {
      const p = d.preferences;
      if (!p.targetRoles.length) errors["preferences.targetRoles"] = "Add at least one role you're aiming for.";
      if (p.salaryMin != null && p.salaryMin < 0) errors["preferences.salaryMin"] = "Must be 0 or more.";
      if (p.salaryMax != null && p.salaryMax < 0) errors["preferences.salaryMax"] = "Must be 0 or more.";
      if (p.salaryMin != null && p.salaryMax != null && p.salaryMin > p.salaryMax)
        errors["preferences.salaryMin"] = "Minimum salary must not be more than the maximum.";
      break;
    }
    case "education": {
      d.education.forEach((e, i) => {
        if (!e.qualification.trim() && !e.institution.trim()) errors[`education.${i}.qualification`] = "Add the qualification or institution.";
        if (e.graduationYear != null && (e.graduationYear < 1950 || e.graduationYear > thisYear + 8))
          errors[`education.${i}.graduationYear`] = "Enter a valid year.";
      });
      d.certifications.forEach((c, i) => {
        if (!c.name.trim()) errors[`certifications.${i}.name`] = "Add the certification name.";
        const u = urlError(c.url);
        if (u) errors[`certifications.${i}.url`] = u;
      });
      break;
    }
    case "skills":
      if (!d.skills.length) errors.skills = "Add at least one skill.";
      d.languages.forEach((l, i) => {
        if (!l.name.trim()) errors[`languages.${i}.name`] = "Add the language.";
      });
      break;
    case "experience":
      entryErrors("experience", d.experience, errors);
      entryErrors("internships", d.internships, errors);
      d.projects.forEach((p, i) => {
        if (!p.name.trim()) errors[`projects.${i}.name`] = "Add a project name.";
        const u = urlError(p.url);
        if (u) errors[`projects.${i}.url`] = u;
      });
      d.positions.forEach((p, i) => {
        if (!p.title.trim()) errors[`positions.${i}.title`] = "Add the position.";
        if (p.startDate && !DATE_RE.test(p.startDate)) errors[`positions.${i}.startDate`] = "Use YYYY-MM.";
        if (p.endDate && !DATE_RE.test(p.endDate)) errors[`positions.${i}.endDate`] = "Use YYYY-MM.";
        else if (p.startDate && p.endDate && p.endDate < p.startDate) errors[`positions.${i}.endDate`] = "End date must be after the start date.";
      });
      d.awards.forEach((a, i) => {
        if (!a.title.trim()) errors[`awards.${i}.title`] = "Add the award name.";
        if (a.year != null && (a.year < 1950 || a.year > thisYear + 8)) errors[`awards.${i}.year`] = "Enter a valid year.";
      });
      break;
  }
  return errors;
}

/* ─── Building the PATCH body for one step ─────────────────────────────────── */

const cleanEntries = (l: Entry[]) =>
  l.map((e) => ({ ...e, endDate: e.current ? null : e.endDate || null, bullets: e.bullets.map((b) => b.trim()).filter(Boolean) }));

const cleanPositions = (l: Position[]) => l.map((p) => ({ ...p, endDate: p.endDate || null }));

/** The slice of the draft a step owns. Hidden (irrelevant) fields are left out so stored values aren't overwritten. */
export function stepPayload(step: StepId, d: ProfileDraft): ProfileUpdate {
  switch (step) {
    case "personal": {
      const { photo: _photo, ...personal } = d.personal;
      return { personal };
    }
    case "professional": {
      const { currentCompany, currentSalary, noticePeriod, ...rest } = d.professional;
      return { professional: hidesCurrentJobFields(rest.employmentStatus) ? rest : { ...rest, currentCompany, currentSalary, noticePeriod } };
    }
    case "preferences":
      return { preferences: { ...d.preferences } };
    case "education":
      return { education: d.education, certifications: d.certifications };
    case "skills":
      return { skills: d.skills, languages: d.languages };
    case "experience":
      return {
        experience: cleanEntries(d.experience),
        internships: cleanEntries(d.internships),
        projects: d.projects,
        positions: cleanPositions(d.positions),
        awards: d.awards,
        achievements: d.achievements.map((a) => a.trim()).filter(Boolean),
      };
  }
}

/** Which step a field path (from the API or completeness) belongs to. */
export function stepForPath(path: string): StepId {
  const head = path.split(".")[0];
  if (head === "certifications") return "education";
  if (head === "languages") return "skills";
  if (head && ["internships", "projects", "positions", "awards", "achievements"].includes(head)) return "experience";
  return isStepId(head) ? head : "personal";
}

/* ─── Resume import → draft ────────────────────────────────────────────────── */

export const SUGGESTION_SECTIONS = [
  "experience",
  "internships",
  "education",
  "projects",
  "certifications",
  "positions",
  "awards",
  "languages",
  "achievements",
  "skills",
] as const;
export type SuggestionSection = (typeof SUGGESTION_SECTIONS)[number];

export type Acceptance = {
  personal: Partial<Record<keyof ProfileSuggestions["personal"], boolean>>;
  professional: Partial<Record<keyof ProfileSuggestions["professional"], boolean>>;
  sections: Partial<Record<SuggestionSection, boolean>>;
};

/** Accepts every non-empty suggestion by default; the user unticks what's wrong. */
export function defaultAcceptance(s: ProfileSuggestions): Acceptance {
  const pick = <T extends object>(o: T) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v !== "" && v != null])) as Partial<Record<keyof T, boolean>>;
  const sections = {} as Acceptance["sections"];
  for (const k of SUGGESTION_SECTIONS) sections[k] = (s[k] ?? []).length > 0;
  return { personal: pick(s.personal), professional: pick(s.professional), sections };
}

const entryKey = (e: { title: string; company: string }) => `${e.title}|${e.company}`.toLowerCase();
function appendUnique<T>(existing: T[], incoming: T[], key: (t: T) => string): T[] {
  const seen = new Set(existing.map(key));
  return [...existing, ...incoming.filter((t) => !seen.has(key(t)) && !!seen.add(key(t)))];
}

/**
 * Merges the accepted suggestions into the draft. Single fields replace (only with a non-empty value);
 * lists are appended without duplicates, so nothing the user already entered is lost.
 */
export function applySuggestions(draft: ProfileDraft, s: ProfileSuggestions, a: Acceptance): ProfileDraft {
  const next = structuredClone(draft);
  for (const [k, on] of Object.entries(a.personal) as [keyof ProfileSuggestions["personal"], boolean][]) {
    if (on && s.personal[k]) next.personal[k] = s.personal[k];
  }
  if (a.professional.currentTitle && s.professional.currentTitle) next.professional.currentTitle = s.professional.currentTitle;
  if (a.professional.currentCompany && s.professional.currentCompany) next.professional.currentCompany = s.professional.currentCompany;
  if (a.professional.totalExperienceYears && s.professional.totalExperienceYears != null)
    next.professional.totalExperienceYears = s.professional.totalExperienceYears;

  const toEntry = (e: ProfileSuggestions["experience"][number]): Entry => ({ ...e, endDate: e.current ? null : e.endDate || null });
  const on = a.sections;
  if (on.experience) next.experience = appendUnique(next.experience, s.experience.map(toEntry), entryKey);
  if (on.internships) next.internships = appendUnique(next.internships, s.internships.map(toEntry), entryKey);
  if (on.education) next.education = appendUnique(next.education, s.education, (e) => `${e.qualification}|${e.institution}`.toLowerCase());
  if (on.projects) next.projects = appendUnique(next.projects, s.projects, (p) => p.name.toLowerCase());
  if (on.certifications) next.certifications = appendUnique(next.certifications, s.certifications, (c) => c.name.toLowerCase());
  if (on.positions)
    next.positions = appendUnique(next.positions, s.positions.map((p) => ({ ...p, endDate: p.endDate || null })), (p) => `${p.title}|${p.organisation}`.toLowerCase());
  if (on.awards) next.awards = appendUnique(next.awards, s.awards, (a) => a.title.toLowerCase());
  if (on.languages) next.languages = appendUnique(next.languages, s.languages, (l) => l.name.toLowerCase());
  if (on.achievements) next.achievements = appendUnique(next.achievements, s.achievements, (x) => x.toLowerCase());
  if (on.skills)
    next.skills = appendUnique(next.skills, s.skills.map((name) => ({ name, level: null })), (x) => x.name.toLowerCase());
  return next;
}

/** PATCH body containing every section the import could have touched. */
export function importPayload(d: ProfileDraft): ProfileUpdate {
  const { photo: _photo, ...personal } = d.personal;
  return {
    personal,
    professional: {
      currentTitle: d.professional.currentTitle,
      currentCompany: d.professional.currentCompany,
      totalExperienceYears: d.professional.totalExperienceYears,
    },
    skills: d.skills,
    education: d.education,
    certifications: d.certifications,
    experience: cleanEntries(d.experience),
    internships: cleanEntries(d.internships),
    projects: d.projects,
    positions: cleanPositions(d.positions),
    awards: d.awards,
    languages: d.languages,
    achievements: d.achievements,
  };
}

/** "2023-05" → "May 2023", "2021" → "2021". */
export function formatMonth(v: string | null): string {
  if (!v) return "";
  const [y, m] = v.split("-");
  if (!m) return y ?? "";
  return new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" }).format(new Date(Number(y), Number(m) - 1, 1));
}

/**
 * After a save, takes the server's (normalised) values for the sections that were sent,
 * and keeps unsaved edits in every other section.
 */
export function mergeSaved(draft: ProfileDraft, saved: Profile, sent: ProfileUpdate): ProfileDraft {
  const fresh = draftFromProfile(saved);
  const next = { ...draft };
  for (const key of Object.keys(sent) as (keyof ProfileUpdate)[]) {
    if (key !== "onboarding") (next as Record<string, unknown>)[key] = fresh[key];
  }
  return next;
}

/** 1200000, "INR", "annual" → "₹12,00,000 / year". */
export function formatSalary(amount: number, currency: string, period: "annual" | "monthly"): string {
  let money: string;
  try {
    money = new Intl.NumberFormat(currency === "INR" ? "en-IN" : undefined, { style: "currency", currency: currency || "INR", maximumFractionDigits: 0 }).format(amount);
  } catch {
    money = `${currency} ${amount.toLocaleString()}`;
  }
  return `${money} / ${period === "monthly" ? "month" : "year"}`;
}

/** "3" → "3 years", "0.5" → "6 months", "1" → "1 year". */
export function formatExperience(years: number | null): string {
  if (years == null) return "";
  if (years === 0) return "Fresher";
  if (years < 1) return `${Math.round(years * 12)} months`;
  return `${years} ${years === 1 ? "year" : "years"}`;
}

/** Link to a field's editor on the profile page (used by completeness items). */
export const fieldEditLink = (field: string) => `/profile?tab=profile&edit=${stepForPath(field)}&field=${encodeURIComponent(field)}`;
