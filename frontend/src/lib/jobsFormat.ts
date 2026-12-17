import type { EmploymentType, Job, WorkMode } from "../types/jobs";

export const WORK_MODE_LABEL: Record<WorkMode, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", unknown: "Work mode not stated" };
export const EMPLOYMENT_LABEL: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  temporary: "Temporary",
  unknown: "",
};
const PERIOD_LABEL = { year: "yr", month: "mo", week: "wk", day: "day", hour: "hr" } as const;

function compact(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
      style: "currency",
      currency,
      notation: n >= 10_000 ? "compact" : "standard",
      maximumFractionDigits: n >= 10_000 ? 1 : 0,
    }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString()}`;
  }
}

/** "$170K – $200K / yr". Null when the listing doesn't disclose pay: never estimated. */
export function formatSalary(s: Job["salary"]): string | null {
  if (!s.disclosed || !s.currency || (s.min === null && s.max === null)) return null;
  const lo = s.min ?? s.max!;
  const hi = s.max ?? s.min!;
  const range = lo === hi ? compact(lo, s.currency) : `${compact(lo, s.currency)} – ${compact(hi, s.currency)}`;
  return s.period ? `${range} / ${PERIOD_LABEL[s.period]}` : range;
}

/** "3–5 yrs" / "3+ yrs". Null when the listing doesn't state experience. */
export function formatExperience(min: number | null, max: number | null): string | null {
  if (min === null) return null;
  if (max === null) return `${min}+ yrs`;
  return min === max ? `${min} yrs` : `${min}–${max} yrs`;
}

/** "3 hours ago", "yesterday", "5 days ago". */
export function timeAgo(iso: string | null, now = Date.now()): string | null {
  if (!iso) return null;
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} month${mo === 1 ? "" : "s"} ago`;
  const y = Math.floor(d / 365);
  return `${y} year${y === 1 ? "" : "s"} ago`;
}

export const DIMENSION_LABEL = {
  skills: "Skills",
  experience: "Experience",
  role: "Role",
  location: "Location",
  salary: "Salary",
  workMode: "Work mode",
  jobType: "Job type",
} as const;

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter((w) => /^[A-Za-z0-9]/.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}
