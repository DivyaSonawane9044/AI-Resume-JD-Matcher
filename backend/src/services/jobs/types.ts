/**
 * Shared types for job discovery. Every listing comes from a real, public source
 * (an ATS job board API or a job board that publishes an API) and keeps its
 * attribution and original URL. Nothing here is generated.
 */

export const WORK_MODES = ["remote", "hybrid", "onsite", "unknown"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "internship", "temporary", "unknown"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const JOB_CATEGORIES = ["Software", "Full Stack", "Frontend", "Backend", "Java", "Data Analyst", "QA", "UI/UX", "Other"] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const JOB_STATUSES = ["active", "expired", "stale"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const SALARY_PERIODS = ["year", "month", "week", "day", "hour"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

/** Provider ids. A provider can have many feeds (one per company board). */
export const SOURCE_IDS = ["greenhouse", "lever", "ashby", "remotive", "arbeitnow", "adzuna", "jsearch", "serpapi"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export const SOURCE_INFO: Record<SourceId, { name: string; url: string }> = {
  greenhouse: { name: "Greenhouse", url: "https://www.greenhouse.com" },
  lever: { name: "Lever", url: "https://www.lever.co" },
  ashby: { name: "Ashby", url: "https://www.ashbyhq.com" },
  remotive: { name: "Remotive", url: "https://remotive.com" },
  arbeitnow: { name: "Arbeitnow", url: "https://www.arbeitnow.com" },
  adzuna: { name: "Adzuna", url: "https://www.adzuna.com" },
  jsearch: { name: "Google for Jobs (JSearch)", url: "https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch" },
  serpapi: { name: "Google for Jobs (SerpApi)", url: "https://serpapi.com/google-jobs-api" },
};

export type Salary = {
  min: number | null;
  max: number | null;
  currency: string | null;
  period: SalaryPeriod | null;
  /** True only when the listing itself states a figure (never estimated or predicted). */
  disclosed: boolean;
};

export type NormalizedJob = {
  source: SourceId;
  sourceJobId: string;
  originalUrl: string;
  applyUrl: string;
  /** Who to credit and link back to (the board, or the company's own careers page via its ATS). */
  attribution: { name: string; url: string };
  company: { name: string; domain: string | null; logoUrl: string | null };
  title: string;
  location: string;
  country: string | null;
  city: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceMin: number | null;
  experienceMax: number | null;
  salary: Salary;
  skills: string[];
  description: string;
  category: JobCategory;
  postedAt: Date | null;
  deadline: Date | null;
};

/** One fetchable feed: a provider, or one company board on a provider. */
export interface JobSource {
  /** Feed id, e.g. "remotive" or "greenhouse:stripe". Listings missing from this feed's latest successful fetch expire. */
  id: string;
  /** Provider id: the attribution and the `source` filter. */
  source: SourceId;
  name: string;
  refreshIntervalMinutes: number;
  /** Hard floor between fetches, honoured even by a forced refresh (Remotive asks for at most every 6h). */
  minIntervalMinutes?: number;
  /**
   * Board feeds list every open job, so a listing missing from a successful fetch has closed (default true).
   * Search APIs (Adzuna, JSearch, SerpApi) return a rotating sample, so absence proves nothing: set false,
   * and their listings expire only after SEARCH_RETENTION_DAYS without being seen again.
   */
  expiresOnAbsence?: boolean;
  fetch(): Promise<NormalizedJob[]>;
}

/** How long a search-API listing stays listed without reappearing in results (it shows as stale after JOBS_STALE_DAYS). */
export const SEARCH_RETENTION_DAYS = 14;
