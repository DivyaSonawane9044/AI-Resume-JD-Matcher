import type { ComparisonRow, OfferInput, WorkMode } from "../../types/career/writing";

/** Form state: money is typed in lakhs per year (how offers are usually quoted in India). */
export type OfferDraft = {
  company: string;
  role: string;
  ctc: string;
  fixed: string;
  variable: string;
  joiningBonus: string;
  location: string;
  workMode: WorkMode;
  noticeOrStart: string;
  growthNotes: string;
  benefits: string;
};

export type OfferField = keyof OfferDraft;
export type OfferErrors = Partial<Record<OfferField, string>>;

export const LAKH = 100_000;
export const MIN_OFFERS = 2;
export const MAX_OFFERS = 3;

export const WORK_MODE_LABELS: Record<WorkMode, string> = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" };

export const emptyOffer = (): OfferDraft => ({
  company: "",
  role: "",
  ctc: "",
  fixed: "",
  variable: "",
  joiningBonus: "",
  location: "",
  workMode: "hybrid",
  noticeOrStart: "",
  growthNotes: "",
  benefits: "",
});

export const SAMPLE_OFFERS: OfferDraft[] = [
  { ...emptyOffer(), company: "Nimbus Analytics", role: "Frontend Engineer", ctc: "22", fixed: "19", variable: "2", joiningBonus: "1", location: "Bengaluru", workMode: "hybrid", noticeOrStart: "Join in 30 days", growthNotes: "Owns the dashboard product; manager mentioned a lead role in a year." },
  { ...emptyOffer(), company: "BrightCart", role: "Senior Software Engineer", ctc: "24", fixed: "18", variable: "4.5", location: "Pune", workMode: "onsite", noticeOrStart: "Immediate", benefits: "Health cover for parents" },
];

/** Parses "18", "18.5" or "18,50" style input. Empty → null. */
export function parseLakhs(value: string): number | null {
  const v = value.trim().replace(/,/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** Pure: mirrors the API's rules so most mistakes are caught before a request. */
export function validateOfferDraft(d: OfferDraft): OfferErrors {
  const e: OfferErrors = {};
  if (!d.company.trim()) e.company = "Company is required.";
  if (!d.role.trim()) e.role = "Role is required.";
  if (!d.location.trim()) e.location = "Location is required.";

  const ctc = parseLakhs(d.ctc);
  const fixed = parseLakhs(d.fixed);
  const variable = parseLakhs(d.variable) ?? 0;
  const bonus = parseLakhs(d.joiningBonus) ?? 0;

  if (ctc === null) e.ctc = "CTC is required.";
  else if (Number.isNaN(ctc) || ctc <= 0) e.ctc = "Enter the CTC in lakhs, e.g. 18.5.";
  else if (ctc > 1000) e.ctc = "That looks too large: enter lakhs, not rupees.";

  if (fixed === null) e.fixed = "Fixed pay is required.";
  else if (Number.isNaN(fixed) || fixed <= 0) e.fixed = "Enter fixed pay in lakhs, e.g. 15.";
  else if (ctc && !Number.isNaN(ctc) && fixed > ctc) e.fixed = "Fixed pay can't be more than the CTC.";

  if (Number.isNaN(variable) || variable < 0) e.variable = "Enter a number (0 if none).";
  else if (!e.fixed && !e.ctc && ctc && fixed && fixed + variable > ctc + 1e-9) e.variable = "Fixed + variable is more than the CTC.";
  if (Number.isNaN(bonus) || bonus < 0) e.joiningBonus = "Enter a number (0 if none).";
  return e;
}

export const toOfferInput = (d: OfferDraft): OfferInput => ({
  company: d.company.trim(),
  role: d.role.trim(),
  ctcAnnual: Math.round((parseLakhs(d.ctc) ?? 0) * LAKH),
  fixed: Math.round((parseLakhs(d.fixed) ?? 0) * LAKH),
  variable: Math.round((parseLakhs(d.variable) ?? 0) * LAKH),
  joiningBonus: Math.round((parseLakhs(d.joiningBonus) ?? 0) * LAKH),
  location: d.location.trim(),
  workMode: d.workMode,
  noticeOrStart: d.noticeOrStart.trim(),
  growthNotes: d.growthNotes.trim(),
  benefits: d.benefits.trim(),
});

/** Maps API field paths (ctcAnnual, fixed…) back to form fields. */
export const API_FIELD_TO_DRAFT: Record<string, OfferField> = {
  company: "company",
  role: "role",
  ctcAnnual: "ctc",
  fixed: "fixed",
  variable: "variable",
  joiningBonus: "joiningBonus",
  location: "location",
  workMode: "workMode",
  noticeOrStart: "noticeOrStart",
  growthNotes: "growthNotes",
  benefits: "benefits",
};

export const formatInr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function formatRowValue(row: Pick<ComparisonRow, "format">, value: number) {
  return row.format === "percent" ? `${value}%` : formatInr(value);
}
