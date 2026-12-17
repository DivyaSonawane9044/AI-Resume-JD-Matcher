import type { EmploymentType, ExperienceBand, JobCategory, JobFilters, JobSort, JobSourceId, PostedWithin, WorkMode } from "../types/jobs";

/**
 * Explore Jobs filters <-> URL search params. The URL is the single source of truth, so a
 * filtered view can be bookmarked, shared, and survives a reload or the back button.
 * Arrays are repeated keys: ?workMode=remote&workMode=hybrid
 */

export const WORK_MODE_OPTIONS: { value: WorkMode; label: string }[] = [
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];
export const EMPLOYMENT_OPTIONS: { value: EmploymentType; label: string }[] = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
  { value: "temporary", label: "Temporary" },
];
export const CATEGORY_OPTIONS: JobCategory[] = ["Software", "Full Stack", "Frontend", "Backend", "Java", "Data Analyst", "QA", "UI/UX", "Other"];
export const EXPERIENCE_OPTIONS: { value: ExperienceBand; label: string }[] = [
  { value: "fresher", label: "Fresher" },
  { value: "0-1", label: "0–1 years" },
  { value: "1-2", label: "1–2 years" },
  { value: "2-3", label: "2–3 years" },
  { value: "3-5", label: "3–5 years" },
  { value: "5+", label: "5+ years" },
];
export const POSTED_OPTIONS: { value: PostedWithin; label: string }[] = [
  { value: "1", label: "Last 24 hours" },
  { value: "3", label: "Last 3 days" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
];
export const SOURCE_OPTIONS: { value: JobSourceId; label: string }[] = [
  { value: "greenhouse", label: "Greenhouse" },
  { value: "lever", label: "Lever" },
  { value: "ashby", label: "Ashby" },
  { value: "remotive", label: "Remotive" },
  { value: "arbeitnow", label: "Arbeitnow" },
  { value: "adzuna", label: "Adzuna" },
  { value: "jsearch", label: "Google for Jobs (JSearch)" },
  { value: "serpapi", label: "Google for Jobs (SerpApi)" },
];
export const SORT_OPTIONS: { value: JobSort; label: string }[] = [
  { value: "best_match", label: "Best match" },
  { value: "latest", label: "Latest" },
  { value: "salary", label: "Highest salary" },
];

const ARRAY_KEYS = ["workMode", "employmentType", "category", "source", "skills"] as const;
const pick = <T extends string>(values: string[], allowed: readonly T[]) => values.filter((v): v is T => (allowed as readonly string[]).includes(v));

function num(v: string | null): number | undefined {
  if (v === null || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Reads filters from the URL, dropping anything invalid instead of failing. */
export function parseJobFilters(params: URLSearchParams): JobFilters {
  const all = (k: string) => params.getAll(k).flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
  const one = (k: string) => params.get(k)?.trim() || undefined;
  const f: JobFilters = {
    q: one("q"),
    country: one("country"),
    city: one("city"),
    workMode: pick(all("workMode"), WORK_MODE_OPTIONS.map((o) => o.value)),
    employmentType: pick(all("employmentType"), EMPLOYMENT_OPTIONS.map((o) => o.value)),
    category: pick(all("category"), CATEGORY_OPTIONS),
    experience: pick([one("experience") ?? ""], EXPERIENCE_OPTIONS.map((o) => o.value))[0],
    salaryMin: num(params.get("salaryMin")),
    salaryMax: num(params.get("salaryMax")),
    currency: /^[A-Za-z]{3}$/.test(one("currency") ?? "") ? one("currency")!.toUpperCase() : undefined,
    disclosedOnly: params.get("disclosedOnly") === "true" || undefined,
    postedWithin: pick([one("postedWithin") ?? ""], POSTED_OPTIONS.map((o) => o.value))[0],
    source: pick(all("source"), SOURCE_OPTIONS.map((o) => o.value)),
    skills: [...new Set(all("skills"))].slice(0, 20),
    sort: pick([one("sort") ?? ""], SORT_OPTIONS.map((o) => o.value))[0],
  };
  return compactFilters(f);
}

/** Removes empty values, so equal filters always serialise the same way. */
export function compactFilters(f: JobFilters): JobFilters {
  return Object.fromEntries(
    Object.entries(f).filter(([, v]) => v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0)),
  ) as JobFilters;
}

/** Filters (+ page) → URL params, in a stable key order. */
export function jobFiltersToParams(f: JobFilters, page = 1): URLSearchParams {
  const p = new URLSearchParams();
  const c = compactFilters(f);
  for (const [k, v] of Object.entries(c)) {
    if (Array.isArray(v)) for (const item of v) p.append(k, String(item));
    else p.set(k, String(v));
  }
  if (page > 1) p.set("page", String(page));
  return p;
}

export function readPage(params: URLSearchParams): number {
  const n = Number(params.get("page"));
  return Number.isInteger(n) && n > 1 ? Math.min(n, 1000) : 1;
}

/** Toggles one value of an array filter. */
export function toggleValue<K extends (typeof ARRAY_KEYS)[number]>(f: JobFilters, key: K, value: NonNullable<JobFilters[K]>[number]): JobFilters {
  const current = (f[key] ?? []) as string[];
  const next = current.includes(value as string) ? current.filter((v) => v !== value) : [...current, value as string];
  return { ...f, [key]: next };
}

/** Active filters as removable chips (sort is not a filter). */
export function activeFilterChips(f: JobFilters): { key: string; label: string; remove: (f: JobFilters) => JobFilters }[] {
  const chips: { key: string; label: string; remove: (f: JobFilters) => JobFilters }[] = [];
  const without = (k: keyof JobFilters) => (x: JobFilters) => ({ ...x, [k]: undefined });
  const label = <T extends string>(opts: { value: T; label: string }[], v: T) => opts.find((o) => o.value === v)?.label ?? v;

  if (f.q) chips.push({ key: "q", label: `“${f.q}”`, remove: without("q") });
  if (f.country) chips.push({ key: "country", label: f.country, remove: without("country") });
  if (f.city) chips.push({ key: "city", label: f.city, remove: without("city") });
  for (const v of f.workMode ?? []) chips.push({ key: `workMode:${v}`, label: label(WORK_MODE_OPTIONS, v), remove: (x) => toggleValue(x, "workMode", v) });
  for (const v of f.employmentType ?? []) chips.push({ key: `employmentType:${v}`, label: label(EMPLOYMENT_OPTIONS, v), remove: (x) => toggleValue(x, "employmentType", v) });
  for (const v of f.category ?? []) chips.push({ key: `category:${v}`, label: v, remove: (x) => toggleValue(x, "category", v) });
  if (f.experience) chips.push({ key: "experience", label: label(EXPERIENCE_OPTIONS, f.experience), remove: without("experience") });
  if (f.salaryMin !== undefined) chips.push({ key: "salaryMin", label: `≥ ${f.currency ?? ""} ${f.salaryMin.toLocaleString()}/yr`.replace("  ", " "), remove: without("salaryMin") });
  if (f.salaryMax !== undefined) chips.push({ key: "salaryMax", label: `≤ ${f.currency ?? ""} ${f.salaryMax.toLocaleString()}/yr`.replace("  ", " "), remove: without("salaryMax") });
  if (f.currency) chips.push({ key: "currency", label: `Paid in ${f.currency}`, remove: without("currency") });
  if (f.disclosedOnly) chips.push({ key: "disclosedOnly", label: "Salary disclosed", remove: without("disclosedOnly") });
  if (f.postedWithin) chips.push({ key: "postedWithin", label: label(POSTED_OPTIONS, f.postedWithin), remove: without("postedWithin") });
  for (const v of f.source ?? []) chips.push({ key: `source:${v}`, label: `via ${label(SOURCE_OPTIONS, v)}`, remove: (x) => toggleValue(x, "source", v) });
  for (const v of f.skills ?? []) chips.push({ key: `skills:${v}`, label: v, remove: (x) => toggleValue(x, "skills", v) });
  return chips;
}

/** Query string for the API (filters + page + limit). */
export function jobsApiQuery(f: JobFilters, page: number, limit = 20): string {
  const p = jobFiltersToParams(f, page);
  p.set("limit", String(limit));
  return p.toString();
}
