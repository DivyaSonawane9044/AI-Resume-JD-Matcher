import { env } from "../../config/env.js";
import { JobSourceRunModel } from "../../models/JobSourceRun.js";
import { logger } from "../../utils/logger.js";
import { ingestFeed, markStale, type RunSummary } from "./ingest.js";
import { acquireLock, instanceId, releaseLock, renewLock } from "./lock.js";
import { buildSources } from "./sources/index.js";
import type { JobSource } from "./types.js";

export type RefreshResult = {
  locked: boolean;
  runs: RunSummary[];
  skipped: { feed: string; reason: string }[];
  staleMarked: number;
};

const CONCURRENCY = 4;

/** Latest run (any outcome) per feed: used for "is it due?" so a failing source isn't hammered. */
async function lastRuns(feeds: string[]): Promise<Map<string, Date>> {
  const rows = await JobSourceRunModel.aggregate<{ _id: string; at: Date }>([
    { $match: { feed: { $in: feeds } } },
    { $group: { _id: "$feed", at: { $max: "$startedAt" } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.at]));
}

/**
 * Refreshes feeds under the cross-instance lock.
 *  - default: only feeds whose refreshIntervalMinutes has passed since their last run;
 *  - force: every selected feed, except that minIntervalMinutes (Remotive: 6h) is always honoured;
 *  - maxFeeds: cap per call, so the scheduler spreads a cold start over several ticks.
 */
export async function refreshJobs({
  force = false,
  feeds,
  sources = buildSources(),
  maxFeeds = Infinity,
  now = new Date(),
}: { force?: boolean; feeds?: string[]; sources?: JobSource[]; maxFeeds?: number; now?: Date } = {}): Promise<RefreshResult> {
  const result: RefreshResult = { locked: false, runs: [], skipped: [], staleMarked: 0 };
  if (!(await acquireLock(instanceId))) {
    result.locked = true;
    return result;
  }
  try {
    const selected = feeds?.length ? sources.filter((s) => feeds.includes(s.id)) : sources;
    const last = await lastRuns(selected.map((s) => s.id));
    const due: JobSource[] = [];
    for (const s of selected) {
      const at = last.get(s.id);
      const ageMin = at ? (now.getTime() - at.getTime()) / 60_000 : Infinity;
      if (s.minIntervalMinutes && ageMin < s.minIntervalMinutes) {
        result.skipped.push({ feed: s.id, reason: `fetched ${Math.round(ageMin)} min ago; this source allows one fetch per ${s.minIntervalMinutes} min` });
      } else if (!force && ageMin < s.refreshIntervalMinutes) {
        result.skipped.push({ feed: s.id, reason: "not due yet" });
      } else {
        due.push(s);
      }
    }
    // Never-fetched and most overdue first.
    due.sort((a, b) => (last.get(a.id)?.getTime() ?? 0) - (last.get(b.id)?.getTime() ?? 0));
    const batch = due.slice(0, maxFeeds);
    for (const s of due.slice(maxFeeds)) result.skipped.push({ feed: s.id, reason: "deferred to the next tick" });

    let next = 0;
    const worker = async () => {
      while (next < batch.length) {
        const source = batch[next++]!;
        result.runs.push(await ingestFeed(source));
        await renewLock(instanceId);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, batch.length) }, worker));
    result.staleMarked = await markStale(env.JOBS_STALE_DAYS);
    if (result.runs.length) {
      const failed = result.runs.filter((r) => !r.ok).length;
      logger.info(`[jobs] refreshed ${result.runs.length} feed(s), ${failed} failed, ${result.staleMarked} marked stale`);
    }
    return result;
  } finally {
    await releaseLock(instanceId);
  }
}
