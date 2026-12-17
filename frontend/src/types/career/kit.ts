/** Mirrors backend controllers/career/insights.controller.ts and services/career/{salaryAggregation,companyBoards,kit.service}.ts. */
import type { Freshness } from "./insights";
import type { Application } from "./application";
import type { AiResponse, CoverLetterResult } from "./writing";
import type { InterviewQuestion } from "./interview";

export const EXPERIENCE_BANDS = ["fresher", "0-1", "1-2", "2-3", "3-5", "5+"] as const;
export type ExperienceBand = (typeof EXPERIENCE_BANDS)[number];

export type SalaryQuery = { q?: string; city?: string; country?: string; experience?: ExperienceBand };

export type SalaryReport = {
  query: SalaryQuery;
  /** Visible listings matching the search, with or without salary. */
  matchedListings: number;
  /** Of those, how many disclose a salary (any currency). */
  disclosedListings: number;
  currency: string | null;
  count: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
  min: number | null;
  max: number | null;
  byExperience: { band: string; count: number; p25: number; median: number; p75: number }[];
  topCompanies: { company: string; median: number; count: number }[];
  otherCurrencies: { currency: string; count: number }[];
  sampleSize: string;
  currencyNote: string | null;
};

export type CompanyJob = {
  id: string;
  title: string;
  location: string;
  postedAt: string | null;
  applyUrl: string;
  originalUrl: string;
  matches: boolean;
};

export type CompanyGroup = {
  company: string;
  domain: string | null;
  logoUrl: string | null;
  source: string;
  openings: number;
  matchingOpenings: number;
  careersUrl: string | null;
  latestPostedAt: string | null;
  jobs: CompanyJob[];
};

export type CompaniesResponse = {
  basis: "query" | "profile" | "none";
  terms: { titlePhrases: string[]; skills: string[] };
  totalCompanies: number;
  totalOpenings: number;
  companies: CompanyGroup[];
};

export type KitInput = {
  jobId?: string;
  jobDescription?: string;
  company?: string;
  role?: string;
  analysisId?: string;
  resumeText?: string;
  saveToTracker?: boolean;
};

type Part<T> = Omit<AiResponse<T>, "result"> & { result: T };

export type OutreachReview = { part: "connectionNote" | "coldEmail"; sentence: string; notes: string[] };
export type OutreachResult = { connectionNote: string; coldEmail: { subject: string; body: string }; needsReview: OutreachReview[] };

export type FitSummary = { coverage: number; required: number; matched: string[]; missing: string[]; note: string };

export type KitQuestion = Omit<InterviewQuestion, "id">;

export type ApplicationKit = {
  job: { title: string; company: string };
  jobId: string | null;
  fit: FitSummary;
  freshness: Freshness | null;
  coverLetter: Part<CoverLetterResult>;
  interview: Part<{ questions: KitQuestion[] }>;
  outreach: Part<OutreachResult>;
  tracker: { application: Application; created: boolean } | null;
};
