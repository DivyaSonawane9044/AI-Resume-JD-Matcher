import { z } from "zod";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, normalizeCountry, parseSalaryText, toDate } from "../normalize.js";
import { cleanLine, htmlToText } from "../text.js";
import type { JobSource } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/**
 * Remotive public API: https://remotive.com/api/remote-jobs
 * Their terms: credit Remotive as the source, link back to the Remotive URL, and don't
 * call it more than a few times a day. So: attribution + link to Remotive, 6h minimum interval.
 * (Remotive delays its public feed by 24h, so it carries fewer, slightly older jobs.)
 */

const itemSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/)]).transform(String),
  url: z.string().refine(isHttpUrl),
  title: z.string().trim().min(1),
  company_name: z.string().trim().min(1),
  company_logo: z.string().nullish(),
  category: z.string().nullish(),
  job_type: z.string().nullish(),
  publication_date: z.string().nullish(),
  candidate_required_location: z.string().nullish(),
  salary: z.string().nullish(),
  description: z.string().nullish(),
});
const responseSchema = z.object({ jobs: z.array(z.unknown()) });

export const REMOTIVE_MIN_INTERVAL_MINUTES = 360;

export function remotiveSource(): JobSource {
  return {
    id: "remotive",
    source: "remotive",
    name: "Remotive",
    refreshIntervalMinutes: REMOTIVE_MIN_INTERVAL_MINUTES,
    minIntervalMinutes: REMOTIVE_MIN_INTERVAL_MINUTES,
    async fetch() {
      const { jobs } = responseSchema.parse(await fetchJson("https://remotive.com/api/remote-jobs"));
      return mapValid("remotive", jobs, itemSchema, (j) => {
        const where = cleanLine(j.candidate_required_location, 160);
        const logo = j.company_logo && /^https:\/\//.test(j.company_logo) ? j.company_logo : null;
        return finishJob({
          source: "remotive",
          sourceJobId: j.id,
          originalUrl: j.url,
          applyUrl: j.url, // link back to Remotive, as their terms require
          attribution: { name: "Remotive", url: j.url },
          company: { name: j.company_name, domain: null, logoUrl: logo },
          title: j.title,
          location: where ? `Remote (${where})` : "Remote",
          city: null,
          // Only when the candidate location is exactly one country, e.g. "USA".
          country: normalizeCountry(where, { allowCodes: false }),
          workMode: "remote", // Remotive lists remote jobs only
          employmentType: employmentTypeFrom(j.job_type?.replace(/_/g, " ")),
          salary: parseSalaryText(j.salary) ?? undefined,
          description: htmlToText(j.description),
          postedAt: toDate(j.publication_date ? `${j.publication_date}${/Z|[+-]\d\d:?\d\d$/.test(j.publication_date) ? "" : "Z"}` : null),
          deadline: null,
        });
      });
    },
  };
}
