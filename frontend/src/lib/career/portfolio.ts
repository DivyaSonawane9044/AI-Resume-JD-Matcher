import type { PortfolioAccent, PortfolioSection, PortfolioSections, PortfolioView } from "../../types/career/portfolio";
import { PORTFOLIO_LIMITS } from "../../types/career/portfolio";

/**
 * Accent presets → existing token families (no raw colours). Text uses the *-text/status tokens,
 * which pass 4.5:1 on surfaces in both themes; solid fills are only decorative (dots, lines, rings).
 */
export const ACCENT_STYLES: Record<
  PortfolioAccent,
  { label: string; text: string; soft: string; dot: string; ring: string; line: string; swatch: string }
> = {
  violet: { label: "Violet", text: "text-accent-text", soft: "bg-accent-soft", dot: "bg-brand", ring: "ring-brand", line: "bg-brand/40", swatch: "bg-brand" },
  emerald: { label: "Emerald", text: "text-success", soft: "bg-success-soft", dot: "bg-success", ring: "ring-success", line: "bg-success/40", swatch: "bg-success" },
  amber: { label: "Amber", text: "text-warning", soft: "bg-warning-soft", dot: "bg-warning", ring: "ring-warning", line: "bg-warning/40", swatch: "bg-warning" },
  rose: { label: "Rose", text: "text-danger", soft: "bg-danger-soft", dot: "bg-danger", ring: "ring-danger", line: "bg-danger/40", swatch: "bg-danger" },
};

export const SECTION_LABELS: Record<PortfolioSection, { label: string; hint?: string }> = {
  photo: { label: "Photo" },
  location: { label: "City" },
  email: { label: "Email address", hint: "Visible to anyone with the link." },
  phone: { label: "Phone number", hint: "Visible to anyone with the link. Most people leave this off." },
  skills: { label: "Skills" },
  experience: { label: "Experience & internships" },
  projects: { label: "Projects" },
  education: { label: "Education & certifications" },
  links: { label: "LinkedIn, GitHub & website" },
};

/** Order shown in the editor: content first, private contact details last. */
export const SECTION_ORDER: PortfolioSection[] = ["photo", "location", "skills", "experience", "projects", "education", "links", "email", "phone"];

/**
 * Mirrors the server's buildPortfolioView for the editor's live preview: `source` is the
 * profile with every section on; hidden sections are dropped here exactly as the server drops them.
 */
export function previewView(
  source: PortfolioView,
  settings: { headline: string; about: string; accent: PortfolioAccent; sections: PortfolioSections; slug: string },
): PortfolioView {
  const s = settings.sections;
  const view: PortfolioView = {
    slug: settings.slug,
    accent: settings.accent,
    name: source.name,
    headline: settings.headline.trim() || source.headline,
    about: settings.about.trim(),
  };
  if (s.photo) view.photo = source.photo ?? null;
  if (s.location && source.location) view.location = source.location;
  if (s.email && source.email) view.email = source.email;
  if (s.phone && source.phone) view.phone = source.phone;
  if (s.skills) view.skills = source.skills ?? [];
  if (s.experience) view.experience = source.experience ?? [];
  if (s.projects) view.projects = source.projects ?? [];
  if (s.education) {
    view.education = source.education ?? [];
    view.certifications = source.certifications ?? [];
  }
  if (s.links) view.links = source.links ?? [];
  return view;
}

/** Same rule as the server: lowercase letters, digits, single hyphens, 3–40 characters. */
export function slugError(slug: string): string | null {
  const s = slug.trim();
  if (s.length < PORTFOLIO_LIMITS.slugMin) return `Use at least ${PORTFOLIO_LIMITS.slugMin} characters.`;
  if (s.length > PORTFOLIO_LIMITS.slugMax) return `Use at most ${PORTFOLIO_LIMITS.slugMax} characters.`;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) return "Use lowercase letters, numbers and single hyphens (no hyphen at the start or end).";
  return null;
}

/** Turns typing into a slug as you go ("My Name" → "my-name"); keeps a trailing hyphen while typing. */
export const toSlugInput = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, PORTFOLIO_LIMITS.slugMax);

export const publicPortfolioUrl = (slug: string, origin = typeof window !== "undefined" ? window.location.origin : "") => `${origin}/p/${slug}`;

const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** "2023-01" → "Jan 2023"; "2022" → "2022". */
export function formatMonth(v: string | null | undefined): string {
  if (!v) return "";
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(v);
  if (!m) return v;
  return m[2] ? monthFmt.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1))) : m[1]!;
}

export function formatPeriod(start: string, end: string | null, current: boolean): string {
  const from = formatMonth(start);
  const to = current ? "Present" : formatMonth(end);
  if (from && to) return `${from} – ${to}`;
  return from || to;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";
