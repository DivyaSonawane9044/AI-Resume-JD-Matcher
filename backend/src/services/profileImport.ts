/**
 * Deterministic helpers for "import my profile from a resume":
 *  - splitting resume text into sections by their headings and parsing entries (used by the
 *    offline mockProfileFromResume), and
 *  - grounding AI suggestions: anything the model returns that isn't literally in the resume
 *    (an email, a URL, a skill) is dropped, so the review screen never shows invented data.
 */
import type { AiProfile } from "../schemas/profile.schema.js";
import { SECTION_ALIASES } from "./ats.js";
import { findTerms, SKILL_TERMS, textMentions } from "./keywords.service.js";

export type SectionKey =
  | "summary"
  | "experience"
  | "internships"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "achievements"
  | "awards"
  | "positions"
  | "languages";

const HEADINGS: Record<SectionKey, string[]> = {
  summary: ["summary", "profile", "professional summary", "profile summary", "objective", "career objective", "about me", "about"],
  experience: SECTION_ALIASES.Experience,
  internships: ["internships", "internship", "internship experience", "internships and training"],
  education: SECTION_ALIASES.Education,
  skills: SECTION_ALIASES.Skills,
  projects: SECTION_ALIASES.Projects,
  certifications: ["certifications", "certification", "certificates", "licenses and certifications", "licenses & certifications", "courses"],
  achievements: ["achievements", "accomplishments", "awards and achievements", "awards & achievements", "key achievements"],
  awards: ["awards", "honors", "honours", "awards and honors", "awards & honors", "awards and honours", "awards & honours", "scholarships"],
  positions: [
    "positions of responsibility",
    "position of responsibility",
    "leadership",
    "leadership experience",
    "leadership roles",
    "extracurricular activities",
    "extra curricular activities",
    "volunteering",
    "volunteer experience",
  ],
  languages: ["languages", "languages known", "language skills", "spoken languages", "language proficiency"],
};

const HEADING_TO_KEY = new Map<string, SectionKey>(
  (Object.entries(HEADINGS) as [SectionKey, string[]][]).flatMap(([key, aliases]) => aliases.map((a) => [a, key] as const)),
);

const normHeading = (l: string) => l.toLowerCase().replace(/[:•\-–—|*#]+/g, " ").replace(/\s+/g, " ").trim();

export const BULLET_RE = /^\s*[•\-*▪◦●–]\s+/;
export const isBullet = (l: string) => BULLET_RE.test(l);
export const stripBullet = (l: string) => l.replace(BULLET_RE, "").trim();

/** Lines before the first heading go to `header` (name, title, contact). */
export function splitSections(text: string): { header: string[]; sections: Partial<Record<SectionKey, string[]>> } {
  const header: string[] = [];
  const sections: Partial<Record<SectionKey, string[]>> = {};
  let current: string[] = header;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const key = line.split(/\s+/).length <= 5 ? HEADING_TO_KEY.get(normHeading(line)) : undefined;
    if (key) {
      current = sections[key] ??= [];
      continue;
    }
    current.push(line);
  }
  return { header, sections };
}

export type Block = { headerLines: string[]; bullets: string[] };

/**
 * Groups a section into entries: one or more non-bullet header lines ("Title, Company — 2021 to 2023")
 * followed by bullets. A lowercase line after a bullet is a wrapped continuation of that bullet.
 */
export function toBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let cur: Block | null = null;
  for (const line of lines) {
    if (isBullet(line)) {
      if (!cur) blocks.push((cur = { headerLines: [], bullets: [] }));
      cur.bullets.push(stripBullet(line));
    } else if (cur && cur.bullets.length && /^[a-z(]/.test(line)) {
      cur.bullets[cur.bullets.length - 1] += ` ${line}`;
    } else if (cur && !cur.bullets.length && cur.headerLines.length < 3) {
      cur.headerLines.push(line);
    } else {
      blocks.push((cur = { headerLines: [line], bullets: [] }));
    }
  }
  return blocks;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE_RE = /\b(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?((?:19|20)\d{2})\b|\b(0?[1-9]|1[0-2])\/((?:19|20)\d{2})\b/gi;
const PRESENT_RE = /\b(present|current(?:ly)?|now|till date|to date|ongoing)\b/i;

/** Finds "Jan 2023 – Present", "2021 to 2023", "03/2020 - 05/2022" etc. Returns the dates and the text without them. */
export function parseDateRange(s: string): { startDate: string; endDate: string; current: boolean; rest: string } {
  const found: string[] = [];
  for (const m of s.matchAll(DATE_RE)) {
    const yearStr = m[2] ?? m[4]!;
    const month = m[1] ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : m[3] ? Number(m[3]) : 0;
    found.push(month ? `${yearStr}-${String(month).padStart(2, "0")}` : yearStr);
  }
  const current = PRESENT_RE.test(s);
  const rest = s
    .replace(DATE_RE, "")
    .replace(new RegExp(PRESENT_RE.source, "gi"), "")
    .replace(/\(\s*\)/g, "")
    .replace(/(?:\s*(?:\bto\b|[–—|,-]))+\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return { startDate: found[0] ?? "", endDate: current ? "" : (found[1] ?? ""), current, rest };
}

const SPLIT_RE = /\s+at\s+|\s*@\s*|,\s+|\s+[|–—-]\s+/i;

export function parseExperienceBlock(b: Block): AiProfile["experience"][number] {
  const dated = parseDateRange(b.headerLines.join(" | "));
  let parts: string[];
  if (b.headerLines.length >= 2) {
    parts = b.headerLines.map((l) => parseDateRange(l).rest).filter(Boolean);
    // "BrightCart, Pune" on the second line: keep company and location apart
    if (parts.length === 2) parts = [parts[0]!, ...parts[1]!.split(SPLIT_RE)];
  } else {
    parts = dated.rest.split(SPLIT_RE);
  }
  parts = parts.map((p) => p.trim()).filter(Boolean);
  return {
    title: parts[0] ?? "",
    company: parts[1] ?? "",
    location: parts[2] ?? "",
    startDate: dated.startDate,
    endDate: dated.endDate,
    current: dated.current,
    bullets: b.bullets.slice(0, 12),
  };
}

const INSTITUTION_RE = /universit|college|institute|school|academy|polytechnic|\biit\b|\bnit\b/i;
const GRADE_RE = /(?:c?gpa|grade|percentage|score)\s*[:-]?\s*([\d.]+\s*(?:\/\s*\d+(?:\.\d+)?)?%?)|\b(\d{2}(?:\.\d+)?\s*%)/i;

export function parseEducationBlock(b: Block): AiProfile["education"][number] {
  const all = [...b.headerLines, ...b.bullets].join(", ");
  const years = [...all.matchAll(/\b(19|20)\d{2}\b/g)].map((m) => Number(m[0]));
  const grade = all.match(GRADE_RE);
  const parts = parseDateRange(all.replace(GRADE_RE, ""))
    .rest.split(/,\s+|\s+[|–—-]\s+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^(?:\bto\b|[–—-])$/i.test(p));
  const institution = parts.find((p) => INSTITUTION_RE.test(p)) ?? parts[1] ?? "";
  const qualification = parts.find((p) => p !== institution) ?? "";
  return {
    qualification,
    institution,
    graduationYear: years.length ? Math.max(...years) : null,
    grade: (grade?.[1] ?? grade?.[2] ?? "").trim(),
  };
}

/** "Name: description" / "Name - description", else the whole line is the description. */
function splitNamed(line: string): { name: string; description: string } {
  const m = line.match(/^(.{2,80}?)\s*(?::|\s[–—-]\s)\s*(.+)$/);
  if (m) return { name: m[1]!.trim(), description: m[2]!.trim() };
  // "Portfolio site built with Next.js…" → "Portfolio site"
  const lead = line.match(/^(.{3,60}?)\s+(?:built|made|created|developed|designed|using|with|for|that|which)\b/i)?.[1];
  return { name: lead ?? line.split(/\s+/).slice(0, 6).join(" "), description: line };
}

const URL_RE = /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|dev|app|org|net|me|in|co|ai|xyz|site)(?:\/[^\s,;)]*)?/i;
const httpsify = (u: string) => (u ? `https://${u.replace(/^https?:\/\//i, "")}` : "");

export function parseProjects(lines: string[]): AiProfile["projects"] {
  const blocks = toBlocks(lines);
  const items = blocks.flatMap((b) =>
    b.headerLines.length
      ? [{ ...splitNamed(b.headerLines[0]!), extra: [...b.headerLines.slice(1), ...b.bullets] }]
      : b.bullets.map((l) => ({ ...splitNamed(l), extra: [] as string[] })),
  );
  return items.slice(0, 20).map(({ name, description, extra }) => {
    const desc = [description === name ? "" : description, ...extra].filter(Boolean).join(" ");
    const all = `${name} ${desc}`;
    const url = all.match(URL_RE)?.[0] ?? "";
    return { name, description: desc || description, tech: findTerms(all), url: /@/.test(url) ? "" : httpsify(url) };
  });
}

export function parseCertifications(lines: string[]): AiProfile["certifications"] {
  return lines
    .map((l) => stripBullet(l))
    .filter(Boolean)
    .slice(0, 20)
    .map((l) => {
      const year = l.match(/\b(19|20)\d{2}\b/);
      const rest = l.replace(/\(?\b(19|20)\d{2}\b\)?/, "").replace(/[\s,|–—-]+$/, "").trim();
      const m = rest.match(/^(.+?)(?:\s+(?:by|from)\s+|\s+[|–—-]\s+|,\s+)(.+)$/i);
      return { name: (m?.[1] ?? rest).trim(), issuer: (m?.[2] ?? "").trim(), year: year ? Number(year[0]) : null, url: "" };
    });
}

/** Skills listed in the skills section ("React, Node.js | Docker") plus every known term found anywhere. */
export function parseSkills(skillLines: string[], fullText: string): string[] {
  const listed = skillLines
    .flatMap((l) => stripBullet(l).replace(/^[^:]{1,30}:\s*/, "").split(/\s*[,;|•·]\s*/))
    .map((s) => s.replace(/\.$/, "").trim())
    .filter((s) => s.length >= 1 && s.length <= 30 && s.split(/\s+/).length <= 3);
  const known = findTerms(fullText);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const s of [...known, ...listed]) {
    // Prefer the canonical label ("Node.js") over a listed alias ("NodeJS")
    const key = SKILL_TERMS.find((t) => t.aliases.some((a) => a.toLowerCase() === s.toLowerCase()))?.label ?? s;
    if (!seen.has(key.toLowerCase())) {
      seen.add(key.toLowerCase());
      out.push(key);
    }
  }
  return out.slice(0, 60);
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const NAME_RE = /^[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]*){1,3}$/;
const TITLE_RE = /\b(engineer|developer|designer|manager|analyst|scientist|consultant|intern|student|architect|specialist|administrator|lead|executive|associate|officer|accountant|teacher|writer)\b/i;
const COUNTRIES = "India|USA|US|United States|UK|United Kingdom|Canada|Germany|Australia|Singapore|UAE|Netherlands|France|Ireland";
const CITY_SEGMENT_RE = new RegExp(`^([A-Z][A-Za-z .]+?)(?:,\\s*(?:${COUNTRIES}|[A-Z][A-Za-z ]+))?$`);
const CITY_INLINE_RE = new RegExp(`\\b([A-Z][a-z]+),\\s*(?:${COUNTRIES})\\b`);

/** Name, headline title, city, email and links from the lines above the first section heading. */
export function parseHeader(header: string[], fullText: string) {
  const email = fullText.match(EMAIL_RE)?.[0] ?? "";
  const linkedin = fullText.match(/\blinkedin\.com\/in\/[A-Z0-9_-]+/i)?.[0] ?? "";
  const github = fullText.match(/\bgithub\.com\/[A-Z0-9_-]+/i)?.[0] ?? "";
  const dribbble = fullText.match(/\bdribbble\.com\/[A-Z0-9_-]+/i)?.[0] ?? "";
  const behance = fullText.match(/\bbehance\.net\/[A-Z0-9_-]+/i)?.[0] ?? "";
  const first = header[0] ?? "";
  const fullName = NAME_RE.test(first) && !TITLE_RE.test(first) ? first : "";

  // Header lines are usually "Title · City · email · link"; PDFs often lose the separators.
  const segments = header
    .slice(fullName ? 1 : 0, 4)
    .flatMap((l) => l.split(/\s*[·|•]\s*|\s{2,}/))
    .map((s) => s.trim())
    .filter(Boolean);
  const plain = segments.filter((s) => !EMAIL_RE.test(s) && !URL_RE.test(s) && !/\d{5,}/.test(s.replace(/\D/g, "")));
  const title = plain.find((s) => TITLE_RE.test(s) && s.split(/\s+/).length <= 6) ?? "";
  const cityFromSegment = plain.find((s) => s !== title && CITY_SEGMENT_RE.test(s) && s.split(/\s+/).length <= 4 && s.includes(","));
  const city = (cityFromSegment ?? header.join(" ").match(CITY_INLINE_RE)?.[0] ?? "").split(",")[0]!.trim();

  const headerNoEmail = header.join(" ").replace(new RegExp(EMAIL_RE.source, "gi"), " ");
  const portfolio =
    [...headerNoEmail.matchAll(new RegExp(URL_RE.source, "gi"))].map((m) => m[0]).find((u) => !/linkedin\.com|github\.com|dribbble\.com|behance\.net/i.test(u)) ?? "";

  return {
    fullName,
    email,
    title,
    city,
    linkedinUrl: httpsify(linkedin),
    githubUrl: httpsify(github),
    portfolioUrl: httpsify(portfolio),
    dribbbleUrl: httpsify(dribbble),
    behanceUrl: httpsify(behance),
  };
}

const INTERN_RE = /\bintern(ship)?\b/i;
export const isInternship = (e: { title: string }) => INTERN_RE.test(e.title);

/** "3 years of experience", "5+ yrs experience": only when the resume states it. */
export function statedExperienceYears(text: string): number | null {
  const m = text.match(/(\d{1,2}(?:\.\d)?)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:\w+\s+)?(?:experience|exp)\b/i);
  return m ? Number(m[1]) : null;
}

/** "Head of Coding Club, IIT Delhi — 2020 to 2021" + bullets → a position of responsibility. */
export function parsePositions(lines: string[]): AiProfile["positions"] {
  return toBlocks(lines)
    .map((b) => {
      // A bullet-only block ("• Volunteer, NSS 2019") is its own entry
      const header = b.headerLines.length ? b.headerLines.join(" | ") : (b.bullets.shift() ?? "");
      const dated = parseDateRange(header);
      const [title = "", organisation = ""] = dated.rest.split(SPLIT_RE).map((p) => p.trim()).filter(Boolean);
      return {
        title,
        organisation,
        startDate: dated.startDate,
        endDate: dated.current ? "" : dated.endDate,
        description: b.bullets.join(" ").slice(0, 2000),
      };
    })
    .filter((p) => p.title)
    .slice(0, 20);
}

/** "Best Paper Award, IEEE (2022)" / "Dean's List - XYZ University 2021" → title, issuer, year. */
export function parseAwards(lines: string[]): AiProfile["awards"] {
  return parseCertifications(lines).map((c) => ({ title: c.name, issuer: c.issuer, year: c.year, description: "" }));
}

const PROFICIENCY: [RegExp, AiProfile["languages"][number]["proficiency"]][] = [
  [/native|mother tongue|first language/i, "native"],
  [/fluent|proficient|full professional|bilingual|advanced/i, "fluent"],
  [/conversational|intermediate|working|professional/i, "conversational"],
  [/basic|elementary|beginner|limited|learning/i, "basic"],
];

/** "English (Fluent), Hindi - Native, Marathi" → names with the proficiency the resume states (else null). */
export function parseLanguages(lines: string[]): AiProfile["languages"] {
  return lines
    .flatMap((l) => stripBullet(l).split(/\s*[,;|•·]\s*/))
    .map((part) => {
      const m = part.match(/^([A-Za-z][A-Za-z ]{1,30}?)\s*(?:[(:–—-]\s*([^)]+)\)?)?$/);
      if (!m) return null;
      const level = m[2] ?? "";
      return { name: m[1]!.trim(), proficiency: PROFICIENCY.find(([re]) => re.test(level))?.[1] ?? null };
    })
    .filter((l): l is AiProfile["languages"][number] => !!l && l.name.split(/\s+/).length <= 3)
    .slice(0, 20);
}

/* ─── Grounding AI output ──────────────────────────────────────────────────── */

const squash = (s: string) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");

/**
 * Drops values the resume doesn't literally contain. The prompt already forbids inventing,
 * this makes it a guarantee for the fields where a made-up value would mislead (contact details,
 * links, skills).
 */
export function groundProfileSuggestions(p: AiProfile, resumeText: string): AiProfile {
  const lower = resumeText.toLowerCase();
  const digits = resumeText.replace(/\D/g, "");
  const inText = (s: string) => !s || lower.includes(s.toLowerCase());
  const urlInText = (u: string) => !u || lower.replace(/https?:\/\/(www\.)?/g, "").includes(squash(u));
  const keepUrl = (u: string) => (urlInText(u) ? u : "");

  return {
    ...p,
    personal: {
      ...p.personal,
      fullName: inText(p.personal.fullName) ? p.personal.fullName : "",
      email: inText(p.personal.email) ? p.personal.email : "",
      phone: p.personal.phone && digits.includes(p.personal.phone.replace(/\D/g, "")) ? p.personal.phone : "",
      linkedinUrl: keepUrl(p.personal.linkedinUrl),
      githubUrl: keepUrl(p.personal.githubUrl),
      portfolioUrl: keepUrl(p.personal.portfolioUrl),
      dribbbleUrl: keepUrl(p.personal.dribbbleUrl),
      behanceUrl: keepUrl(p.personal.behanceUrl),
    },
    languages: p.languages.filter((l) => textMentions(resumeText, l.name)),
    skills: p.skills.filter((s) => textMentions(resumeText, s)),
    projects: p.projects.map((pr) => ({ ...pr, url: keepUrl(pr.url), tech: pr.tech.filter((t) => textMentions(resumeText, t)) })),
    certifications: p.certifications.map((c) => ({ ...c, url: keepUrl(c.url) })),
  };
}
