import type { ZodType } from "zod";
import { logger } from "../../../utils/logger.js";
import { extractSkills, inferCategory, logoUrlFor, NO_SALARY, parseExperience } from "../normalize.js";
import { cleanLine } from "../text.js";
import type { NormalizedJob } from "../types.js";

/**
 * Validates each raw item on its own: a malformed item is skipped, never the whole batch.
 * If a non-empty response has NO valid item, the source's format probably changed, so we throw:
 * the run is recorded as failed and nothing gets expired on the strength of a broken parse.
 */
export function mapValid<T>(sourceId: string, items: unknown[], schema: ZodType<T>, map: (item: T) => NormalizedJob | null): NormalizedJob[] {
  const out: NormalizedJob[] = [];
  let invalid = 0;
  for (const raw of items) {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      invalid++;
      continue;
    }
    try {
      const job = map(parsed.data);
      if (job) out.push(job);
    } catch {
      invalid++;
    }
  }
  if (invalid) logger.warn(`[jobs:${sourceId}] skipped ${invalid} invalid item(s) of ${items.length}`);
  if (items.length > 0 && invalid === items.length) throw new Error(`all ${items.length} items failed validation (has the API format changed?)`);
  return out;
}

export const isHttpUrl = (s: string) => /^https?:\/\//i.test(s);

type Draft = Omit<NormalizedJob, "skills" | "category" | "experienceMin" | "experienceMax" | "salary" | "company" | "title" | "location"> & {
  title: string;
  location: string;
  company: { name: string; domain: string | null; logoUrl?: string | null };
  salary?: NormalizedJob["salary"];
  /** Text to look for stated experience in (defaults to the description). */
  experienceText?: string;
};

/** Fills the fields every adapter derives the same way: skills, category, experience, logo. */
export function finishJob(d: Draft): NormalizedJob {
  const title = cleanLine(d.title, 200);
  const exp = parseExperience(d.experienceText ?? d.description);
  const { experienceText: _ignored, ...rest } = d;
  return {
    ...rest,
    title,
    location: cleanLine(d.location, 200),
    company: {
      name: cleanLine(d.company.name, 120),
      domain: d.company.domain,
      logoUrl: logoUrlFor(d.company.domain) ?? d.company.logoUrl ?? null,
    },
    salary: d.salary ?? NO_SALARY,
    experienceMin: exp?.min ?? null,
    experienceMax: exp?.max ?? null,
    skills: extractSkills(title, d.description),
    category: inferCategory(title),
  };
}
