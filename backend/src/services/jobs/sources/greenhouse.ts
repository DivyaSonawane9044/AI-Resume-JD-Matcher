import { z } from "zod";
import type { CompanyBoard } from "../../../data/jobSources.js";
import { fetchJson } from "../http.js";
import { employmentTypeFromTitle, parseLocation, toDate, workModeFromLocation } from "../normalize.js";
import { htmlToText } from "../text.js";
import type { JobSource } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/** Greenhouse Job Board API (public, no key): https://developers.greenhouse.io/job-board.html */

const itemSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/)]).transform(String),
  title: z.string().trim().min(1),
  absolute_url: z.string().refine(isHttpUrl),
  location: z.object({ name: z.string().nullish() }).nullish(),
  content: z.string().nullish(),
  updated_at: z.string().nullish(),
  first_published: z.string().nullish(),
  application_deadline: z.string().nullish(),
  company_name: z.string().nullish(),
});
const responseSchema = z.object({ jobs: z.array(z.unknown()) });

export function greenhouseSource(board: CompanyBoard): JobSource {
  const id = `greenhouse:${board.token}`;
  return {
    id,
    source: "greenhouse",
    name: `${board.name} (Greenhouse)`,
    refreshIntervalMinutes: 180,
    async fetch() {
      const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.token)}/jobs?content=true`;
      const { jobs } = responseSchema.parse(await fetchJson(url));
      return mapValid(id, jobs, itemSchema, (j) => {
        const location = j.location?.name?.trim() ?? "";
        const { city, country } = parseLocation(location);
        return finishJob({
          source: "greenhouse",
          sourceJobId: j.id,
          originalUrl: j.absolute_url,
          applyUrl: j.absolute_url,
          attribution: { name: `${board.name} careers (via Greenhouse)`, url: j.absolute_url },
          company: { name: board.name || j.company_name || board.token, domain: board.domain },
          title: j.title,
          location,
          city,
          country,
          workMode: workModeFromLocation(location),
          employmentType: employmentTypeFromTitle(j.title),
          description: htmlToText(j.content),
          postedAt: toDate(j.first_published) ?? toDate(j.updated_at),
          deadline: toDate(j.application_deadline),
        });
      });
    },
  };
}
