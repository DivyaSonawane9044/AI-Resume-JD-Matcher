import type { MockReason } from "../api";

/** Every AI writing endpoint answers with the result plus where it came from (drives the "Demo data" badge). */
export type AiResponse<T> = {
  result: T;
  source: "gemini" | "mock";
  mockReason: Exclude<MockReason, "sample"> | null;
  model: string | null;
  cached: boolean;
};

export type CoverLetterTone = "formal" | "friendly" | "enthusiastic";
export type CoverLetterLength = "short" | "standard";

export type CoverLetterInput = {
  analysisId?: string;
  resumeText?: string;
  jobDescription?: string;
  company?: string;
  role?: string;
  tone: CoverLetterTone;
  length: CoverLetterLength;
};

export type Letter = { greeting: string; paragraphs: string[]; closing: string; signature: string };

export type LetterReviewNote = { paragraph: number; sentence: string; notes: string[] };

export type CoverLetterResult = { letter: Letter; highlights: string[]; needsReview: LetterReviewNote[] };

export type LinkedinInput = { headline: string; about: string; targetRole: string; skills: string[] };

export type LinkedinResult = { headlines: string[]; about: string; suggestedSkills: string[]; tips: string[] };

export type WorkMode = "onsite" | "hybrid" | "remote";

/** Money is annual, in rupees. */
export type OfferInput = {
  company: string;
  role: string;
  ctcAnnual: number;
  fixed: number;
  variable?: number;
  joiningBonus?: number;
  location: string;
  workMode: WorkMode;
  noticeOrStart?: string;
  growthNotes?: string;
  benefits?: string;
};

export type OfferNumbers = {
  company: string;
  ctcAnnual: number;
  fixed: number;
  variable: number;
  joiningBonus: number;
  nonCashAnnual: number;
  fixedSharePct: number;
  employeePfAnnual: number;
  professionalTaxAnnual: number;
  taxOnFixedAnnual: number;
  taxFirstYear: number;
  monthlyInHand: number;
  firstYearCash: number;
};

export type ComparisonRow = {
  key: keyof OfferNumbers;
  label: string;
  format: "inr" | "percent";
  values: number[];
  better: "higher" | "lower" | null;
  bestIndices: number[];
};

export type OfferSummary = {
  verdict: string;
  prosCons: { company: string; pros: string[]; cons: string[] }[];
  questionsToAskHR: string[];
};

export type OfferComparison = {
  numbers: OfferNumbers[];
  rows: ComparisonRow[];
  disclaimer: string;
  summary: OfferSummary;
};
