import type { Salary } from "./types.js";

/**
 * Quality signals for a listing. Pure and deterministic. Each flag is a WARNING with the
 * evidence that triggered it, for the candidate to judge; none of them is a verdict.
 */

export type RiskSeverity = "info" | "low" | "medium" | "high";
export type RiskCode =
  | "application_fee"
  | "insecure_apply_url"
  | "apply_domain_mismatch"
  | "implausible_salary"
  | "personal_email"
  | "duplicate_listing"
  | "stale_listing"
  | "expired_listing";
export type RiskFlag = { code: RiskCode; severity: RiskSeverity; evidence: string };

/** Hosts of the job boards and ATSs we read from, plus common ATSs that companies use to take applications. */
export const TRUSTED_APPLY_HOSTS = [
  "greenhouse.io", "lever.co", "ashbyhq.com", "remotive.com", "arbeitnow.com", "adzuna.com", "adzuna.in", "adzuna.co.uk",
  "myworkdayjobs.com", "workday.com", "smartrecruiters.com", "workable.com", "recruitee.com", "bamboohr.com", "breezy.hr",
  "jobvite.com", "icims.com", "taleo.net", "successfactors.com", "personio.de", "personio.com", "teamtailor.com", "join.com",
  "rippling.com", "dover.com", "wellfound.com",
];

const PERSONAL_EMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "yahoo.co.uk", "ymail.com", "hotmail.com", "outlook.com", "live.com",
  "msn.com", "aol.com", "icloud.com", "me.com", "mail.com", "gmx.com", "gmx.de", "web.de", "protonmail.com", "proton.me",
  "rediffmail.com", "zoho.com", "yandex.com", "qq.com", "163.com",
];

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
};
const hostMatches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function snippet(text: string, index: number, length: number, pad = 60): string {
  const start = Math.max(0, index - pad);
  const end = Math.min(text.length, index + length + pad);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ").trim()}${end < text.length ? "…" : ""}`;
}

const FEE_RE =
  /\b(?:(?:application|registration|processing|training|onboarding|joining|security|placement|interview)\s+(?:fee|fees|charge|charges|deposit)|pay\s+(?:a|an|the)?\s*(?:small\s+|one[- ]time\s+|refundable\s+)?(?:fee|deposit)|refundable\s+deposit)\b/gi;
const NEGATION_RE = /\b(no|never|not|don't|do not|without|free of|zero|won't|will not|nor)\b[^.]{0,40}$/i;
/** The employer paying ("we reimburse training fees", "learning budget covers course fees") is a benefit, not a request. */
const EMPLOYER_PAYS_RE = /\b(reimburs\w*|cover(s|ed)?|pay(s)? for|paid (for|by)|sponsor\w*|budget|stipend|allowance|waive[ds]?)\b[^.]{0,40}$/i;

/** Asking candidates for money is the classic sign of a bad listing. Negated mentions ("we never charge a fee") don't count. */
export function findApplicationFee(description: string): RiskFlag | null {
  for (const m of description.matchAll(FEE_RE)) {
    const before = description.slice(Math.max(0, m.index - 50), m.index);
    if (NEGATION_RE.test(before) || EMPLOYER_PAYS_RE.test(before)) continue;
    return { code: "application_fee", severity: "high", evidence: snippet(description, m.index, m[0].length) };
  }
  return null;
}

export function findPersonalEmails(description: string): RiskFlag | null {
  const emails = [...description.matchAll(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})/gi)]
    .filter((m) => PERSONAL_EMAIL_DOMAINS.includes(m[1]!.toLowerCase()))
    .map((m) => m[0]);
  if (!emails.length) return null;
  return {
    code: "personal_email",
    severity: "medium",
    evidence: `Asks candidates to contact a personal email address: ${[...new Set(emails)].slice(0, 3).join(", ")}`,
  };
}

export function checkApplyUrl(applyUrl: string, companyDomain: string | null): RiskFlag[] {
  const flags: RiskFlag[] = [];
  if (!/^https:\/\//i.test(applyUrl)) {
    flags.push({ code: "insecure_apply_url", severity: "medium", evidence: `The apply link isn't HTTPS: ${applyUrl.slice(0, 120)}` });
  }
  const host = hostOf(applyUrl);
  if (!host) return flags;
  // Only checkable when we know the company's own domain.
  if (companyDomain) {
    const domain = companyDomain.toLowerCase().replace(/^www\./, "");
    const ok = hostMatches(host, domain) || TRUSTED_APPLY_HOSTS.some((h) => hostMatches(host, h));
    if (!ok) {
      flags.push({
        code: "apply_domain_mismatch",
        severity: "low",
        evidence: `The apply link goes to ${host}, which is neither ${domain} nor a known job board`,
      });
    }
  }
  return flags;
}

/** Plausible annual bounds per currency (full-time base pay). Outside them, the figure is probably a typo or bait. */
const ANNUAL_BOUNDS: Record<string, [number, number]> = {
  USD: [8_000, 2_000_000], EUR: [6_000, 1_500_000], GBP: [6_000, 1_500_000], CAD: [10_000, 2_000_000], AUD: [10_000, 2_000_000],
  CHF: [10_000, 2_000_000], SGD: [10_000, 2_000_000], INR: [60_000, 50_000_000], NZD: [10_000, 1_500_000],
};
const PER_YEAR = { year: 1, month: 12, week: 52, day: 260, hour: 2080 } as const;

export function checkSalary(salary: Salary): RiskFlag | null {
  if (!salary.disclosed || !salary.currency || !salary.period) return null;
  const { min, max, currency, period } = salary;
  if (min !== null && max !== null && min > max) {
    return { code: "implausible_salary", severity: "medium", evidence: `Minimum (${min}) is above maximum (${max})` };
  }
  if (min !== null && max !== null && min > 0 && max / min > 5) {
    return { code: "implausible_salary", severity: "low", evidence: `Very wide range: ${currency} ${min.toLocaleString("en")}–${max.toLocaleString("en")}` };
  }
  const bounds = ANNUAL_BOUNDS[currency];
  if (!bounds) return null;
  const annualMax = (max ?? min ?? 0) * PER_YEAR[period];
  const annualMin = (min ?? max ?? 0) * PER_YEAR[period];
  // Hourly and part-time pay can legitimately be low per year, so only the upper bound applies to them.
  if (annualMax > bounds[1]) {
    return { code: "implausible_salary", severity: "medium", evidence: `${currency} ${(max ?? min)!.toLocaleString("en")} per ${period} is unusually high` };
  }
  if (period === "year" && annualMin > 0 && annualMin < bounds[0]) {
    return { code: "implausible_salary", severity: "low", evidence: `${currency} ${annualMin.toLocaleString("en")} per year is unusually low for a salaried role` };
  }
  return null;
}

/** Checks on the listing's own content. Run at ingest and stored with the listing. */
export function assessContentRisk(job: { description: string; applyUrl: string; company: { domain: string | null }; salary: Salary }): RiskFlag[] {
  return [findApplicationFee(job.description), findPersonalEmails(job.description), ...checkApplyUrl(job.applyUrl, job.company.domain), checkSalary(job.salary)].filter(
    (f): f is RiskFlag => f !== null,
  );
}

/** Checks that depend on time and on other listings. Run when a listing is read. */
export function assessStatusRisk(
  job: { status: string; lastVerifiedAt: Date | string; duplicateOf?: unknown; expiredAt?: Date | string | null },
  now = new Date(),
): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const days = Math.floor((now.getTime() - new Date(job.lastVerifiedAt).getTime()) / 86_400_000);
  if (job.status === "expired") {
    flags.push({ code: "expired_listing", severity: "medium", evidence: "The source no longer lists this job. It has probably been filled or closed." });
  } else if (job.status === "stale") {
    flags.push({ code: "stale_listing", severity: "low", evidence: `Not confirmed by its source for ${days} day${days === 1 ? "" : "s"}. It may be closed.` });
  }
  if (job.duplicateOf) {
    flags.push({ code: "duplicate_listing", severity: "info", evidence: "The same opening is also listed elsewhere; we show the most complete copy." });
  }
  return flags;
}

export function allRiskFlags(stored: RiskFlag[], job: Parameters<typeof assessStatusRisk>[0], now = new Date()): RiskFlag[] {
  return [...stored, ...assessStatusRisk(job, now)];
}
