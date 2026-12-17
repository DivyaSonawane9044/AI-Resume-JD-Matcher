import type {
  EntryItem,
  EntryType,
  HeaderItem,
  ResumeSection,
  SectionType,
  SkillGroup,
  SuggestTarget,
} from "../../types/resume";

export const newId = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random()}`).replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);

export type EntryField = "title" | "subtitle" | "location" | "range" | "date" | "url" | "tags" | "description" | "bullets";

export type SectionMeta = {
  label: string;
  defaultTitle: string;
  kind: "header" | "text" | "skills" | "entry";
  /** Entry sections: which fields the editor shows and what they're called. */
  fields?: Partial<Record<EntryField, string>>;
  addLabel?: string;
  /** Which "AI suggest" target the items of this section use. */
  suggest?: SuggestTarget;
  /** Can the user add another section of this type? */
  repeatable?: boolean;
};

const ROLE_FIELDS = { title: "Job title", subtitle: "Company", location: "Location", range: "Dates", description: "Description (optional)", bullets: "Achievements, one per line" };

export const SECTION_META: Record<SectionType, SectionMeta> = {
  header: { label: "Header", defaultTitle: "Header", kind: "header" },
  headline: { label: "Headline", defaultTitle: "Headline", kind: "text" },
  summary: { label: "Summary", defaultTitle: "Summary", kind: "text", suggest: "summary" },
  experience: { label: "Experience", defaultTitle: "Experience", kind: "entry", fields: ROLE_FIELDS, addLabel: "Add role", suggest: "experience" },
  internships: { label: "Internships", defaultTitle: "Internships", kind: "entry", fields: { ...ROLE_FIELDS, title: "Role" }, addLabel: "Add internship", suggest: "experience" },
  skills: { label: "Skills", defaultTitle: "Skills", kind: "skills", suggest: "skills" },
  education: {
    label: "Education",
    defaultTitle: "Education",
    kind: "entry",
    fields: { title: "Degree or qualification", subtitle: "Institution", location: "Location", range: "Dates", description: "Grade or details", bullets: "Highlights, one per line" },
    addLabel: "Add education",
  },
  projects: {
    label: "Projects",
    defaultTitle: "Projects",
    kind: "entry",
    fields: { title: "Project name", subtitle: "Your role (optional)", url: "Link", range: "Dates", tags: "Tech stack", description: "What it does", bullets: "Highlights, one per line" },
    addLabel: "Add project",
    suggest: "project",
  },
  certifications: {
    label: "Certifications",
    defaultTitle: "Certifications",
    kind: "entry",
    fields: { title: "Certification", subtitle: "Issuer", date: "Date", url: "Credential link" },
    addLabel: "Add certification",
  },
  achievements: {
    label: "Achievements",
    defaultTitle: "Achievements",
    kind: "entry",
    fields: { title: "Achievement", subtitle: "Context (optional)", date: "Date", description: "Details" },
    addLabel: "Add achievement",
    suggest: "achievement",
  },
  languages: { label: "Languages", defaultTitle: "Languages", kind: "entry", fields: { title: "Language", subtitle: "Proficiency" }, addLabel: "Add language" },
  publications: {
    label: "Publications",
    defaultTitle: "Publications",
    kind: "entry",
    fields: { title: "Title", subtitle: "Journal, conference or publisher", date: "Date", url: "Link", description: "Authors or summary" },
    addLabel: "Add publication",
  },
  volunteer: { label: "Volunteer experience", defaultTitle: "Volunteer Experience", kind: "entry", fields: { ...ROLE_FIELDS, title: "Role", subtitle: "Organisation" }, addLabel: "Add role", suggest: "experience" },
  awards: {
    label: "Awards",
    defaultTitle: "Awards",
    kind: "entry",
    fields: { title: "Award", subtitle: "Awarded by", date: "Date", description: "Details" },
    addLabel: "Add award",
    suggest: "achievement",
  },
  custom: {
    label: "Custom section",
    defaultTitle: "Additional Information",
    kind: "entry",
    fields: { title: "Title", subtitle: "Subtitle", location: "Location", range: "Dates", url: "Link", description: "Description", bullets: "Bullet points, one per line" },
    addLabel: "Add entry",
    repeatable: true,
  },
};

export const ADDABLE_TYPES: SectionType[] = ["summary", "headline", "experience", "internships", "projects", "skills", "education", "certifications", "achievements", "awards", "languages", "publications", "volunteer", "custom"];

export function emptyEntry(): EntryItem {
  return { id: newId(), title: "", subtitle: "", location: "", startDate: "", endDate: "", current: false, url: "", description: "", bullets: [], tags: [] };
}
export function emptyHeader(): HeaderItem {
  return { id: newId(), fullName: "", email: "", phone: "", location: "", linkedinUrl: "", githubUrl: "", websiteUrl: "" };
}
export function emptySkillGroup(label = ""): SkillGroup {
  return { id: newId(), label, skills: [] };
}

export function newSection(type: SectionType): ResumeSection {
  const base = { id: newId(), title: SECTION_META[type].defaultTitle, visible: true };
  switch (type) {
    case "header":
      return { ...base, type, items: [emptyHeader()] };
    case "headline":
    case "summary":
      return { ...base, type, items: [{ id: newId(), text: "" }] };
    case "skills":
      return { ...base, type, items: [emptySkillGroup("Technical"), emptySkillGroup("Soft skills")] };
    default:
      return { ...base, type: type as EntryType, items: [emptyEntry()] };
  }
}

/* ─── Display helpers (same rules as backend/src/services/resume/render.ts) ── */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(d: string): string {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(d.trim());
  if (!m) return d.trim();
  return m[2] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : m[1]!;
}

export function formatRange(e: Pick<EntryItem, "startDate" | "endDate" | "current">): string {
  const start = e.startDate ? formatMonth(e.startDate) : "";
  const end = e.current ? "Present" : e.endDate ? formatMonth(e.endDate) : "";
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

export const displayUrl = (u: string) => u.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");

export const entryHasContent = (e: EntryItem) => !!(e.title || e.subtitle || e.description || e.bullets.some((b) => b.trim()) || e.tags.length);

export function sectionHasContent(s: ResumeSection): boolean {
  switch (s.type) {
    case "header":
      return s.items.some((h) => h.fullName || h.email || h.phone || h.location || h.linkedinUrl || h.githubUrl || h.websiteUrl);
    case "headline":
    case "summary":
      return s.items.some((t) => t.text.trim());
    case "skills":
      return s.items.some((g) => g.skills.length);
    default:
      return s.items.some(entryHasContent);
  }
}

/** A short label for an item in the editor list ("Software Engineer · BrightCart"). */
export function entryLabel(e: EntryItem, fallback: string) {
  return [e.title, e.subtitle].filter(Boolean).join(" · ") || fallback;
}

/** Placeholder content for template previews when the user has no resume yet (labels, not data). */
export function placeholderSections(): ResumeSection[] {
  const s = (type: SectionType) => newSection(type);
  const header = s("header");
  if (header.type === "header") header.items[0] = { ...header.items[0]!, fullName: "Your Name", email: "you@email.com", phone: "Phone", location: "City" };
  const headline = s("headline");
  if (headline.type === "headline") headline.items[0]!.text = "Your headline";
  const summary = s("summary");
  if (summary.type === "summary") summary.items[0]!.text = "Two or three sentences about who you are and the value you bring.";
  const exp = s("experience");
  if (exp.type === "experience")
    exp.items = [0, 1].map((i) => ({ ...exp.items[0]!, id: `p${i}`, title: "Job title", subtitle: "Company", startDate: "", endDate: "", bullets: ["An achievement that starts with an action verb", "Another result, with a number if you have one"] }));
  const skills = s("skills");
  if (skills.type === "skills") skills.items = [{ id: "sk", label: "Skills", skills: ["Skill one", "Skill two", "Skill three", "Skill four"] }];
  const edu = s("education");
  if (edu.type === "education") edu.items = [{ ...edu.items[0]!, title: "Degree", subtitle: "Institution" }];
  return [header, headline, summary, exp, skills, edu];
}
