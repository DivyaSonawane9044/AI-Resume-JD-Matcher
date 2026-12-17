import { inferCategory } from "./normalize.js";
import type { EmploymentType, Salary, WorkMode } from "./types.js";

/**
 * Explainable job matching. Pure and deterministic: the same job and profile always give the
 * same result, and every number comes with the reason behind it.
 *
 * WEIGHTS (sum to 100):
 *   skills      40  share of the listing's skills that the candidate has
 *   experience  20  stated years required vs the candidate's years
 *   role        10  listing title vs the candidate's target roles
 *   location    10  listing location vs preferred locations (remote counts if the candidate wants remote)
 *   salary      10  disclosed pay vs the candidate's minimum, same currency only
 *   workMode     5  remote / hybrid / on-site vs the candidate's preferences
 *   jobType      5  full-time / contract / internship … vs the candidate's preferences
 *
 * A dimension with no data on either side (e.g. salary not disclosed, experience not stated,
 * no preference given) is EXCLUDED, and the remaining weights are rescaled to 100.
 * We never guess a missing value.
 *
 * RELEVANCE GATE: skills and role say whether a job is relevant at all; the other dimensions only
 * say whether it suits you. Without the gate, a listing that names no recognised skills (an SEO or
 * SAP role, say) dropped the skills dimension and scored high on "remote + full-time" alone.
 *   relevance = mean of the skills and role scores that are available
 *   overall   = min(weighted average, relevance + RELEVANCE_HEADROOM)
 * With neither skills nor role measurable we can't tell if the job is relevant, so `overall` is null.
 */
export const MATCH_WEIGHTS = { skills: 40, experience: 20, role: 10, location: 10, salary: 10, workMode: 5, jobType: 5 } as const;
export type MatchDimension = keyof typeof MATCH_WEIGHTS;
/** How far practical fit (location, pay, mode…) can lift the score above relevance. */
export const RELEVANCE_HEADROOM = 25;

export type MatchProfile = {
  skills: string[];
  targetRoles: string[];
  totalExperienceYears: number | null;
  preferredLocations: string[];
  workModes: string[];
  jobTypes: string[];
  salaryMin: number | null;
  salaryCurrency: string | null;
};

export type MatchableJob = {
  title: string;
  skills: string[];
  location: string;
  city: string | null;
  country: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceMin: number | null;
  experienceMax: number | null;
  salary: Salary & { annualMin?: number | null; annualMax?: number | null };
};

export type DimensionResult = { score: number | null; weight: number; reason: string };
export type MatchResult = {
  /** 0–100, or null when no dimension had data on both sides. */
  overall: number | null;
  skills: DimensionResult & { matched: string[]; missing: string[] };
  experience: DimensionResult;
  role: DimensionResult;
  location: DimensionResult;
  salary: DimensionResult;
  workMode: DimensionResult;
  jobType: DimensionResult;
  /** Dimensions left out of `overall`, each with its reason. */
  excluded: { dimension: MatchDimension; reason: string }[];
  /** Skills/role relevance that caps `overall`; `capped` is true when the cap lowered the score. */
  relevance: { score: number | null; capped: boolean; reason: string };
  recommendation: string;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const lc = (s: string) => s.trim().toLowerCase();
const PER_YEAR = { year: 1, month: 12, week: 52, day: 260, hour: 2080 } as const;

const WORK_MODE_LABEL: Record<WorkMode, string> = { remote: "remote", hybrid: "hybrid", onsite: "on-site", unknown: "unknown" };
const JOB_TYPE_LABEL: Record<EmploymentType, string> = {
  full_time: "full-time", part_time: "part-time", contract: "contract", internship: "internship", temporary: "temporary", unknown: "unknown",
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function scoreSkills(job: MatchableJob, profile: MatchProfile): MatchResult["skills"] {
  const weight = MATCH_WEIGHTS.skills;
  const have = new Set(profile.skills.map(lc));
  if (!job.skills.length) return { score: null, weight, matched: [], missing: [], reason: "The listing doesn't name skills we recognise." };
  if (!have.size) return { score: null, weight, matched: [], missing: [...job.skills], reason: "We don't know your skills yet (analyse your resume first)." };
  const matched = job.skills.filter((s) => have.has(lc(s)));
  const missing = job.skills.filter((s) => !have.has(lc(s)));
  return {
    score: clamp((matched.length / job.skills.length) * 100),
    weight,
    matched,
    missing,
    reason: `You have ${matched.length} of the ${plural(job.skills.length, "skill")} this listing mentions.`,
  };
}

function scoreExperience(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.experience;
  const yrs = profile.totalExperienceYears;
  const { experienceMin: min, experienceMax: max } = job;
  if (min === null) return { score: null, weight, reason: "The listing doesn't state the experience it needs." };
  if (yrs === null) return { score: null, weight, reason: "Your years of experience aren't known." };
  const range = max === null ? `${min}+ years` : `${min}–${max} years`;
  if (yrs < min) {
    const gap = min - yrs;
    return { score: clamp(100 - gap * 25), weight, reason: `Asks for ${range}; you have ${yrs}, ${gap} short.` };
  }
  if (max !== null && yrs > max + 2) return { score: 70, weight, reason: `Asks for ${range}; with ${yrs} you may be over-qualified.` };
  return { score: 100, weight, reason: `Asks for ${range}; you have ${yrs}.` };
}

const ROLE_STOP = new Set(["senior", "sr", "junior", "jr", "lead", "staff", "principal", "intern", "i", "ii", "iii", "iv", "the", "and", "of", "a", "an", "to", "for", "in", "-", "&", "remote", "hybrid"]);
const tokens = (s: string) => new Set(lc(s).split(/[^a-z0-9+#.]+/).filter((t) => t && !ROLE_STOP.has(t)));

function scoreRole(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.role;
  const roles = profile.targetRoles.map((r) => r.trim()).filter(Boolean);
  if (!roles.length) return { score: null, weight, reason: "You haven't set a target role." };
  const jt = tokens(job.title);
  let best = { score: 0, role: roles[0]! };
  for (const role of roles) {
    const rt = tokens(role);
    if (!rt.size) continue;
    const shared = [...rt].filter((t) => jt.has(t)).length;
    let score = (shared / rt.size) * 100;
    const cat = inferCategory(role);
    if (cat !== "Other" && cat === inferCategory(job.title)) score = Math.max(score, 80);
    if (score > best.score) best = { score, role };
  }
  const s = clamp(best.score);
  return {
    score: s,
    weight,
    reason: s >= 80 ? `The title matches your target role "${best.role}".` : s > 0 ? `The title partly matches your target role "${best.role}".` : `The title doesn't match your target role${roles.length > 1 ? "s" : ""}.`,
  };
}

function scoreLocation(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.location;
  const prefs = profile.preferredLocations.map(lc).filter(Boolean);
  const wantsRemote = prefs.includes("remote") || profile.workModes.map(lc).includes("remote");
  const places = prefs.filter((p) => p !== "remote");
  if (!prefs.length && !(wantsRemote && job.workMode === "remote")) return { score: null, weight, reason: "You haven't set preferred locations." };
  if (job.workMode === "remote" && wantsRemote) return { score: 100, weight, reason: "Remote, which you're open to." };
  if (!job.location && !job.city && !job.country) return { score: null, weight, reason: "The listing doesn't give a location." };
  const city = lc(job.city ?? "");
  const country = lc(job.country ?? "");
  const where = lc(job.location);
  if (places.some((p) => (city && (city === p || city.includes(p) || p.includes(city))) || where.includes(p))) {
    return { score: 100, weight, reason: `${job.city ?? job.location} is one of your preferred locations.` };
  }
  if (country && places.some((p) => p === country || p.endsWith(`, ${country}`))) {
    return { score: 70, weight, reason: `In ${job.country}, a country you prefer, but not your preferred city.` };
  }
  return { score: 0, weight, reason: `${job.location || job.country} isn't among your preferred locations.` };
}

function scoreSalary(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.salary;
  const s = job.salary;
  if (profile.salaryMin === null) return { score: null, weight, reason: "You haven't set a minimum salary." };
  if (!s.disclosed || !s.period || (s.max === null && s.min === null)) return { score: null, weight, reason: "The listing doesn't disclose a salary." };
  if (profile.salaryCurrency && s.currency && profile.salaryCurrency.toUpperCase() !== s.currency.toUpperCase()) {
    return { score: null, weight, reason: `Paid in ${s.currency}, your minimum is in ${profile.salaryCurrency.toUpperCase()}; we don't convert currencies.` };
  }
  const top = s.annualMax ?? (s.max ?? s.min)! * PER_YEAR[s.period];
  const fmt = (n: number) => `${s.currency ?? ""} ${n.toLocaleString("en")}`.trim();
  if (top >= profile.salaryMin) return { score: 100, weight, reason: `Pays up to ${fmt(top)} a year, at or above your minimum.` };
  return { score: clamp((top / profile.salaryMin) * 100), weight, reason: `Pays up to ${fmt(top)} a year, below your minimum of ${fmt(profile.salaryMin)}.` };
}

function scoreWorkMode(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.workMode;
  const wants = profile.workModes.map(lc).filter(Boolean);
  if (!wants.length) return { score: null, weight, reason: "You haven't set a work-mode preference." };
  if (job.workMode === "unknown") return { score: null, weight, reason: "The listing doesn't say if it's remote, hybrid or on-site." };
  const ok = wants.includes(job.workMode);
  return { score: ok ? 100 : 0, weight, reason: `It's ${WORK_MODE_LABEL[job.workMode]}${ok ? ", which you're open to" : ", which isn't one of your preferences"}.` };
}

function scoreJobType(job: MatchableJob, profile: MatchProfile): DimensionResult {
  const weight = MATCH_WEIGHTS.jobType;
  const wants = profile.jobTypes.map(lc).filter(Boolean);
  if (!wants.length) return { score: null, weight, reason: "You haven't set a job-type preference." };
  if (job.employmentType === "unknown") return { score: null, weight, reason: "The listing doesn't state the job type." };
  const ok = wants.includes(job.employmentType);
  return { score: ok ? 100 : 0, weight, reason: `It's ${JOB_TYPE_LABEL[job.employmentType]}${ok ? ", which you want" : ", which isn't what you're looking for"}.` };
}

function recommend(overall: number | null, r: Omit<MatchResult, "overall" | "recommendation" | "excluded" | "relevance">, used: number, relevance: MatchResult["relevance"]): string {
  if (overall === null) {
    return relevance.score === null && used > 0
      ? "Can't tell if this role is relevant: the listing names no skills we recognise and you haven't set a target role."
      : "Not enough information to score this job. Complete your profile or analyse your resume so we can compare your skills.";
  }
  if (relevance.capped) return `Low relevance. ${relevance.reason} Location, pay or work mode fitting you doesn't make up for that.`;
  const limited = used < 2 ? " (based on limited information)" : "";
  const gaps = r.skills.missing.slice(0, 3);
  if (overall >= 75) return `Strong match${limited}. Worth applying${gaps.length ? `; mention any experience with ${gaps.join(", ")}` : ""}.`;
  if (overall >= 55) return `Good match${limited}.${gaps.length ? ` Tailor your resume to cover ${gaps.join(", ")}.` : " Tailor your resume to the description."}`;
  if (overall >= 35) return `Partial match${limited}. A stretch role${gaps.length ? `: you'd need to show ${gaps.join(", ")}` : ""}.`;
  return `Low match${limited}. Probably not the best use of your time unless you have relevant experience your resume doesn't show.`;
}

export function matchJob(job: MatchableJob, profile: MatchProfile): MatchResult {
  const parts = {
    skills: scoreSkills(job, profile),
    experience: scoreExperience(job, profile),
    role: scoreRole(job, profile),
    location: scoreLocation(job, profile),
    salary: scoreSalary(job, profile),
    workMode: scoreWorkMode(job, profile),
    jobType: scoreJobType(job, profile),
  };
  const dims = Object.keys(MATCH_WEIGHTS) as MatchDimension[];
  const used = dims.filter((d) => parts[d].score !== null);
  const totalWeight = used.reduce((sum, d) => sum + MATCH_WEIGHTS[d], 0);
  const weighted = totalWeight ? clamp(used.reduce((sum, d) => sum + (parts[d].score as number) * MATCH_WEIGHTS[d], 0) / totalWeight) : null;

  const relevant = [parts.skills.score, parts.role.score].filter((n): n is number => n !== null);
  const relevanceScore = relevant.length ? clamp(relevant.reduce((a, b) => a + b, 0) / relevant.length) : null;
  const overall = weighted === null || relevanceScore === null ? null : Math.min(weighted, relevanceScore + RELEVANCE_HEADROOM);
  const capped = weighted !== null && overall !== null && overall < weighted;
  const relevance = {
    score: relevanceScore,
    capped,
    reason:
      relevanceScore === null
        ? "No skills or target role to judge relevance by."
        : `Skills and role relevance is ${relevanceScore}/100${capped ? `, so the score is capped at ${overall}` : ""}.`,
  };

  return {
    overall,
    ...parts,
    excluded: dims.filter((d) => parts[d].score === null).map((d) => ({ dimension: d, reason: parts[d].reason })),
    relevance,
    recommendation: recommend(overall, parts, used.length, relevance),
  };
}

export const EMPTY_PROFILE: MatchProfile = {
  skills: [], targetRoles: [], totalExperienceYears: null, preferredLocations: [], workModes: [], jobTypes: [], salaryMin: null, salaryCurrency: null,
};
