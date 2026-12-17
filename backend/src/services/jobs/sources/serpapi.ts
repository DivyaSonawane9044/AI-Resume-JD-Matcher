import { createHash } from "node:crypto";
import { z } from "zod";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, parseLocation, parseSalaryText, workModeFromLocation } from "../normalize.js";
import { cleanLine, htmlToText } from "../text.js";
import type { JobSource, NormalizedJob, Salary } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/**
 * SerpApi's Google Jobs engine (https://serpapi.com/google-jobs-api): an authorised API over
 * Google for Jobs results, so we never scrape Google ourselves.
 * Optional: without SERPAPI_KEY this source is simply not registered.
 *
 * Quota: the free plan is about 100 searches a month. Each query is ONE search (the first
 * page, about 10 listings). The feed runs at most every 24h (also a hard floor for forced
 * refreshes), so the 2 default queries use 2 × 31 = 62 searches in a 31-day month.
 * Adding a query adds about 31 a month.
 *
 * SerpApi takes the key as the `api_key` query parameter; `redact()` in http.ts masks it in
 * every error message and log line.
 */

export const SERPAPI_REFRESH_MINUTES = 24 * 60;

const applyOptionSchema = z.object({ title: z.string().nullish(), link: z.string().refine(isHttpUrl) });

const itemSchema = z.object({
  job_id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  company_name: z.string().nullish(),
  location: z.string().nullish(),
  via: z.string().nullish(),
  share_link: z.string().nullish(),
  thumbnail: z.string().nullish(),
  description: z.string().nullish(),
  extensions: z.array(z.string()).nullish(),
  detected_extensions: z
    .object({
      posted_at: z.string().nullish(),
      schedule_type: z.string().nullish(),
      salary: z.string().nullish(),
      work_from_home: z.boolean().nullish(),
    })
    .nullish(),
  apply_options: z.array(z.unknown()).nullish(),
});
const responseSchema = z.object({ jobs_results: z.array(z.unknown()).nullish(), error: z.string().nullish() });

const UNIT_MS: Record<string, number> = { minute: 60_000, hour: 3_600_000, day: 86_400_000, week: 7 * 86_400_000, month: 30 * 86_400_000 };

/**
 * Google shows relative ages ("3 days ago", "an hour ago", "30+ days ago"); converted against
 * the fetch time. "30+ days ago" becomes 30 days ago: the listing is at least that old.
 * Anything else (or "years") gives null rather than a guess.
 */
export function relativeToDate(raw: string | null | undefined, now: Date): Date | null {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(just posted|today|just now)$/.test(s)) return new Date(now);
  if (s === "yesterday") return new Date(now.getTime() - UNIT_MS.day!);
  const m = /^(\d{1,3}|an?)\+?\s*(minute|min|hour|hr|day|week|month)s?\s+ago$/.exec(s);
  if (!m) return null;
  const n = m[1] === "a" || m[1] === "an" ? 1 : Number(m[1]);
  const unit = m[2] === "min" ? "minute" : m[2] === "hr" ? "hour" : m[2]!;
  return new Date(now.getTime() - n * UNIT_MS[unit]!);
}

/**
 * Google's salary strings ("₹50K–₹70K a month", "$80K–$100K a year", "$25–$30 an hour").
 * Indian lakh/crore notation ("₹4L–₹6L", "12 LPA") is NOT parsed: a wrong figure is worse
 * than none. Implausible yearly figures are dropped too.
 */
export function parseGoogleSalary(raw: string | null | undefined): Salary | undefined {
  const text = cleanLine(raw, 120);
  if (!text || /\d\s*(l|lakhs?|lacs?|lpa|cr|crores?)\b/i.test(text)) return undefined;
  const salary = parseSalaryText(text);
  if (!salary) return undefined;
  if (salary.period === "year" && (salary.max ?? 0) < 1_000) return undefined;
  return salary;
}

/** SerpApi's job_id is base64 JSON that includes Google's stable `htidocid`; fall back to a hash. */
export function stableJobId(jobId: string): string {
  try {
    const decoded = JSON.parse(Buffer.from(jobId, "base64").toString("utf8")) as { htidocid?: unknown };
    if (typeof decoded?.htidocid === "string" && decoded.htidocid.trim()) return decoded.htidocid.trim();
  } catch {
    /* not base64 JSON */
  }
  return createHash("sha1").update(jobId).digest("hex");
}

export function serpapiSource({ apiKey, queries, location }: { apiKey: string; queries: string[]; location: string }): JobSource {
  const slug = location.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "any";
  const id = `serpapi:${slug}`;
  return {
    id,
    source: "serpapi",
    name: `Google for Jobs via SerpApi (${location || "any location"})`,
    refreshIntervalMinutes: SERPAPI_REFRESH_MINUTES,
    expiresOnAbsence: false, // search results are a sample; see SEARCH_RETENTION_DAYS
    minIntervalMinutes: SERPAPI_REFRESH_MINUTES,
    async fetch() {
      const now = new Date();
      const all: NormalizedJob[] = [];
      for (const q of queries) {
        const params = new URLSearchParams({ engine: "google_jobs", q, hl: "en" });
        if (location) params.set("location", location);
        params.set("api_key", apiKey);
        const body = responseSchema.parse(await fetchJson(`https://serpapi.com/search.json?${params}`).catch((err: unknown) => {
          // redact() already masks api_key in the URL; this also covers a key echoed anywhere else.
          if (err instanceof Error) err.message = err.message.replaceAll(apiKey, "***");
          throw err;
        }));
        if (body.error) {
          // A search with no results is reported as an error by SerpApi; it's not a failure.
          if (/hasn't returned any results/i.test(body.error)) continue;
          throw new Error(`SerpApi error for "${q}": ${body.error.replaceAll(apiKey, "***")}`);
        }
        all.push(...mapValid(id, body.jobs_results ?? [], itemSchema, (j) => toJob(j, now)));
      }
      return [...new Map(all.map((j) => [j.sourceJobId, j])).values()];
    },
  };
}

function toJob(j: z.infer<typeof itemSchema>, now: Date): NormalizedJob | null {
  const options = (j.apply_options ?? []).flatMap((o) => {
    const p = applyOptionSchema.safeParse(o);
    return p.success ? [p.data] : [];
  });
  const first = options[0];
  const shareLink = j.share_link && isHttpUrl(j.share_link) ? j.share_link : null;
  if (!first && !shareLink) return null; // nowhere to send the candidate
  const via = cleanLine(j.via?.replace(/^via\s+/i, ""), 80);
  const publisher = cleanLine(first?.title, 80) || via;

  const url = first?.link ?? shareLink!;
  const attribution = first
    ? { name: publisher ? `via ${publisher} on Google for Jobs (SerpApi)` : "Google for Jobs (SerpApi)", url }
    : // Only Google's own listing page: say so, the candidate applies from there.
      { name: `${via ? `via ${via} on ` : ""}Google for Jobs (SerpApi; Google listing link, no direct apply link)`, url };

  const location = cleanLine(j.location);
  // Google writes "Anywhere" for remote roles: that's not a city.
  const { city, country } = /^anywhere$/i.test(location) ? { city: null, country: null } : parseLocation(location);
  const ext = j.detected_extensions;
  const postedText = ext?.posted_at ?? j.extensions?.find((e) => /\bago\b|^today$|^just posted$/i.test(e.trim()));

  const job = finishJob({
    source: "serpapi",
    sourceJobId: stableJobId(j.job_id),
    originalUrl: url,
    applyUrl: url,
    attribution,
    company: { name: cleanLine(j.company_name) || "Company not named", domain: null },
    title: j.title,
    location,
    city,
    country,
    workMode: ext?.work_from_home === true ? "remote" : workModeFromLocation(location),
    employmentType: employmentTypeFrom(ext?.schedule_type),
    salary: parseGoogleSalary(ext?.salary),
    description: htmlToText(j.description),
    postedAt: relativeToDate(postedText, now),
    deadline: null,
  });
  if (j.thumbnail && isHttpUrl(j.thumbnail)) job.company.logoUrl = j.thumbnail;
  return job;
}
