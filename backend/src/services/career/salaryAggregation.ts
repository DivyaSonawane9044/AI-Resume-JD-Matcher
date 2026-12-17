/**
 * Salary insights over real job listings. Pure functions: the controller loads listings that
 * DISCLOSE a salary and passes them here. Nothing is estimated beyond what listings state:
 *
 *  - every salary is annualised from the listed range's midpoint (annualSalary in jobInsights.ts)
 *  - currencies are never converted: listings are grouped per currency and the most common one is reported
 *  - outliers are removed by salaryInsights() (1.5 × IQR), and stats need at least 3 listings
 *  - company medians need at least 2 listings from that company
 */
import { annualSalary, percentile, salaryInsights, type JobLike } from "./jobInsights.js";

export type SalaryListing = {
  title: string;
  company: string;
  currency: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: JobLike["salaryPeriod"];
  experienceMin: number | null;
};

export type ExperienceGroup = { band: string; count: number; p25: number; median: number; p75: number };
export type CompanySalary = { company: string; median: number; count: number };

export type SalaryReport = {
  /** The currency every figure is in (the one most listings use). Null when nothing usable was found. */
  currency: string | null;
  /** Listings used for the figures (after outliers were removed). */
  count: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
  min: number | null;
  max: number | null;
  /** Only bands with 3+ listings. */
  byExperience: ExperienceGroup[];
  /** Companies with 2+ listings, highest median first (max 10). */
  topCompanies: CompanySalary[];
  /** Listings in other currencies, left out of the figures. */
  otherCurrencies: { currency: string; count: number }[];
  /** "Estimate from N listings that disclose salary." */
  sampleSize: string;
  /** Set when other currencies were left out. */
  currencyNote: string | null;
};

export const MIN_LISTINGS = 3;
export const MIN_COMPANY_LISTINGS = 2;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const toJobLike = (l: SalaryListing): JobLike => ({
  title: l.title,
  company: l.company,
  salaryMin: l.salaryMin,
  salaryMax: l.salaryMax,
  salaryPeriod: l.salaryPeriod,
});

/** Listings with a currency and a usable salary, grouped by upper-case currency code. */
export function groupByCurrency(listings: SalaryListing[]): Map<string, SalaryListing[]> {
  const groups = new Map<string, SalaryListing[]>();
  for (const l of listings) {
    const currency = l.currency?.trim().toUpperCase();
    if (!currency || annualSalary(toJobLike(l)) === null) continue;
    groups.set(currency, [...(groups.get(currency) ?? []), l]);
  }
  return groups;
}

/** The currency with the most listings (ties: alphabetical, so the answer is stable). */
export function dominantCurrency(groups: Map<string, SalaryListing[]>): string | null {
  let best: string | null = null;
  for (const [currency, list] of groups) {
    const bestCount = best ? groups.get(best)!.length : -1;
    if (list.length > bestCount || (list.length === bestCount && best !== null && currency < best)) best = currency;
  }
  return best;
}

/** Experience band from the listing's stated minimum. Null when the listing doesn't state it. */
export function experienceBand(min: number | null): string | null {
  if (min === null || !Number.isFinite(min) || min < 0) return null;
  if (min <= 1) return "0–1 yrs";
  if (min <= 3) return "2–3 yrs";
  if (min <= 6) return "4–6 yrs";
  return "7+ yrs";
}
const BAND_ORDER = ["0–1 yrs", "2–3 yrs", "4–6 yrs", "7+ yrs"];

export function groupByExperience(listings: SalaryListing[]): ExperienceGroup[] {
  const groups = new Map<string, SalaryListing[]>();
  for (const l of listings) {
    const band = experienceBand(l.experienceMin);
    if (band) groups.set(band, [...(groups.get(band) ?? []), l]);
  }
  const out: ExperienceGroup[] = [];
  for (const band of BAND_ORDER) {
    const stats = salaryInsights((groups.get(band) ?? []).map(toJobLike));
    if (stats) out.push({ band, count: stats.count, p25: stats.p25, median: stats.median, p75: stats.p75 });
  }
  return out;
}

/** Median annual salary per company, for companies with at least `min` listings. */
export function companyMedians(listings: SalaryListing[], min = MIN_COMPANY_LISTINGS, limit = 10): CompanySalary[] {
  const byCompany = new Map<string, { name: string; values: number[] }>();
  for (const l of listings) {
    const value = annualSalary(toJobLike(l));
    const name = l.company.trim();
    if (value === null || !name) continue;
    const key = name.toLowerCase();
    const entry = byCompany.get(key) ?? { name, values: [] };
    entry.values.push(value);
    byCompany.set(key, entry);
  }
  return [...byCompany.values()]
    .filter((c) => c.values.length >= min)
    .map((c) => ({ company: c.name, count: c.values.length, median: Math.round(percentile([...c.values].sort((a, b) => a - b), 0.5)) }))
    .sort((a, b) => b.median - a.median || b.count - a.count || a.company.localeCompare(b.company))
    .slice(0, limit);
}

/** The full report for one search. */
export function aggregateSalaries(listings: SalaryListing[]): SalaryReport {
  const groups = groupByCurrency(listings);
  const currency = dominantCurrency(groups);
  const main = currency ? groups.get(currency)! : [];
  const otherCurrencies = [...groups.entries()]
    .filter(([c]) => c !== currency)
    .map(([c, list]) => ({ currency: c, count: list.length }))
    .sort((a, b) => b.count - a.count || a.currency.localeCompare(b.currency));

  const stats = salaryInsights(main.map(toJobLike));
  const count = stats?.count ?? main.length;

  const sampleSize = stats
    ? `Estimate from ${plural(stats.count, "listing")} that disclose salary${main.length > stats.count ? ` (${main.length - stats.count} unusually high or low left out)` : ""}. Yearly pay, midpoint of each listed range.`
    : main.length
      ? `Only ${plural(main.length, "listing")} disclose${main.length === 1 ? "s" : ""} salary here, which is too few for an estimate (we need ${MIN_LISTINGS}).`
      : "None of the matching listings disclose a salary, so there's nothing to estimate from.";

  const currencyNote = otherCurrencies.length
    ? `Figures are in ${currency}. ${otherCurrencies.map((o) => `${plural(o.count, "listing")} in ${o.currency}`).join(", ")} ${otherCurrencies.length === 1 && otherCurrencies[0]!.count === 1 ? "was" : "were"} left out rather than converted with a guessed exchange rate.`
    : null;

  return {
    currency,
    count,
    p25: stats?.p25 ?? null,
    median: stats?.median ?? null,
    p75: stats?.p75 ?? null,
    min: stats?.min ?? null,
    max: stats?.max ?? null,
    byExperience: stats ? groupByExperience(main) : [],
    topCompanies: stats ? companyMedians(main) : [],
    otherCurrencies,
    sampleSize,
    currencyNote,
  };
}
