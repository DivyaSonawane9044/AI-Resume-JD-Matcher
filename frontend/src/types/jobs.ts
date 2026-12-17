import type { ApplicationOutlook, Freshness } from "./career/insights";
/** Mirrors the /api/jobs responses (backend/src/controllers/jobs.controller.ts). */

export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";
export type EmploymentType = "full_time" | "part_time" | "contract" | "internship" | "temporary" | "unknown";
export type JobCategory = "Software" | "Full Stack" | "Frontend" | "Backend" | "Java" | "Data Analyst" | "QA" | "UI/UX" | "Other";
export type JobSourceId = "greenhouse" | "lever" | "ashby" | "remotive" | "arbeitnow" | "adzuna" | "jsearch" | "serpapi";
export type JobStatus = "active" | "expired" | "stale";
export type SalaryPeriod = "year" | "month" | "week" | "day" | "hour";
export type JobSort = "best_match" | "latest" | "salary";
export type ExperienceBand = "fresher" | "0-1" | "1-2" | "2-3" | "3-5" | "5+";
export type PostedWithin = "1" | "3" | "7" | "30";

export type MatchDimension = "skills" | "experience" | "role" | "location" | "salary" | "workMode" | "jobType";
export type DimensionResult = { score: number | null; weight: number; reason: string };
export type JobMatch = {
  overall: number | null;
  skills: DimensionResult & { matched: string[]; missing: string[] };
  experience: DimensionResult;
  role: DimensionResult;
  location: DimensionResult;
  salary: DimensionResult;
  workMode: DimensionResult;
  jobType: DimensionResult;
  excluded: { dimension: MatchDimension; reason: string }[];
  /** Skills/role relevance; the overall score can't exceed it by more than 25 points. */
  relevance?: { score: number | null; capped: boolean; reason: string };
  recommendation: string;
};

export type RiskFlag = {
  code: "application_fee" | "insecure_apply_url" | "apply_domain_mismatch" | "implausible_salary" | "personal_email" | "duplicate_listing" | "stale_listing" | "expired_listing";
  severity: "info" | "low" | "medium" | "high";
  evidence: string;
};

export type Job = {
  id: string;
  source: JobSourceId;
  sourceName: string;
  attribution: { name: string; url: string };
  originalUrl: string;
  applyUrl: string;
  company: { name: string; domain: string | null; logoUrl: string | null };
  title: string;
  location: string;
  country: string | null;
  city: string | null;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceMin: number | null;
  experienceMax: number | null;
  salary: { min: number | null; max: number | null; currency: string | null; period: SalaryPeriod | null; disclosed: boolean };
  skills: string[];
  category: JobCategory;
  postedAt: string | null;
  deadline: string | null;
  fetchedAt: string;
  lastVerifiedAt: string;
  status: JobStatus;
  duplicateOf: string | null;
  match: JobMatch;
  riskFlags: RiskFlag[];
  /** Posting age and quality cues ("Check before applying" with evidence). Computed by the API. */
  freshness?: Freshness;
  /** Fit estimate from match, freshness and the user's own reply rate; null when there's no match score. */
  outlook?: ApplicationOutlook | null;
  description?: string;
};

export type MatchProfileSummary = {
  hasData: boolean;
  /** Where the match data came from: the user's profile (with gaps filled from their latest analysis), the analysis alone, or nothing yet. */
  source: "profile" | "analysis" | "none";
  skills: string[];
  targetRoles: string[];
  weights: Record<MatchDimension, number>;
};

export type JobListResponse = {
  jobs: Job[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sort: JobSort;
  rankedFrom?: number;
  profile: MatchProfileSummary;
  sourcesHaveRun: boolean;
  lastRefreshedAt: string | null;
};

export type FacetBucket = { value: string; count: number; label?: string };
export type JobFacets = {
  total: number;
  country: FacetBucket[];
  workMode: FacetBucket[];
  employmentType: FacetBucket[];
  category: FacetBucket[];
  source: FacetBucket[];
  currency: FacetBucket[];
  skills: FacetBucket[];
  withSalary: number;
  withExperience: number;
  sourcesHaveRun: boolean;
  lastRefreshedAt: string | null;
};

export type JobDetailResponse = {
  job: Job & { description: string };
  profile: MatchProfileSummary;
  moreFromCompany: { id: string; title: string; location: string; workMode: WorkMode; employmentType: EmploymentType; category: JobCategory; postedAt: string | null }[];
};

export type JobFilters = {
  q?: string;
  country?: string;
  city?: string;
  workMode?: WorkMode[];
  employmentType?: EmploymentType[];
  category?: JobCategory[];
  experience?: ExperienceBand;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  disclosedOnly?: boolean;
  postedWithin?: PostedWithin;
  source?: JobSourceId[];
  skills?: string[];
  sort?: JobSort;
};

export type SavedSearch = { id: string; name: string; filters: JobFilters; createdAt: string };
