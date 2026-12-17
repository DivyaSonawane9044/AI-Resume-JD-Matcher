/**
 * ATS (applicant tracking system) format checks. Pure functions over the extracted
 * resume text: no AI calls, no I/O, so they're instant, free and fully unit tested.
 *
 * The text has already been through normaliseText(): runs of spaces are collapsed and
 * lines are trimmed. Layout signals (columns, tables) therefore have to be inferred
 * from what survives extraction: pipes, box-drawing characters, headings that end up
 * on the same line, and text broken into many tiny fragments.
 */

export type AtsStatus = "pass" | "warn" | "fail";

export type AtsCheckId =
  | "email"
  | "phone"
  | "linkedin"
  | "sections"
  | "length"
  | "action-verbs"
  | "date-format"
  | "layout";

export type AtsCheck = {
  id: AtsCheckId;
  category: "Contact" | "Structure" | "Content" | "Formatting";
  label: string;
  status: AtsStatus;
  reason: string;
  fix: string;
  /** Optional evidence: offending lines, missing headings, etc. Max 5 entries. */
  details?: string[];
};

export type AtsReport = {
  checks: AtsCheck[];
  summary: { pass: number; warn: number; fail: number; total: number; score: number };
};

const NO_FIX = "Nothing to change.";
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const truncate = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/* ─── Contact ──────────────────────────────────────────────────────────────── */

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
// 10–15 digits, optionally with +country code, spaces, dots, dashes or brackets between groups.
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?)?\d[\d\s.-]{5,15}\d/g;
const LINKEDIN_RE = /\blinkedin\.com\/in\/[A-Z0-9_-]+/i;

export function checkEmail(text: string): AtsCheck {
  const m = text.match(EMAIL_RE);
  return m
    ? { id: "email", category: "Contact", label: "Email address", status: "pass", reason: `Found ${m[0]}.`, fix: NO_FIX }
    : {
        id: "email",
        category: "Contact",
        label: "Email address",
        status: "fail",
        reason: "No email address found. Recruiters can't contact you, and many ATS reject profiles without one.",
        fix: "Add a professional email (e.g. firstname.lastname@gmail.com) in the header, as plain text rather than an image or icon.",
      };
}

export function findPhone(text: string): string | null {
  for (const m of text.match(PHONE_RE) ?? []) {
    const digits = m.replace(/\D/g, "");
    // Skip year ranges like "2019 - 2021 2022" that happen to look like digit runs.
    if (digits.length >= 10 && digits.length <= 15 && !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(m.trim())) return m.trim();
  }
  return null;
}

export function checkPhone(text: string): AtsCheck {
  const phone = findPhone(text);
  return phone
    ? { id: "phone", category: "Contact", label: "Phone number", status: "pass", reason: `Found ${phone}.`, fix: NO_FIX }
    : {
        id: "phone",
        category: "Contact",
        label: "Phone number",
        status: "warn",
        reason: "No phone number found. Many recruiters call before they email.",
        fix: "Add a phone number with country code (e.g. +91 98765 43210) next to your email.",
      };
}

export function checkLinkedIn(text: string): AtsCheck {
  const m = text.match(LINKEDIN_RE);
  if (m) return { id: "linkedin", category: "Contact", label: "LinkedIn profile", status: "pass", reason: `Found ${m[0]}.`, fix: NO_FIX };
  const mentionsLinkedIn = /linkedin/i.test(text);
  return {
    id: "linkedin",
    category: "Contact",
    label: "LinkedIn profile",
    status: "warn",
    reason: mentionsLinkedIn
      ? "LinkedIn is mentioned but there's no readable profile URL. Icon links are usually lost when an ATS extracts text."
      : "No LinkedIn profile URL found.",
    fix: "Write the URL out in full as text, e.g. linkedin.com/in/your-name.",
  };
}

/* ─── Section headings ─────────────────────────────────────────────────────── */

export const SECTION_ALIASES: Record<"Experience" | "Education" | "Skills" | "Projects", string[]> = {
  Experience: ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "career history", "relevant experience"],
  Education: ["education", "academic background", "education and training", "academics", "qualifications", "academic qualifications"],
  Skills: ["skills", "technical skills", "key skills", "core skills", "core competencies", "skills and tools", "skills & tools", "tech stack", "technologies", "competencies"],
  Projects: ["projects", "personal projects", "academic projects", "selected projects", "key projects", "side projects", "project experience"],
};

const normHeading = (l: string) => l.toLowerCase().replace(/[:•\-–—|*#]+/g, " ").replace(/\s+/g, " ").trim();

/** A heading is a short line that is (almost) only the section name. */
export function findSections(text: string): Record<keyof typeof SECTION_ALIASES, boolean> {
  const headings = new Set(lines(text).filter((l) => l.split(/\s+/).length <= 5).map(normHeading));
  const out = {} as Record<keyof typeof SECTION_ALIASES, boolean>;
  for (const [name, aliases] of Object.entries(SECTION_ALIASES) as [keyof typeof SECTION_ALIASES, string[]][]) {
    out[name] = aliases.some((a) => headings.has(a));
  }
  return out;
}

export function checkSections(text: string): AtsCheck {
  const found = findSections(text);
  const missing = Object.entries(found).filter(([, ok]) => !ok).map(([name]) => name);
  const base = { id: "sections" as const, category: "Structure" as const, label: "Standard section headings" };

  if (!missing.length) return { ...base, status: "pass", reason: "Has Experience, Education, Skills and Projects headings.", fix: NO_FIX };
  return {
    ...base,
    status: missing.length === 1 ? "warn" : "fail",
    reason: `Couldn't find a standard heading for ${missing.join(", ")}. ATS map your content to fields using these headings.`,
    fix: `Add ${missing.length === 1 ? "a heading" : "headings"} named exactly ${missing.map((m) => `"${m}"`).join(", ")} on ${missing.length === 1 ? "its" : "their"} own line. Avoid creative names like "My Journey" or "Toolbox".`,
    details: missing,
  };
}

/* ─── Length ───────────────────────────────────────────────────────────────── */

export const WORDS_PER_PAGE = 500;

export function countWords(text: string): number {
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

/** `pages` comes from the PDF when known; otherwise it is estimated from the word count. */
export function checkLength(text: string, pages?: number | null): AtsCheck {
  const words = countWords(text);
  const estimated = !pages;
  const p = pages || Math.max(1, Math.ceil(words / WORDS_PER_PAGE));
  const pageText = `${estimated ? "about " : ""}${p} page${p === 1 ? "" : "s"}`;
  const base = { id: "length" as const, category: "Structure" as const, label: "Length" };

  if (words < 200)
    return {
      ...base,
      status: "fail",
      reason: `Only ${words} words (${pageText}). That's too little for an ATS to match skills against.`,
      fix: "Aim for 400–800 words: add 3–5 bullet points per role, a skills section and one or two projects.",
    };
  if (words > 1200 || p > 3)
    return {
      ...base,
      status: "fail",
      reason: `${words} words over ${pageText}. Recruiters skim; anything past two pages is rarely read.`,
      fix: "Cut to two pages at most: drop roles older than ~10 years, merge similar bullets and remove a long summary.",
    };
  if (words < 350 || words > 900 || p > 2)
    return {
      ...base,
      status: "warn",
      reason: `${words} words, ${pageText}. ${words < 350 ? "On the short side." : "On the long side."}`,
      fix: words < 350 ? "Add concrete achievements to your most relevant roles to reach 400–800 words." : "Trim older or less relevant bullets so the resume fits on 1–2 pages.",
    };
  return { ...base, status: "pass", reason: `${words} words, ${pageText}. A good length.`, fix: NO_FIX };
}

/* ─── Bullets & action verbs ───────────────────────────────────────────────── */

const BULLET_RE = /^[•\-*▪◦●■►‣–]\s*/;

export const ACTION_VERBS = new Set(
  `accelerated achieved added administered advised analysed analyzed architected assembled assessed audited authored automated balanced built
calculated championed coached collaborated completed composed conceived conducted configured consolidated constructed consulted contributed
converted coordinated created cut debugged decreased defined delivered deployed designed developed devised diagnosed directed discovered
doubled drafted drove eliminated enabled engineered enhanced established evaluated executed expanded expedited facilitated finalized formulated
founded generated grew guided halved handled headed identified implemented improved increased initiated innovated inspected installed instituted
integrated introduced invented investigated launched led leveraged maintained managed mentored merged migrated minimised minimized modernised modernized
monitored negotiated optimised optimized orchestrated organised organized overhauled oversaw owned partnered performed piloted pioneered planned
presented prioritized produced programmed promoted proposed prototyped published raised rebuilt redesigned reduced refactored remodeled reorganized
replaced researched resolved restructured revamped reviewed rewrote saved scaled scoped secured shipped simplified slashed solved spearheaded
standardised standardized started streamlined strengthened structured supervised supported surpassed taught tested trained transformed translated
tripled troubleshot tuned unified upgraded validated won wrote boosted containerized documented earned enforced exceeded hired measured
modeled operated prepared processed ran recruited set shaped sourced trimmed visualized`.split(/\s+/),
);

/** Openers ATS and recruiters read as passive. */
const WEAK_OPENERS = /^(responsible for|worked on|worked with|helped|assisted|involved in|participated in|duties included|tasked with|in charge of)\b/i;

/** "TaskFlow: a Kanban board…" names a project rather than describing an achievement. */
const TITLED_BULLET_RE = /^[^\s:]+(?:\s[^\s:]+){0,3}:\s/;

export function bulletLines(text: string): string[] {
  return lines(text)
    .filter((l) => BULLET_RE.test(l))
    .map((l) => l.replace(BULLET_RE, "").trim())
    .filter((l) => l.split(/\s+/).length >= 3 && !(TITLED_BULLET_RE.test(l) && !startsWithActionVerb(l)));
}

export function startsWithActionVerb(bullet: string): boolean {
  if (WEAK_OPENERS.test(bullet)) return false;
  const first = bullet.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
  return ACTION_VERBS.has(first);
}

export function checkActionVerbs(text: string): AtsCheck {
  const bullets = bulletLines(text);
  const base = { id: "action-verbs" as const, category: "Content" as const, label: "Bullets start with action verbs" };
  if (!bullets.length)
    return {
      ...base,
      status: "warn",
      reason: "No bullet points found. Paragraphs are harder for both ATS and recruiters to scan.",
      fix: "List achievements under each role as bullet points (•), each starting with a verb like Built, Led or Reduced.",
    };

  const weak = bullets.filter((b) => !startsWithActionVerb(b));
  const ratio = (bullets.length - weak.length) / bullets.length;
  const pct = Math.round(ratio * 100);
  const details = weak.slice(0, 5).map((b) => truncate(b));

  if (ratio >= 0.8) return { ...base, status: "pass", reason: `${pct}% of your ${bullets.length} bullets open with a strong action verb.`, fix: NO_FIX, ...(weak.length ? { details } : {}) };
  return {
    ...base,
    status: ratio >= 0.5 ? "warn" : "fail",
    reason: `Only ${pct}% of your ${bullets.length} bullets open with an action verb. ${weak.length} start weakly (e.g. "Responsible for", "Worked on").`,
    fix: 'Rewrite these to lead with what you did: "Worked on the dashboard" → "Built a React dashboard used by …".',
    details,
  };
}

/* ─── Date format ──────────────────────────────────────────────────────────── */

export type DateFormat = "Mon YYYY" | "Month YYYY" | "MM/YYYY" | "YYYY-MM" | "YYYY";

const MONTHS_SHORT = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";
const MONTHS_LONG = "january|february|march|april|june|july|august|september|october|november|december"; // "may" is ambiguous, counted as short
const DATE_PATTERNS: [DateFormat, RegExp][] = [
  ["Month YYYY", new RegExp(`\\b(?:${MONTHS_LONG})\\.?,?\\s+(?:19|20)\\d{2}\\b`, "gi")],
  ["Mon YYYY", new RegExp(`\\b(?:${MONTHS_SHORT})\\.?,?\\s+'?(?:(?:19|20)\\d{2}|\\d{2})\\b`, "gi")],
  ["MM/YYYY", /\b(?:0?[1-9]|1[0-2])[/.](?:19|20)\d{2}\b/g],
  ["YYYY-MM", /\b(?:19|20)\d{2}[-/](?:0[1-9]|1[0-2])\b/g],
];
// Bare years only count inside a range ("2019 – 2021", "2021 to present"), so "Class of 2020" isn't a date-format signal.
const YEAR_RANGE_RE = /(?<![\w/.-])(?:19|20)\d{2}\s*(?:-|–|—|to|until)\s*(?:(?:19|20)\d{2}|present|current|now|date)\b(?![/.-]\d)/gi;

export function findDateFormats(text: string): Map<DateFormat, string[]> {
  const found = new Map<DateFormat, string[]>();
  let rest = text;
  for (const [format, re] of DATE_PATTERNS) {
    const hits = rest.match(re) ?? [];
    if (hits.length) found.set(format, hits);
    rest = rest.replace(re, " "); // don't let "January 2021" also count as "Jan…"
  }
  const years = rest.match(YEAR_RANGE_RE) ?? [];
  if (years.length) found.set("YYYY", years);
  return found;
}

export function checkDateFormat(text: string): AtsCheck {
  const formats = findDateFormats(text);
  const base = { id: "date-format" as const, category: "Formatting" as const, label: "Consistent date format" };
  const names = [...formats.keys()];

  if (!names.length)
    return {
      ...base,
      status: "warn",
      reason: "No employment or education dates found. ATS use dates to calculate years of experience.",
      fix: 'Add start and end dates to every role and degree, e.g. "Jan 2022 – Present".',
    };
  const examples = names.map((n) => `${n}: ${formats.get(n)![0]!.trim()}`);
  if (names.length === 1) return { ...base, status: "pass", reason: `All dates use one format (${names[0]}).`, fix: NO_FIX };
  return {
    ...base,
    status: names.length === 2 ? "warn" : "fail",
    reason: `Dates use ${names.length} different formats (${names.join(", ")}). Mixed formats can make an ATS miscalculate your experience.`,
    fix: 'Pick one format and use it everywhere. "Mon YYYY – Mon YYYY" (e.g. "Mar 2021 – Present") is the safest.',
    details: examples,
  };
}

/* ─── Tables / columns ─────────────────────────────────────────────────────── */

const ALL_SECTION_WORDS = new Set(Object.values(SECTION_ALIASES).flat().filter((a) => !a.includes(" ")));

export function layoutSignals(text: string): string[] {
  const ls = lines(text);
  const signals: string[] = [];

  // 1. Box-drawing / table characters survive extraction from Word tables and some PDF exports.
  if (/[│┃┆┊┌┐└┘├┤┬┴┼═║╔╗╚╝]/.test(text)) signals.push("Table border characters (│ ┼ ═) found in the text.");

  // 2. Rows of pipe-separated cells. The contact line in the header often uses " | " legitimately, so skip the first 5 lines.
  const pipeRows = ls.slice(5).filter((l) => (l.match(/\|/g) ?? []).length >= 2);
  if (pipeRows.length >= 3) signals.push(`${pipeRows.length} lines look like table rows separated by "|".`);

  // 3. Two section headings on one line: a two-column layout read straight across.
  const merged = ls.filter((l) => {
    const words = l.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
    return words.length <= 6 && words.filter((w) => ALL_SECTION_WORDS.has(w)).length >= 2 && new Set(words).size === words.length;
  });
  if (merged.length) signals.push(`Section headings share a line ("${truncate(merged[0]!, 40)}"), a sign of side-by-side columns.`);

  // 4. Text shattered into fragments: columns are often extracted as many 1–2 word lines.
  if (ls.length >= 25) {
    const tiny = ls.filter((l) => l.split(/\s+/).length <= 2 && !BULLET_RE.test(l)).length;
    if (tiny / ls.length > 0.45) signals.push(`${Math.round((tiny / ls.length) * 100)}% of lines are only one or two words, as if columns were split apart.`);
  }
  return signals;
}

export function checkLayout(text: string): AtsCheck {
  const signals = layoutSignals(text);
  const base = { id: "layout" as const, category: "Formatting" as const, label: "No tables or columns" };
  if (!signals.length) return { ...base, status: "pass", reason: "Reads as a single column with no tables, so text should parse in order.", fix: NO_FIX };
  return {
    ...base,
    status: signals.length >= 2 ? "fail" : "warn",
    reason: "The extracted text shows signs of tables or multiple columns, which many ATS read in the wrong order.",
    fix: "Use a single-column layout with plain section headings. Put skills in a comma-separated list instead of a table, and keep text out of headers, footers and text boxes.",
    details: signals,
  };
}

/* ─── Report ───────────────────────────────────────────────────────────────── */

export function runAtsChecks(text: string, pages?: number | null): AtsReport {
  const checks = [
    checkEmail(text),
    checkPhone(text),
    checkLinkedIn(text),
    checkSections(text),
    checkLength(text, pages),
    checkActionVerbs(text),
    checkDateFormat(text),
    checkLayout(text),
  ];
  return { checks, summary: summarise(checks) };
}

export function summarise(checks: AtsCheck[]): AtsReport["summary"] {
  const count = (s: AtsStatus) => checks.filter((c) => c.status === s).length;
  const pass = count("pass");
  const warn = count("warn");
  const fail = count("fail");
  const total = checks.length;
  return { pass, warn, fail, total, score: total ? Math.round(((pass + warn * 0.5) / total) * 100) : 0 };
}
