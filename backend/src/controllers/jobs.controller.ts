import type { Request, Response } from "express";
import { isValidObjectId, Types, type QueryFilter } from "mongoose";
import { env } from "../config/env.js";
import { JobListingModel, type JobListing } from "../models/JobListing.js";
import { JobSourceRunModel } from "../models/JobSourceRun.js";
import { SavedSearchModel, toSavedSearchDTO } from "../models/SavedSearch.js";
import {
  createSavedSearchSchema,
  jobFiltersSchema,
  jobListQuerySchema,
  refreshBodySchema,
  type ExperienceBand,
  type JobFilters,
} from "../schemas/jobs.schema.js";
import { matchJob, MATCH_WEIGHTS, type MatchProfile } from "../services/jobs/match.js";
import { getMatchProfileWithSource, hasProfileData, type MatchProfileSource } from "../services/jobs/matchProfile.js";
import { refreshJobs } from "../services/jobs/refresh.js";
import { jobInsights, loadInsightContext } from "../services/jobs/insights.js";
import { allRiskFlags, type RiskFlag } from "../services/jobs/risk.js";
import { buildSources, configuredBoards, sourceCatalog } from "../services/jobs/sources/index.js";
import { SOURCE_INFO, type JobStatus, type SourceId } from "../services/jobs/types.js";
import { AppError } from "../utils/AppError.js";

type ListingRow = JobListing & { _id: Types.ObjectId };

/** Listings shown in results: not expired, and the visible copy of any duplicates. */
const VISIBLE = { status: { $in: ["active", "stale"] as JobStatus[] }, duplicateOf: null };
/** Candidate pool size when ranking by match (match is computed in the app, not the DB). */
const BEST_MATCH_POOL = 1500;
const MAX_SAVED_SEARCHES = 25;
const LIST_FIELDS = "-description -__v";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const EXPERIENCE_RANGES: Record<Exclude<ExperienceBand, "fresher">, [number, number]> = {
  "0-1": [0, 1],
  "1-2": [1, 2],
  "2-3": [2, 3],
  "3-5": [3, 5],
  "5+": [5, 99],
};

/** Mongo filter for a search. Only listings that STATE experience/salary match those filters. */
export function buildJobFilter(f: JobFilters, now = new Date()): QueryFilter<JobListing> {
  const and: Record<string, unknown>[] = [VISIBLE];
  if (f.q) and.push({ $text: { $search: f.q } });
  if (f.country) and.push({ country: new RegExp(`^${escapeRe(f.country)}$`, "i") });
  if (f.city) {
    const re = new RegExp(escapeRe(f.city), "i");
    and.push({ $or: [{ city: re }, { location: re }] });
  }
  if (f.workMode?.length) and.push({ workMode: { $in: f.workMode } });
  if (f.employmentType?.length) and.push({ employmentType: { $in: f.employmentType } });
  if (f.category?.length) and.push({ category: { $in: f.category } });
  if (f.source?.length) and.push({ source: { $in: f.source } });
  if (f.skills?.length) and.push({ skills: { $in: f.skills.map((s) => new RegExp(`^${escapeRe(s)}$`, "i")) } });

  if (f.experience === "fresher") {
    and.push({
      $or: [
        { experienceMin: 0 },
        { employmentType: "internship" },
        { title: /\b(intern|internship|graduate|fresher|entry[\s-]level|new grad|trainee)\b/i },
      ],
    });
  } else if (f.experience) {
    const [lo, hi] = EXPERIENCE_RANGES[f.experience];
    // The listing's range [min, max] (max missing = open-ended) overlaps the band.
    and.push({ experienceMin: { $ne: null, $lte: hi } }, { $or: [{ experienceMax: null }, { experienceMax: { $gte: lo } }] });
  }

  if (f.disclosedOnly || f.salaryMin !== undefined || f.salaryMax !== undefined || f.currency) and.push({ "salary.disclosed": true });
  if (f.currency) and.push({ "salary.currency": f.currency });
  if (f.salaryMin !== undefined) and.push({ "salary.annualMax": { $gte: f.salaryMin } });
  if (f.salaryMax !== undefined) and.push({ "salary.annualMin": { $lte: f.salaryMax } });
  if (f.postedWithin) and.push({ postedAt: { $gte: new Date(now.getTime() - Number(f.postedWithin) * 86_400_000) } });
  return { $and: and } as QueryFilter<JobListing>;
}

function sourceName(source: string) {
  return SOURCE_INFO[source as SourceId]?.name ?? source;
}

function toJobDTO(j: ListingRow, profile: MatchProfile, now: Date, { full = false } = {}) {
  const riskFlags: RiskFlag[] = allRiskFlags((j.riskFlags ?? []) as RiskFlag[], j, now);
  return {
    id: String(j._id),
    source: j.source,
    sourceName: sourceName(j.source),
    attribution: j.attribution,
    originalUrl: j.originalUrl,
    applyUrl: j.applyUrl,
    company: { name: j.company?.name ?? "", domain: j.company?.domain ?? null, logoUrl: j.company?.logoUrl ?? null },
    title: j.title,
    location: j.location,
    country: j.country ?? null,
    city: j.city ?? null,
    workMode: j.workMode,
    employmentType: j.employmentType,
    experienceMin: j.experienceMin ?? null,
    experienceMax: j.experienceMax ?? null,
    salary: {
      min: j.salary?.min ?? null,
      max: j.salary?.max ?? null,
      currency: j.salary?.currency ?? null,
      period: j.salary?.period ?? null,
      disclosed: Boolean(j.salary?.disclosed),
    },
    skills: j.skills,
    category: j.category,
    postedAt: j.postedAt ?? null,
    deadline: j.deadline ?? null,
    fetchedAt: j.fetchedAt,
    lastVerifiedAt: j.lastVerifiedAt,
    status: j.status,
    duplicateOf: j.duplicateOf ? String(j.duplicateOf) : null,
    match: matchJob(j as Parameters<typeof matchJob>[0], profile),
    riskFlags,
    ...(full ? { description: j.description } : {}),
  };
}

function profileSummary(profile: MatchProfile, source: MatchProfileSource) {
  return {
    hasData: hasProfileData(profile),
    source,
    skills: profile.skills,
    targetRoles: profile.targetRoles,
    weights: MATCH_WEIGHTS,
  };
}

async function refreshMeta() {
  const [lastOk, anyRun] = await Promise.all([
    JobSourceRunModel.findOne({ ok: true }).sort({ finishedAt: -1 }).select("finishedAt").lean(),
    JobSourceRunModel.exists({}),
  ]);
  return { sourcesHaveRun: Boolean(anyRun), lastRefreshedAt: lastOk?.finishedAt ?? null };
}

/* ─────────────────────────────── GET /api/jobs ─────────────────────────────── */

export async function list(req: Request, res: Response) {
  const query = jobListQuerySchema.parse(req.query);
  const { page, limit, sort } = query;
  const now = new Date();
  const filter = buildJobFilter(query, now);
  const { profile, source: profileSource } = await getMatchProfileWithSource(req.userId!);
  const canRank = hasProfileData(profile);
  const appliedSort = sort === "best_match" && !canRank ? "latest" : sort;

  const [total, meta] = await Promise.all([JobListingModel.countDocuments(filter), refreshMeta()]);
  let rows: ListingRow[];
  let ranked: ReturnType<typeof toJobDTO>[] | null = null;

  if (appliedSort === "best_match") {
    const pool = await JobListingModel.find(filter).sort({ postedAt: -1, _id: -1 }).limit(BEST_MATCH_POOL).select(LIST_FIELDS).lean<ListingRow[]>();
    ranked = pool
      .map((j) => toJobDTO(j, profile, now))
      .sort(
        (a, b) =>
          (b.match.overall ?? -1) - (a.match.overall ?? -1) ||
          new Date(b.postedAt ?? 0).getTime() - new Date(a.postedAt ?? 0).getTime() ||
          b.id.localeCompare(a.id),
      );
    rows = [];
  } else {
    const order: Record<string, 1 | -1> = appliedSort === "salary" ? { "salary.annualMax": -1, postedAt: -1, _id: -1 } : { postedAt: -1, _id: -1 };
    rows = await JobListingModel.find(filter)
      .sort(order)
      .skip((page - 1) * limit)
      .limit(limit)
      .select(LIST_FIELDS)
      .lean<ListingRow[]>();
  }

  const pageJobs = ranked ? ranked.slice((page - 1) * limit, page * limit) : rows.map((j) => toJobDTO(j, profile, now));
  const ctx = await loadInsightContext(req.userId!, pageJobs, now);
  const jobs = pageJobs.map((j) => ({ ...j, ...jobInsights(j, ctx) }));
  res.json({
    jobs,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil((ranked && total > BEST_MATCH_POOL ? BEST_MATCH_POOL : total) / limit)),
    sort: appliedSort,
    ...(ranked && total > BEST_MATCH_POOL ? { rankedFrom: BEST_MATCH_POOL } : {}),
    profile: profileSummary(profile, profileSource),
    ...meta,
  });
}

/* ─────────────────────────────── GET /api/jobs/facets ─────────────────────────────── */

type Bucket = { _id: string | null; count: number };

export async function facets(_req: Request, res: Response) {
  const [agg] = await JobListingModel.aggregate<Record<string, Bucket[]> & { total: { count: number }[] }>([
    { $match: VISIBLE },
    {
      $facet: {
        total: [{ $count: "count" }],
        country: [{ $match: { country: { $ne: null } } }, { $sortByCount: "$country" }, { $limit: 60 }],
        workMode: [{ $sortByCount: "$workMode" }],
        employmentType: [{ $sortByCount: "$employmentType" }],
        category: [{ $sortByCount: "$category" }],
        source: [{ $sortByCount: "$source" }],
        currency: [{ $match: { "salary.disclosed": true } }, { $sortByCount: "$salary.currency" }],
        skills: [{ $unwind: "$skills" }, { $sortByCount: "$skills" }, { $limit: 60 }],
        disclosed: [{ $match: { "salary.disclosed": true } }, { $count: "count" }],
        experienceStated: [{ $match: { experienceMin: { $ne: null } } }, { $count: "count" }],
      },
    },
  ]);
  const b = (key: string) => ((agg?.[key] as Bucket[] | undefined) ?? []).filter((x) => x._id !== null).map((x) => ({ value: String(x._id), count: x.count }));
  const count = (key: string) => (agg?.[key] as unknown as { count: number }[] | undefined)?.[0]?.count ?? 0;
  res.json({
    total: count("total"),
    country: b("country"),
    workMode: b("workMode"),
    employmentType: b("employmentType"),
    category: b("category"),
    source: b("source").map((s) => ({ ...s, label: sourceName(s.value) })),
    currency: b("currency"),
    skills: b("skills"),
    withSalary: count("disclosed"),
    withExperience: count("experienceStated"),
    ...(await refreshMeta()),
  });
}

/* ─────────────────────────────── GET /api/jobs/sources ─────────────────────────────── */

type RunRow = { _id: string; last: { startedAt: Date; finishedAt: Date | null; ok: boolean; fetched: number; inserted: number; updated: number; expired: number; error: string | null }; lastOkAt: Date | null };

export async function sources(_req: Request, res: Response) {
  const feeds = buildSources();
  const ids = feeds.map((f) => f.id);
  const [runs, counts] = await Promise.all([
    JobSourceRunModel.aggregate<RunRow>([
      { $match: { feed: { $in: ids } } },
      { $sort: { startedAt: -1 } },
      {
        $group: {
          _id: "$feed",
          last: { $first: { startedAt: "$startedAt", finishedAt: "$finishedAt", ok: "$ok", fetched: "$fetched", inserted: "$inserted", updated: "$updated", expired: "$expired", error: "$error" } },
          lastOkAt: { $max: { $cond: ["$ok", "$finishedAt", null] } },
        },
      },
    ]),
    JobListingModel.aggregate<{ _id: string; active: number; stale: number; expired: number }>([
      {
        $group: {
          _id: "$feed",
          active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
          stale: { $sum: { $cond: [{ $eq: ["$status", "stale"] }, 1, 0] } },
          expired: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const runBy = new Map(runs.map((r) => [r._id, r]));
  const countBy = new Map(counts.map((c) => [c._id, c]));
  const boards = new Map(configuredBoards().map((b) => [`${b.provider}:${b.token}`, b]));

  res.json({
    sources: sourceCatalog().map((s) => ({ ...s, name: SOURCE_INFO[s.id].name, url: SOURCE_INFO[s.id].url })),
    feeds: feeds.map((f) => {
      const r = runBy.get(f.id);
      const c = countBy.get(f.id);
      const board = boards.get(f.id);
      return {
        id: f.id,
        source: f.source,
        name: f.name,
        company: board ? { name: board.name, domain: board.domain, industry: board.industry } : null,
        refreshIntervalMinutes: f.refreshIntervalMinutes,
        lastRun: r?.last ?? null,
        lastSuccessAt: r?.lastOkAt ?? null,
        listings: { active: c?.active ?? 0, stale: c?.stale ?? 0, expired: c?.expired ?? 0 },
      };
    }),
  });
}

/* ─────────────────────────────── GET /api/jobs/:id ─────────────────────────────── */

export async function getOne(req: Request, res: Response) {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw AppError.notFound("Job not found.");
  const job = await JobListingModel.findById(id).lean<ListingRow>();
  if (!job) throw AppError.notFound("Job not found.");
  const now = new Date();
  const { profile, source: profileSource } = await getMatchProfileWithSource(req.userId!);
  const others = await JobListingModel.find({ ...VISIBLE, "company.name": job.company?.name ?? "", _id: { $ne: job._id } } as QueryFilter<JobListing>)
    .sort({ postedAt: -1, _id: -1 })
    .limit(6)
    .select("title location workMode employmentType postedAt category")
    .lean();
  const dto = toJobDTO(job, profile, now, { full: true });
  const ctx = await loadInsightContext(req.userId!, [dto], now);
  res.json({
    job: { ...dto, ...jobInsights(dto, ctx) },
    profile: profileSummary(profile, profileSource),
    moreFromCompany: others.map((o) => ({
      id: String(o._id),
      title: o.title,
      location: o.location,
      workMode: o.workMode,
      employmentType: o.employmentType,
      category: o.category,
      postedAt: o.postedAt ?? null,
    })),
  });
}

/* ─────────────────────────────── Saved searches ─────────────────────────────── */

export async function listSearches(req: Request, res: Response) {
  const items = await SavedSearchModel.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(MAX_SAVED_SEARCHES);
  res.json({ searches: items.map(toSavedSearchDTO) });
}

export async function createSearch(req: Request, res: Response) {
  const { name, filters } = createSavedSearchSchema.parse(req.body);
  // Store only known filter keys, already validated and normalised.
  const parsed = jobFiltersSchema.parse(filters);
  const clean = Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));
  if ((await SavedSearchModel.countDocuments({ userId: req.userId })) >= MAX_SAVED_SEARCHES) {
    throw AppError.badRequest(`You can keep up to ${MAX_SAVED_SEARCHES} saved searches. Delete one first.`);
  }
  const doc = await SavedSearchModel.create({ userId: req.userId, name, filters: clean });
  res.status(201).json({ search: toSavedSearchDTO(doc) });
}

export async function deleteSearch(req: Request, res: Response) {
  const id = String(req.params.id);
  if (!isValidObjectId(id)) throw AppError.notFound("Saved search not found.");
  const result = await SavedSearchModel.deleteOne({ _id: id, userId: req.userId });
  if (!result.deletedCount) throw AppError.notFound("Saved search not found.");
  res.status(204).end();
}

/* ─────────────────────────────── POST /api/jobs/refresh (dev only) ─────────────────────────────── */

export async function refresh(req: Request, res: Response) {
  if (env.isProd) throw AppError.notFound(`Route not found: POST ${req.originalUrl}`);
  const { feeds } = refreshBodySchema.parse(req.body ?? {});
  const result = await refreshJobs({ force: true, feeds });
  res.json(result);
}
