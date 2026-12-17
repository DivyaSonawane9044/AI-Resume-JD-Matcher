import { z } from "zod";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, normalizeCountry, salaryFrom, toDate } from "../normalize.js";
import { cleanLine, htmlToText } from "../text.js";
import type { JobSource, NormalizedJob } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/**
 * Adzuna search API (free key: https://developer.adzuna.com). Optional: without
 * ADZUNA_APP_ID and ADZUNA_APP_KEY this source is simply not registered.
 * Adzuna's terms require "Jobs by Adzuna" attribution and linking to redirect_url.
 * Their `description` is a ~500 character snippet, and a salary marked `salary_is_predicted`
 * is Adzuna's estimate, so it is NOT treated as disclosed.
 */

const itemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  title: z.string().trim().min(1),
  description: z.string().nullish(),
  redirect_url: z.string().refine(isHttpUrl),
  created: z.string().nullish(),
  company: z.object({ display_name: z.string().nullish() }).nullish(),
  location: z.object({ display_name: z.string().nullish(), area: z.array(z.string()).nullish() }).nullish(),
  salary_min: z.number().nullish(),
  salary_max: z.number().nullish(),
  salary_is_predicted: z.union([z.string(), z.number()]).nullish(),
  contract_time: z.string().nullish(),
  contract_type: z.string().nullish(),
});
const responseSchema = z.object({ results: z.array(z.unknown()) });

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  in: "INR", gb: "GBP", us: "USD", ca: "CAD", au: "AUD", nz: "NZD", sg: "SGD", za: "ZAR", br: "BRL", mx: "MXN", pl: "PLN", ch: "CHF",
  de: "EUR", fr: "EUR", nl: "EUR", it: "EUR", es: "EUR", at: "EUR", be: "EUR",
};

export const ADZUNA_PAGES = 3;

export function adzunaSource({ appId, appKey, country }: { appId: string; appKey: string; country: string }): JobSource {
  const cc = country.toLowerCase();
  return {
    id: `adzuna:${cc}`,
    source: "adzuna",
    name: `Adzuna (${cc.toUpperCase()})`,
    refreshIntervalMinutes: 360,
    expiresOnAbsence: false, // search results are a sample; see SEARCH_RETENTION_DAYS
    async fetch() {
      const all: NormalizedJob[] = [];
      for (let page = 1; page <= ADZUNA_PAGES; page++) {
        const url =
          `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(cc)}/search/${page}` +
          `?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}` +
          `&results_per_page=50&category=it-jobs&sort_by=date&content-type=application/json`;
        const { results } = responseSchema.parse(await fetchJson(url));
        all.push(
          ...mapValid(`adzuna:${cc}`, results, itemSchema, (j) => {
            const area = j.location?.area ?? [];
            const predicted = String(j.salary_is_predicted ?? "0") === "1";
            return finishJob({
              source: "adzuna",
              sourceJobId: j.id,
              originalUrl: j.redirect_url,
              applyUrl: j.redirect_url,
              attribution: { name: "Jobs by Adzuna", url: j.redirect_url },
              company: { name: cleanLine(j.company?.display_name) || "Company not named", domain: null },
              title: j.title,
              location: cleanLine(j.location?.display_name),
              city: area.length >= 3 ? (area[area.length - 1] ?? null) : null,
              country: normalizeCountry(area[0]) ?? normalizeCountry(cc),
              workMode: "unknown",
              employmentType: employmentTypeFrom(j.contract_time?.replace(/_/g, " "), j.contract_type),
              salary: predicted ? undefined : salaryFrom(j.salary_min, j.salary_max, CURRENCY_BY_COUNTRY[cc], "year"),
              description: htmlToText(j.description),
              postedAt: toDate(j.created),
              deadline: null,
            });
          }),
        );
        if (results.length < 50) break;
      }
      return all;
    },
  };
}
