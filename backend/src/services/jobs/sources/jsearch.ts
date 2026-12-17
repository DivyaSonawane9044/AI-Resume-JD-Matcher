import { z } from "zod";
import { FETCH_TIMEOUT_MS, SourceHttpError } from "../http.js";
import { employmentTypeFrom, normalizeCountry, parseLocation, periodFrom, salaryFrom, toDate, workModeFromLocation } from "../normalize.js";
import { cleanLine, htmlToText } from "../text.js";
import type { JobSource, NormalizedJob } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/**
 * JSearch by OpenWeb Ninja, on RapidAPI (https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch).
 * An authorised API over Google for Jobs results: we never scrape Google ourselves.
 * Optional: without JSEARCH_API_KEY this source is simply not registered.
 *
 * Quota: the free (Basic) plan is about 200 requests a month. Each query is ONE request
 * (num_pages=1, about 10 listings). The feed runs at most every 12h (also a hard floor for
 * forced refreshes), so the cost is queries × 2 a day: the 3 default queries use
 * 3 × 2 × 31 = 186 requests in a 31-day month. Adding a query adds about 62 a month.
 *
 * The key travels only in the X-RapidAPI-Key header, never in the URL, so it can't reach
 * logs, error messages or the source-health table.
 */

export const JSEARCH_HOST = "jsearch.p.rapidapi.com";
export const JSEARCH_REFRESH_MINUTES = 12 * 60;

const applyOptionSchema = z.object({
  publisher: z.string().nullish(),
  apply_link: z.string().refine(isHttpUrl),
  is_direct: z.boolean().nullish(),
});

const itemSchema = z.object({
  job_id: z.string().trim().min(1),
  job_title: z.string().trim().min(1),
  employer_name: z.string().nullish(),
  employer_logo: z.string().nullish(),
  employer_website: z.string().nullish(),
  job_publisher: z.string().nullish(),
  job_employment_type: z.string().nullish(),
  job_employment_types: z.array(z.string()).nullish(),
  job_apply_link: z.string().refine(isHttpUrl),
  apply_options: z.array(z.unknown()).nullish(),
  job_description: z.string().nullish(),
  job_is_remote: z.boolean().nullish(),
  job_posted_at_datetime_utc: z.string().nullish(),
  job_posted_at_timestamp: z.number().nullish(),
  job_location: z.string().nullish(),
  job_city: z.string().nullish(),
  job_state: z.string().nullish(),
  job_country: z.string().nullish(),
  job_google_link: z.string().nullish(),
  job_min_salary: z.number().nullish(),
  job_max_salary: z.number().nullish(),
  job_salary_currency: z.string().nullish(),
  job_salary_period: z.string().nullish(),
  job_offer_expiration_datetime_utc: z.string().nullish(),
});
const responseSchema = z.object({ status: z.string().nullish(), data: z.array(z.unknown()) });

/** Only used when a stated salary comes without a currency: the listing's own country decides it. */
const CURRENCY_BY_COUNTRY: Record<string, string> = { in: "INR", us: "USD", gb: "GBP", ca: "CAD", au: "AUD", sg: "SGD", de: "EUR", fr: "EUR", nl: "EUR", ie: "EUR" };

export function parseQueries(raw: string): string[] {
  return [...new Set(raw.split(",").map((q) => q.trim().replace(/\s+/g, " ")).filter(Boolean))];
}

function domainOf(url: string | null | undefined): string | null {
  if (!url || !isHttpUrl(url)) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

/** Like fetchJson, but with request headers (RapidAPI wants the key in a header). */
async function fetchWithHeaders(url: string, headers: Record<string, string>, timeoutMs = FETCH_TIMEOUT_MS): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "ResumeMatchAI-JobDiscovery/1.0", ...headers },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
  } catch (err) {
    const name = (err as Error)?.name;
    const reason = name === "TimeoutError" || name === "AbortError" ? `timed out after ${timeoutMs}ms` : "network error";
    throw new SourceHttpError(`${url}: ${reason}`, null);
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    const hint = res.status === 401 || res.status === 403 ? " (check JSEARCH_API_KEY and the RapidAPI subscription)" : res.status === 429 ? " (RapidAPI quota or rate limit reached)" : "";
    throw new SourceHttpError(`${url}: HTTP ${res.status}${hint}`, res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new SourceHttpError(`${url}: response was not JSON`, res.status);
  }
}

export function jsearchSource({ apiKey, queries, country }: { apiKey: string; queries: string[]; country: string }): JobSource {
  const cc = country.toLowerCase();
  const id = `jsearch:${cc}`;
  return {
    id,
    source: "jsearch",
    name: `Google for Jobs via JSearch (${cc.toUpperCase()})`,
    refreshIntervalMinutes: JSEARCH_REFRESH_MINUTES,
    expiresOnAbsence: false, // search results are a sample; see SEARCH_RETENTION_DAYS
    minIntervalMinutes: JSEARCH_REFRESH_MINUTES,
    async fetch() {
      const all: NormalizedJob[] = [];
      for (const query of queries) {
        const params = new URLSearchParams({ query, page: "1", num_pages: "1", country: cc, date_posted: "week" });
        const url = `https://${JSEARCH_HOST}/search?${params}`;
        const body = responseSchema.parse(await fetchWithHeaders(url, { "X-RapidAPI-Key": apiKey, "X-RapidAPI-Host": JSEARCH_HOST }));
        if (body.status && body.status !== "OK") throw new Error(`JSearch returned status ${body.status} for "${query}"`);
        all.push(...mapValid(id, body.data, itemSchema, (j) => toJob(j, cc)));
      }
      // The same opening often comes back for several queries.
      return [...new Map(all.map((j) => [j.sourceJobId, j])).values()];
    },
  };
}

function toJob(j: z.infer<typeof itemSchema>, cc: string): NormalizedJob {
  const options = (j.apply_options ?? []).flatMap((o) => {
    const p = applyOptionSchema.safeParse(o);
    return p.success ? [p.data] : [];
  });
  const applyPublisher = cleanLine(options.find((o) => o.apply_link === j.job_apply_link)?.publisher ?? j.job_publisher, 80);
  const publisher = cleanLine(j.job_publisher, 80) || applyPublisher;

  const location = cleanLine(j.job_location) || [j.job_city, j.job_state, j.job_country].map((s) => cleanLine(s)).filter(Boolean).join(", ");
  const parsed = parseLocation(location);
  const countryCode = cleanLine(j.job_country).toLowerCase();

  const period = periodFrom(j.job_salary_period);
  const currency = cleanLine(j.job_salary_currency) || CURRENCY_BY_COUNTRY[countryCode] || null;
  const domain = domainOf(j.employer_website);
  const googleLink = j.job_google_link && isHttpUrl(j.job_google_link) ? j.job_google_link : null;

  const job = finishJob({
    source: "jsearch",
    sourceJobId: j.job_id,
    originalUrl: j.job_apply_link,
    applyUrl: j.job_apply_link,
    attribution: {
      name: publisher ? `via ${publisher} on Google for Jobs (JSearch)` : "Google for Jobs (JSearch)",
      url: googleLink ?? j.job_apply_link,
    },
    company: { name: cleanLine(j.employer_name) || "Company not named", domain },
    title: j.job_title,
    location,
    city: cleanLine(j.job_city) || parsed.city,
    country: normalizeCountry(countryCode) ?? parsed.country,
    workMode: j.job_is_remote === true ? "remote" : workModeFromLocation(location),
    employmentType: employmentTypeFrom(j.job_employment_type ?? j.job_employment_types?.[0]),
    // Only figures the listing states; JSearch's separate salary-estimate endpoint is never used.
    salary: salaryFrom(j.job_min_salary, j.job_max_salary, currency, period),
    description: htmlToText(j.job_description),
    postedAt: toDate(j.job_posted_at_datetime_utc) ?? toDate(j.job_posted_at_timestamp),
    deadline: toDate(j.job_offer_expiration_datetime_utc),
  });
  // A logo the listing gives beats a favicon guessed from the website.
  if (j.employer_logo && isHttpUrl(j.employer_logo)) job.company.logoUrl = j.employer_logo;
  return job;
}
