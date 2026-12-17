import { z } from "zod";
import type { CompanyBoard } from "../../../data/jobSources.js";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, normalizeCountry, parseLocation, periodFrom, salaryFrom, toDate, workModeFromField, workModeFromLocation } from "../normalize.js";
import { htmlToText } from "../text.js";
import type { JobSource, Salary } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/** Ashby public job posting API (no key): https://developers.ashbyhq.com/docs/public-job-posting-api */

const componentSchema = z.object({
  compensationType: z.string().nullish(),
  interval: z.string().nullish(),
  currencyCode: z.string().nullish(),
  minValue: z.number().nullish(),
  maxValue: z.number().nullish(),
});

const itemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1),
  location: z.string().nullish(),
  employmentType: z.string().nullish(),
  workplaceType: z.string().nullish(),
  isRemote: z.boolean().nullish(),
  isListed: z.boolean().nullish(),
  publishedAt: z.string().nullish(),
  jobUrl: z.string().refine(isHttpUrl),
  applyUrl: z.string().refine(isHttpUrl).nullish(),
  descriptionPlain: z.string().nullish(),
  descriptionHtml: z.string().nullish(),
  address: z
    .object({ postalAddress: z.object({ addressCountry: z.string().nullish(), addressLocality: z.string().nullish() }).partial().nullish() })
    .nullish(),
  compensation: z.object({ summaryComponents: z.array(componentSchema).nullish() }).nullish(),
});
const responseSchema = z.object({ jobs: z.array(z.unknown()) });

/** "1 YEAR" → year. Only a base "Salary" component counts (not equity or commission). */
function ashbySalary(components: z.infer<typeof componentSchema>[] | null | undefined): Salary | undefined {
  const base = components?.find((c) => c.compensationType === "Salary" && (c.minValue || c.maxValue));
  if (!base) return undefined;
  return salaryFrom(base.minValue, base.maxValue, base.currencyCode, periodFrom(base.interval));
}

export function ashbySource(board: CompanyBoard): JobSource {
  const id = `ashby:${board.token}`;
  return {
    id,
    source: "ashby",
    name: `${board.name} (Ashby)`,
    refreshIntervalMinutes: 180,
    async fetch() {
      const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.token)}?includeCompensation=true`;
      const { jobs } = responseSchema.parse(await fetchJson(url));
      return mapValid(id, jobs, itemSchema, (j) => {
        if (j.isListed === false) return null;
        const location = j.location?.trim() ?? "";
        const parsed = parseLocation(location);
        const addr = j.address?.postalAddress;
        // The structured workplace type wins; isRemote alone is only trusted when no type is given.
        const workMode = workModeFromField(j.workplaceType) ?? (j.isRemote ? "remote" : workModeFromLocation(location));
        return finishJob({
          source: "ashby",
          sourceJobId: j.id,
          originalUrl: j.jobUrl,
          applyUrl: j.applyUrl ?? j.jobUrl,
          attribution: { name: `${board.name} careers (via Ashby)`, url: j.jobUrl },
          company: { name: board.name, domain: board.domain },
          title: j.title,
          location,
          city: parsed.city ?? (addr?.addressLocality?.trim() || null),
          country: normalizeCountry(addr?.addressCountry) ?? parsed.country,
          workMode,
          employmentType: employmentTypeFrom(j.employmentType?.replace(/([a-z])([A-Z])/g, "$1 $2")),
          salary: ashbySalary(j.compensation?.summaryComponents),
          description: j.descriptionPlain?.trim().slice(0, 20_000) || htmlToText(j.descriptionHtml),
          postedAt: toDate(j.publishedAt),
          deadline: null,
        });
      });
    },
  };
}
