/**
 * Plain-text rendering of a resume: what an ATS would extract from a clean, single-column export.
 * Used for the ATS check, for "analyze against a job" and as the source text for AI suggestions.
 */
import type { EntryItem, HeaderItem, ResumeSection } from "../../schemas/resume.schema.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2023-03" → "Mar 2023", "2021" → "2021". */
export function formatMonth(d: string): string {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(d.trim());
  if (!m) return d.trim();
  return m[2] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : m[1]!;
}

/** "Mar 2021 – Present", "2019 – 2021", "2021" (single date), or "". */
export function formatRange(e: Pick<EntryItem, "startDate" | "endDate" | "current">): string {
  const start = e.startDate ? formatMonth(e.startDate) : "";
  const end = e.current ? "Present" : e.endDate ? formatMonth(e.endDate) : "";
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

/** "https://www.linkedin.com/in/x/" → "linkedin.com/in/x" for display. */
export const displayUrl = (u: string) => u.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");

export function contactParts(h: HeaderItem): string[] {
  return [h.email, h.phone, h.location, h.linkedinUrl && displayUrl(h.linkedinUrl), h.githubUrl && displayUrl(h.githubUrl), h.websiteUrl && displayUrl(h.websiteUrl)].filter(
    (s): s is string => !!s,
  );
}

export type RenderableResume = { sections: ResumeSection[] };

export const visibleSections = (r: RenderableResume) => r.sections.filter((s) => s.visible && sectionHasContent(s));

export function sectionHasContent(s: ResumeSection): boolean {
  switch (s.type) {
    case "header":
      return s.items.some((h) => h.fullName || contactParts(h).length);
    case "headline":
    case "summary":
      return s.items.some((t) => t.text.trim());
    case "skills":
      return s.items.some((g) => g.skills.length);
    default:
      return s.items.some(entryHasContent);
  }
}

export const entryHasContent = (e: EntryItem) => !!(e.title || e.subtitle || e.description || e.bullets.some(Boolean) || e.tags.length);

/** One line naming the entry: "Software Engineer, BrightCart, Pune". */
export function entryHeading(e: EntryItem): string {
  return [e.title, e.subtitle, e.location].filter(Boolean).join(", ");
}

export function renderResumeText(r: RenderableResume): string {
  const out: string[] = [];
  for (const s of visibleSections(r)) {
    switch (s.type) {
      case "header": {
        const h = s.items[0]!;
        if (h.fullName) out.push(h.fullName);
        const contact = contactParts(h);
        if (contact.length) out.push(contact.join(" | "));
        break;
      }
      case "headline":
        out.push(...s.items.map((t) => t.text).filter(Boolean));
        break;
      case "summary":
        out.push("", s.title.toUpperCase(), ...s.items.map((t) => t.text).filter(Boolean));
        break;
      case "skills":
        out.push("", s.title.toUpperCase());
        for (const g of s.items.filter((g) => g.skills.length)) out.push(g.label ? `${g.label}: ${g.skills.join(", ")}` : g.skills.join(", "));
        break;
      default:
        out.push("", s.title.toUpperCase());
        for (const e of s.items.filter(entryHasContent)) {
          const heading = entryHeading(e);
          const range = formatRange(e);
          if (heading) out.push(heading);
          if (range) out.push(range);
          if (e.url) out.push(displayUrl(e.url));
          if (e.tags.length) out.push(`${s.type === "projects" ? "Tech" : "Keywords"}: ${e.tags.join(", ")}`);
          if (e.description) out.push(e.description);
          for (const b of e.bullets.filter(Boolean)) out.push(`• ${b}`);
        }
    }
  }
  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
