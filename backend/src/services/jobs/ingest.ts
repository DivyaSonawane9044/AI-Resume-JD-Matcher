import type { AnyBulkWriteOperation, Types } from "mongoose";
import { JobListingModel, type JobListing } from "../../models/JobListing.js";
import { JobSourceRunModel } from "../../models/JobSourceRun.js";
import { logger } from "../../utils/logger.js";
import { annualize, completeness, dedupeKey } from "./normalize.js";
import { assessContentRisk } from "./risk.js";
import { SEARCH_RETENTION_DAYS, type JobSource, type NormalizedJob } from "./types.js";

export type RunSummary = {
  feed: string;
  source: string;
  ok: boolean;
  fetched: number;
  inserted: number;
  updated: number;
  expired: number;
  error: string | null;
  durationMs: number;
};

/** Fields written on every fetch (insert or update). */
export function listingFields(job: NormalizedJob, feed: string, now: Date) {
  const s = job.salary;
  return {
    ...job,
    feed,
    salary: { ...s, annualMin: s.disclosed ? annualize(s.min, s.period) : null, annualMax: s.disclosed ? annualize(s.max, s.period) : null },
    fetchedAt: now,
    lastVerifiedAt: now,
    status: "active" as const,
    expiredAt: null,
    dedupeKey: dedupeKey(job.company.name, job.title, job.location),
    completeness: completeness(job),
    riskFlags: assessContentRisk(job),
  };
}

const CHUNK = 500;
const chunks = <T>(arr: T[], n = CHUNK) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

/**
 * Fetches one feed and stores it:
 *  1. upsert every valid listing (unique on source + sourceJobId), refreshing lastVerifiedAt;
 *  2. ONLY if the fetch succeeded: expire this feed's listings that it no longer returns;
 *  3. recompute duplicates for every dedupe key touched.
 * A failed fetch is recorded on the run and changes nothing else.
 */
export async function ingestFeed(source: JobSource, now = new Date()): Promise<RunSummary> {
  const started = Date.now();
  const run = await JobSourceRunModel.create({ feed: source.id, source: source.source, startedAt: now });
  const summary: RunSummary = { feed: source.id, source: source.source, ok: false, fetched: 0, inserted: 0, updated: 0, expired: 0, error: null, durationMs: 0 };

  try {
    const fetchedJobs = await source.fetch();
    // The same id twice in one response: keep the last.
    const jobs = [...new Map(fetchedJobs.map((j) => [`${j.source}:${j.sourceJobId}`, j])).values()];
    summary.fetched = jobs.length;

    for (const part of chunks(jobs)) {
      const ops: AnyBulkWriteOperation[] = part.map((job) => ({
        updateOne: {
          filter: { source: job.source, sourceJobId: job.sourceJobId },
          update: { $set: listingFields(job, source.id, now), $setOnInsert: { firstSeenAt: now, duplicateOf: null } },
          upsert: true,
        },
      }));
      const res = await JobListingModel.bulkWrite(ops, { ordered: false });
      summary.inserted += res.upsertedCount;
      summary.updated += res.matchedCount;
    }

    // Expire what this feed no longer lists. Only reached after a successful fetch.
    // Search APIs only return a sample, so there "missing" means "not seen for SEARCH_RETENTION_DAYS".
    const seen = new Set(jobs.map((j) => j.sourceJobId));
    const absenceFilter =
      source.expiresOnAbsence === false ? { lastVerifiedAt: { $lt: new Date(now.getTime() - SEARCH_RETENTION_DAYS * 86_400_000) } } : {};
    const gone = await JobListingModel.find({ feed: source.id, status: { $ne: "expired" }, ...absenceFilter })
      .select("sourceJobId dedupeKey")
      .lean();
    const toExpire = gone.filter((g) => !seen.has(g.sourceJobId));
    if (toExpire.length) {
      const res = await JobListingModel.updateMany(
        { _id: { $in: toExpire.map((g) => g._id) } },
        { $set: { status: "expired", expiredAt: now } },
      );
      summary.expired = res.modifiedCount;
    }

    const keys = new Set([...jobs.map((j) => dedupeKey(j.company.name, j.title, j.location)), ...toExpire.map((g) => g.dedupeKey)]);
    await recomputeDuplicates([...keys]);
    summary.ok = true;
  } catch (err) {
    summary.error = (err as Error)?.message?.slice(0, 500) || "unknown error";
    logger.warn(`[jobs:${source.id}] refresh failed: ${summary.error}`);
  }

  summary.durationMs = Date.now() - started;
  await JobSourceRunModel.updateOne(
    { _id: run._id },
    {
      $set: {
        finishedAt: new Date(),
        ok: summary.ok,
        fetched: summary.fetched,
        inserted: summary.inserted,
        updated: summary.updated,
        expired: summary.expired,
        error: summary.error,
      },
    },
  );
  return summary;
}

type DupRow = Pick<JobListing, "dedupeKey" | "completeness" | "firstSeenAt" | "duplicateOf"> & { _id: Types.ObjectId };

/**
 * For each key, the most complete non-expired listing stays visible (ties: seen first, then lowest id);
 * the others get duplicateOf = its id. Expired listings never act as the visible copy.
 */
export async function recomputeDuplicates(keys: string[]): Promise<void> {
  for (const part of chunks(keys, 1000)) {
    const rows = await JobListingModel.find({ dedupeKey: { $in: part }, status: { $ne: "expired" } })
      .select("dedupeKey completeness firstSeenAt duplicateOf")
      .lean<DupRow[]>();
    const byKey = new Map<string, DupRow[]>();
    for (const r of rows) byKey.set(r.dedupeKey, [...(byKey.get(r.dedupeKey) ?? []), r]);

    const ops: AnyBulkWriteOperation[] = [];
    for (const group of byKey.values()) {
      group.sort(
        (a, b) =>
          (b.completeness ?? 0) - (a.completeness ?? 0) ||
          new Date(a.firstSeenAt).getTime() - new Date(b.firstSeenAt).getTime() ||
          String(a._id).localeCompare(String(b._id)),
      );
      const [keep, ...rest] = group;
      if (keep!.duplicateOf) ops.push({ updateOne: { filter: { _id: keep!._id }, update: { $set: { duplicateOf: null } } } });
      for (const r of rest) {
        if (String(r.duplicateOf) !== String(keep!._id)) ops.push({ updateOne: { filter: { _id: r._id }, update: { $set: { duplicateOf: keep!._id } } } });
      }
    }
    if (ops.length) await JobListingModel.bulkWrite(ops, { ordered: false });
  }
}

/** Active listings that no source has confirmed for `days` days become stale (shown with a warning). */
export async function markStale(days: number, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  const res = await JobListingModel.updateMany({ status: "active", lastVerifiedAt: { $lt: cutoff } }, { $set: { status: "stale" } });
  return res.modifiedCount;
}
