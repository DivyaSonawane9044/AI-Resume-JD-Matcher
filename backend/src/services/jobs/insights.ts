import { Types } from "mongoose";
import { ApplicationModel } from "../../models/career/Application.js";
import { JobListingModel } from "../../models/JobListing.js";
import { platformStats, type StatsApplication } from "../career/applicationStats.js";
import { applicationOutlook, freshness, type ApplicationOutlook, type Freshness, type JobLike } from "../career/jobInsights.js";
import type { MatchResult } from "./match.js";

/**
 * Adds two explainable, evidence-based signals to each job shown to a user:
 *  - freshness: posting age, missing salary/description etc. ("Check before applying", never "fake")
 *  - outlook:   a fit estimate from the match score, freshness and the user's OWN reply rate on
 *               that platform (only once they've applied there 3+ times). Not a hiring probability.
 * Both formulas live in services/career/jobInsights.ts; this file only feeds them real data.
 */
export type JobInsights = { freshness: Freshness; outlook: ApplicationOutlook | null };

type InsightJob = {
  id: string;
  title: string;
  company: { name: string };
  sourceName: string;
  postedAt: Date | string | null;
  salary: { min: number | null; max: number | null; period: string | null; disclosed: boolean };
  skills: string[];
  match: MatchResult;
};

export type InsightContext = {
  descriptions: Map<string, string>;
  platforms: Map<string, { platform: string; applied: number; replied: number }>;
  now: Date;
};

/** One query for the page's descriptions (the list omits them) and one for the user's own platform stats. */
export async function loadInsightContext(userId: string, jobs: { id: string; description?: string }[], now = new Date()): Promise<InsightContext> {
  const missing = jobs.filter((j) => j.description === undefined).map((j) => new Types.ObjectId(j.id));
  const [descDocs, apps] = await Promise.all([
    missing.length ? JobListingModel.find({ _id: { $in: missing } }).select("description").lean() : Promise.resolve([]),
    ApplicationModel.find({ userId }).select("stage platform appliedAt repliedAt createdAt").lean(),
  ]);

  const descriptions = new Map<string, string>();
  for (const j of jobs) if (j.description !== undefined) descriptions.set(j.id, j.description);
  for (const d of descDocs) descriptions.set(String(d._id), d.description ?? "");

  const statsInput = apps.map((a) => ({
    id: String(a._id),
    title: "",
    company: "",
    stage: a.stage,
    platform: a.platform,
    appliedAt: a.appliedAt ?? null,
    repliedAt: a.repliedAt ?? null,
    createdAt: a.createdAt,
  })) as StatsApplication[];
  const platforms = new Map(platformStats(statsInput).map((p) => [p.platform.toLowerCase(), p]));
  return { descriptions, platforms, now };
}

export function toJobLike(job: InsightJob, description: string): JobLike {
  const disclosed = job.salary.disclosed;
  return {
    title: job.title,
    company: job.company.name,
    description,
    postedAt: job.postedAt,
    salaryMin: disclosed ? job.salary.min : null,
    salaryMax: disclosed ? job.salary.max : null,
    salaryPeriod: (job.salary.period as JobLike["salaryPeriod"]) ?? null,
    source: job.sourceName,
  };
}

export function jobInsights(job: InsightJob, ctx: InsightContext): JobInsights {
  const like = toJobLike(job, ctx.descriptions.get(job.id) ?? "");
  const outlook =
    job.match.overall === null
      ? null
      : applicationOutlook({
          matchScore: job.match.overall,
          job: like,
          matchedSkills: job.match.skills.score === null ? null : job.match.skills.matched.length,
          requiredSkills: job.skills.length || null,
          platformStats: ctx.platforms.get(job.sourceName.toLowerCase()) ?? null,
          now: ctx.now,
        });
  return { freshness: freshness(like, ctx.now), outlook };
}
