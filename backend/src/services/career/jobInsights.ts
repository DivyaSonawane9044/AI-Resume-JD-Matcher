/**
 * Job insights: pure, framework-free helpers used by the jobs feature.
 *
 *  - freshness()          how old a posting is, plus evidence-based reasons to double-check it
 *  - applicationOutlook() a transparent fit estimate (profile match + posting freshness + your own reply history)
 *  - salaryInsights()     percentiles over listed salaries, with outliers removed
 *
 * Wording rule: every reason states its evidence ("Posted 45 days ago", "Matches 8 of 11 listed skills").
 * Nothing here claims to know what a recruiter will do or questions whether a posting is genuine.
 */

export type JobLike = {
  title: string;
  company: string;
  description?: string;
  postedAt?: Date | string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  /** Pay period of salaryMin/Max. Missing means yearly. */
  salaryPeriod?: "year" | "month" | "week" | "day" | "hour" | null;
  /** Shown only as a neutral fact when the source provides it. Never used in any calculation. */
  applicantCount?: number | null;
  source?: string;
  repostCount?: number | null;
  applyLinks?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Parses Date | ISO string | null into a valid Date, or null. */
function toDate(value: Date | string | null | undefined): Date | null {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Whole days between postedAt and now. Future dates count as 0 (clock skew / timezone in the source). */
export function ageInDays(postedAt: JobLike["postedAt"], now: Date = new Date()): number | null {
  const d = toDate(postedAt);
  if (!d) return null;
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / DAY_MS));
}

export function postedAgo(ageDays: number): string {
  if (ageDays === 0) return "Posted today";
  return `Posted ${plural(ageDays, "day")} ago`;
}

/* ─── Freshness ────────────────────────────────────────────────────────────── */

export type FreshnessLabel = "Fresh" | "Recent" | "Older posting" | "Check before applying";
export type CautionLevel = "low" | "medium" | "high";

export type Freshness = {
  label: FreshnessLabel;
  ageDays: number | null;
  /** How many things are worth double-checking before applying. Not a judgement of the employer. */
  caution: CautionLevel;
  /** All evidence, positive and negative, one short sentence each. */
  reasons: string[];
  /** Only the points worth checking, e.g. ["Posted 45 days ago", "No salary listed"]. */
  warnings: string[];
  /** One line for a badge tooltip: the warnings joined with "; ", or the age when there are none. */
  summary: string;
};

/** Generic phrases that carry no information about the actual work. */
const FILLER_PHRASES = [
  "rockstar", "ninja", "guru", "wizard", "fast-paced", "fast paced", "dynamic", "synergy", "go-getter", "self-starter",
  "hustle", "passionate", "work hard play hard", "family", "world-class", "best-in-class", "disruptive", "game changer",
  "game-changer", "think outside the box", "team player", "results-driven", "detail-oriented", "competitive salary",
  "attractive package", "immediate joiner", "urgent hiring", "multiple openings",
];

/** Share of words in the text that belong to filler phrases (0–1), plus how many phrases matched. */
export function fillerRatio(text: string): { ratio: number; hits: string[] } {
  const lower = text.toLowerCase();
  const words = lower.match(/[a-z0-9]+/g) ?? [];
  if (!words.length) return { ratio: 0, hits: [] };
  const hits: string[] = [];
  let fillerWords = 0;
  for (const phrase of FILLER_PHRASES) {
    const re = new RegExp(`\\b${phrase.replace(/[-\s]/g, "[-\\s]")}\\b`, "g");
    const count = (lower.match(re) ?? []).length;
    if (count) {
      hits.push(phrase);
      fillerWords += count * phrase.split(/[-\s]/).length;
    }
  }
  return { ratio: fillerWords / words.length, hits };
}

export const SHORT_DESCRIPTION_CHARS = 300;

/**
 * Each check that fails adds one caution point (two for postings over 60 days old):
 *   no posting date · older than 30 days · reposted 2+ times · no salary · short (<300 chars) or missing description
 *   · description mostly generic phrases (≥3 filler phrases and ≥4% of words)
 * caution: 0 points → low, 1–2 → medium, 3+ → high.
 * label:   caution high or no date → "Check before applying"; else ≤3 days "Fresh", ≤30 days "Recent", older "Older posting".
 */
export function freshness(job: JobLike, now: Date = new Date()): Freshness {
  const reasons: string[] = [];
  const warnings: string[] = [];
  let points = 0;
  const warn = (text: string, weight = 1) => {
    warnings.push(text);
    reasons.push(text);
    points += weight;
  };

  const posted = toDate(job.postedAt);
  const ageDays = ageInDays(job.postedAt, now);
  if (ageDays === null) {
    warn("No posting date listed");
  } else if (posted && posted.getTime() > now.getTime() + DAY_MS) {
    reasons.push("Posting date is in the future, so it was treated as today");
  } else if (ageDays > 60) {
    warn(postedAgo(ageDays), 2);
  } else if (ageDays > 30) {
    warn(postedAgo(ageDays));
  } else {
    reasons.push(postedAgo(ageDays));
  }

  const reposts = job.repostCount ?? 0;
  if (reposts >= 2) warn(`Reposted ${plural(reposts, "time")}`);
  else if (reposts === 1) reasons.push("Reposted once");

  if (job.salaryMin == null && job.salaryMax == null) warn("No salary listed");
  else reasons.push("Salary listed");

  const description = (job.description ?? "").trim();
  if (!description) {
    warn("No job description available");
  } else if (description.length < SHORT_DESCRIPTION_CHARS) {
    warn(`Short job description (${description.length} characters)`);
  } else {
    const { ratio, hits } = fillerRatio(description);
    if (hits.length >= 3 && ratio >= 0.04) {
      warn(`Description relies on generic phrases (${hits.slice(0, 3).map((h) => `"${h}"`).join(", ")})`);
    } else {
      reasons.push(`Detailed job description (${description.length} characters)`);
    }
  }

  const caution: CautionLevel = points === 0 ? "low" : points <= 2 ? "medium" : "high";
  const label: FreshnessLabel =
    caution === "high" || ageDays === null ? "Check before applying" : ageDays <= 3 ? "Fresh" : ageDays <= 30 ? "Recent" : "Older posting";
  const summary = warnings.length ? warnings.join("; ") : (reasons[0] ?? "");

  return { label, ageDays, caution, reasons, warnings, summary };
}

/* ─── Application outlook (fit estimate) ───────────────────────────────────── */

export type OutlookLabel = "Strong fit" | "Worth a try" | "Long shot";

export type ApplicationOutlookInput = {
  /** Profile/resume match score for this job, 0–100. */
  matchScore: number;
  job: JobLike;
  /** Optional skill evidence behind the match score ("Matches 8 of 11 listed skills"). */
  matchedSkills?: number | null;
  requiredSkills?: number | null;
  /** The user's own history on the platform this job is from. */
  platformStats?: { platform: string; applied: number; replied: number } | null;
  now?: Date;
};

export type OutlookFactor = { name: "Profile match" | "Posting freshness" | "Your reply rate"; score: number; weight: number };

export type ApplicationOutlook = {
  /** 0–100 weighted estimate. */
  score: number;
  label: OutlookLabel;
  /** One sentence per factor, each with its evidence. */
  reasons: string[];
  factors: OutlookFactor[];
  note: string;
};

/** Your own reply history is only used after this many applications on the platform. */
export const MIN_APPLICATIONS_FOR_REPLY_RATE = 3;

export const OUTLOOK_NOTE =
  "How well your profile matches the stated requirements, plus how fresh the posting is. Not a prediction of being shortlisted.";

/** Posting age → 0–100. Unknown date is treated like a month-old posting. */
function freshnessScore(ageDays: number | null): number {
  if (ageDays === null) return 40;
  if (ageDays <= 3) return 100;
  if (ageDays <= 14) return 85;
  if (ageDays <= 30) return 65;
  if (ageDays <= 60) return 40;
  return 20;
}

/**
 * Transparent weighted average:
 *   Profile match      matchScore (0–100)                                   weight 0.65
 *   Posting freshness  ≤3d 100 · ≤14d 85 · ≤30d 65 · ≤60d 40 · older 20 · no date 40   weight 0.20
 *   Your reply rate    replied / applied, scaled so 40%+ = 100              weight 0.15
 * The reply-rate factor is only used with ≥3 of your own applications on that platform; otherwise its
 * weight is shared proportionally between the other two (0.765 / 0.235).
 * Labels: ≥70 "Strong fit", ≥45 "Worth a try", below "Long shot".
 * applicantCount is reported as a plain fact when present and never changes the score.
 */
export function applicationOutlook(input: ApplicationOutlookInput): ApplicationOutlook {
  const { job, platformStats } = input;
  const match = Math.round(clamp(Number.isFinite(input.matchScore) ? input.matchScore : 0));
  const ageDays = ageInDays(job.postedAt, input.now ?? new Date());

  const reasons: string[] = [];
  const factors: OutlookFactor[] = [];

  const skillsKnown = input.matchedSkills != null && input.requiredSkills != null && input.requiredSkills > 0;
  reasons.push(
    skillsKnown
      ? `Matches ${Math.min(input.matchedSkills!, input.requiredSkills!)} of ${input.requiredSkills} listed skills (profile match ${match}/100)`
      : `Profile match ${match}/100 against the stated requirements`,
  );
  factors.push({ name: "Profile match", score: match, weight: 0.65 });

  reasons.push(ageDays === null ? "No posting date listed" : postedAgo(ageDays));
  factors.push({ name: "Posting freshness", score: freshnessScore(ageDays), weight: 0.2 });

  if (platformStats && platformStats.applied >= MIN_APPLICATIONS_FOR_REPLY_RATE) {
    const replied = Math.min(platformStats.replied, platformStats.applied);
    const rate = replied / platformStats.applied;
    reasons.push(`Your reply rate on ${platformStats.platform}: ${replied} of ${platformStats.applied}`);
    factors.push({ name: "Your reply rate", score: Math.round(clamp((rate / 0.4) * 100)), weight: 0.15 });
  } else if (platformStats) {
    reasons.push(
      `Only ${plural(platformStats.applied, "application")} on ${platformStats.platform} so far, so your reply rate isn't used yet`,
    );
  }

  if (job.applicantCount != null && job.applicantCount >= 0) {
    reasons.push(`${job.source ? `${job.source} lists` : "The listing shows"} ${plural(job.applicantCount, "applicant")}`);
  }

  const totalWeight = factors.reduce((s, f) => s + f.weight, 0);
  for (const f of factors) f.weight = Math.round((f.weight / totalWeight) * 1000) / 1000;
  const score = Math.round(clamp(factors.reduce((s, f) => s + f.score * f.weight, 0)));
  const label: OutlookLabel = score >= 70 ? "Strong fit" : score >= 45 ? "Worth a try" : "Long shot";

  return { score, label, reasons, factors, note: OUTLOOK_NOTE };
}

/* ─── Salary insights ──────────────────────────────────────────────────────── */

export type SalaryInsights = { count: number; p25: number; median: number; p75: number; min: number; max: number };

const PERIODS_PER_YEAR: Record<NonNullable<JobLike["salaryPeriod"]>, number> = {
  year: 1,
  month: 12,
  week: 52,
  day: 260,
  hour: 2080,
};

/** Midpoint of the listed range (or whichever end exists), annualised. Null when nothing usable is listed. */
export function annualSalary(job: JobLike): number | null {
  const valid = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
  const ends = [job.salaryMin, job.salaryMax].filter(valid);
  if (!ends.length) return null;
  const mid = ends.reduce((a, b) => a + b, 0) / ends.length;
  return mid * PERIODS_PER_YEAR[job.salaryPeriod ?? "year"];
}

/** Linear-interpolation percentile over a sorted array (same as numpy's default). */
export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const a = sorted[lo]!;
  const b = sorted[hi]!;
  return a + (b - a) * (idx - lo);
}

/**
 * Yearly salary spread across jobs. Pass jobs in a single currency.
 * Values outside [Q1 − 1.5·IQR, Q3 + 1.5·IQR] are dropped (needs 4+ values to apply).
 * Returns null with fewer than 3 usable values.
 */
export function salaryInsights(jobs: JobLike[]): SalaryInsights | null {
  let values = jobs
    .map(annualSalary)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);

  if (values.length >= 4) {
    const q1 = percentile(values, 0.25);
    const q3 = percentile(values, 0.75);
    const iqr = q3 - q1;
    values = values.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
  }
  if (values.length < 3) return null;

  const r = Math.round;
  return {
    count: values.length,
    p25: r(percentile(values, 0.25)),
    median: r(percentile(values, 0.5)),
    p75: r(percentile(values, 0.75)),
    min: r(values[0]!),
    max: r(values.at(-1)!),
  };
}
