import { z } from "zod";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, parseLocation, toDate } from "../normalize.js";
import { htmlToText } from "../text.js";
import type { JobSource, NormalizedJob } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/**
 * Arbeitnow free job board API: https://www.arbeitnow.com/api/job-board-api
 * "Please do not abuse. I would appreciate linking back to the site." We link back and read
 * a few pages at most per refresh.
 */

const itemSchema = z.object({
  slug: z.string().min(1),
  company_name: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().nullish(),
  remote: z.boolean().nullish(),
  url: z.string().refine(isHttpUrl),
  tags: z.array(z.string()).nullish(),
  job_types: z.array(z.string()).nullish(),
  location: z.string().nullish(),
  created_at: z.number().nullish(),
});
const pageSchema = z.object({
  data: z.array(z.unknown()),
  links: z.object({ next: z.string().nullish() }).partial().nullish(),
});

export const ARBEITNOW_MAX_PAGES = 3;

export function arbeitnowSource(maxPages = ARBEITNOW_MAX_PAGES): JobSource {
  return {
    id: "arbeitnow",
    source: "arbeitnow",
    name: "Arbeitnow",
    refreshIntervalMinutes: 240,
    async fetch() {
      const all: NormalizedJob[] = [];
      for (let page = 1; page <= maxPages; page++) {
        const body = pageSchema.parse(await fetchJson(`https://www.arbeitnow.com/api/job-board-api?page=${page}`));
        all.push(
          ...mapValid("arbeitnow", body.data, itemSchema, (j) => {
            const location = j.location?.trim() ?? "";
            const { city, country } = parseLocation(location);
            return finishJob({
              source: "arbeitnow",
              sourceJobId: j.slug,
              originalUrl: j.url,
              applyUrl: j.url,
              attribution: { name: "Arbeitnow", url: j.url },
              company: { name: j.company_name, domain: null },
              title: j.title,
              location: j.remote ? (location ? `${location} (remote)` : "Remote") : location,
              city,
              country,
              // "remote: false" doesn't say whether it is hybrid or on-site, so it stays unknown.
              workMode: j.remote ? "remote" : "unknown",
              employmentType: employmentTypeFrom(...(j.job_types ?? [])),
              description: htmlToText(j.description),
              postedAt: toDate(j.created_at),
              deadline: null,
            });
          }),
        );
        if (!body.links?.next || !body.data.length) break;
      }
      return all;
    },
  };
}
