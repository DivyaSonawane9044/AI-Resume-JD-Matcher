/** Mirrors backend/src/services/career/jobInsights.ts. Keep in sync. */

export type FreshnessLabel = "Fresh" | "Recent" | "Older posting" | "Check before applying";
export type CautionLevel = "low" | "medium" | "high";

export type Freshness = {
  label: FreshnessLabel;
  ageDays: number | null;
  /** How many things are worth double-checking before applying. Not a judgement of the employer. */
  caution: CautionLevel;
  reasons: string[];
  warnings: string[];
  summary: string;
};

export type OutlookLabel = "Strong fit" | "Worth a try" | "Long shot";

export type OutlookFactor = { name: "Profile match" | "Posting freshness" | "Your reply rate"; score: number; weight: number };

export type ApplicationOutlook = {
  score: number;
  label: OutlookLabel;
  reasons: string[];
  factors: OutlookFactor[];
  note: string;
};

export type SalaryInsights = { count: number; p25: number; median: number; p75: number; min: number; max: number };
