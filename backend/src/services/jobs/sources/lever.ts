import { z } from "zod";
import type { CompanyBoard } from "../../../data/jobSources.js";
import { fetchJson } from "../http.js";
import { employmentTypeFrom, normalizeCountry, parseLocation, periodFrom, salaryFrom, toDate, workModeFromField, workModeFromLocation } from "../normalize.js";
import { htmlToText } from "../text.js";
import type { JobSource } from "../types.js";
import { finishJob, isHttpUrl, mapValid } from "./common.js";

/** Lever Postings API (public, no key): https://github.com/lever/postings-api */

const itemSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1),
  hostedUrl: z.string().refine(isHttpUrl),
  applyUrl: z.string().refine(isHttpUrl).nullish(),
  createdAt: z.number().nullish(),
  workplaceType: z.string().nullish(),
  country: z.string().nullish(),
  categories: z
    .object({ commitment: z.string().nullish(), location: z.string().nullish(), team: z.string().nullish() })
    .partial()
    .nullish(),
  description: z.string().nullish(),
  descriptionPlain: z.string().nullish(),
  lists: z.array(z.object({ text: z.string().nullish(), content: z.string().nullish() })).nullish(),
  additionalPlain: z.string().nullish(),
  salaryRange: z
    .object({ min: z.number().nullish(), max: z.number().nullish(), currency: z.string().nullish(), interval: z.string().nullish() })
    .nullish(),
});

export function leverSource(board: CompanyBoard): JobSource {
  const id = `lever:${board.token}`;
  return {
    id,
    source: "lever",
    name: `${board.name} (Lever)`,
    refreshIntervalMinutes: 180,
    async fetch() {
      const url = `https://api.lever.co/v0/postings/${encodeURIComponent(board.token)}?mode=json`;
      const data = z.array(z.unknown()).parse(await fetchJson(url));
      return mapValid(id, data, itemSchema, (j) => {
        const location = j.categories?.location?.trim() ?? "";
        const parsed = parseLocation(location);
        const lists = (j.lists ?? []).map((l) => `${l.text ?? ""}\n${htmlToText(l.content)}`).join("\n\n");
        const description = [j.descriptionPlain?.trim() || htmlToText(j.description), lists, j.additionalPlain?.trim() ?? ""]
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 20_000);
        const sr = j.salaryRange;
        return finishJob({
          source: "lever",
          sourceJobId: j.id,
          originalUrl: j.hostedUrl,
          applyUrl: j.applyUrl ?? j.hostedUrl,
          attribution: { name: `${board.name} careers (via Lever)`, url: j.hostedUrl },
          company: { name: board.name, domain: board.domain },
          title: j.text,
          location,
          city: parsed.city,
          country: normalizeCountry(j.country) ?? parsed.country,
          workMode: workModeFromField(j.workplaceType) ?? workModeFromLocation(location),
          employmentType: employmentTypeFrom(j.categories?.commitment, /\bintern\b/i.test(j.text) ? "intern" : null),
          salary: sr ? salaryFrom(sr.min, sr.max, sr.currency, periodFrom(sr.interval)) : undefined,
          description,
          postedAt: toDate(j.createdAt),
          deadline: null,
        });
      });
    },
  };
}
