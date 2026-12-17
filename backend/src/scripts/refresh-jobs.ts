/**
 * One job refresh, by hand: `npm run jobs:refresh` (all feeds, forced) or
 * `npm run jobs:refresh -- remotive greenhouse:stripe` (only those feeds).
 * Uses MONGO_URI; without it, an in-memory DB that's thrown away at the end (handy as a smoke test).
 */
import { connectDB, disconnectDB } from "../config/db.js";
import { JobListingModel } from "../models/JobListing.js";
import { refreshJobs } from "../services/jobs/refresh.js";

async function main() {
  const feeds = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const { inMemory } = await connectDB();
  await JobListingModel.syncIndexes();
  const res = await refreshJobs({ force: true, feeds: feeds.length ? feeds : undefined });
  if (res.locked) console.log("Another refresh holds the lock. Try again later.");

  console.table(
    res.runs
      .sort((a, b) => a.feed.localeCompare(b.feed))
      .map((r) => ({ feed: r.feed, ok: r.ok, fetched: r.fetched, inserted: r.inserted, updated: r.updated, expired: r.expired, ms: r.durationMs, error: r.error ?? "" })),
  );
  for (const s of res.skipped) console.log(`skipped ${s.feed}: ${s.reason}`);

  const bySource = await JobListingModel.aggregate<{ _id: string; active: number; visible: number }>([
    { $match: { status: { $ne: "expired" } } },
    { $group: { _id: "$source", active: { $sum: 1 }, visible: { $sum: { $cond: [{ $eq: ["$duplicateOf", null] }, 1, 0] } } } },
    { $sort: { _id: 1 } },
  ]);
  console.table(bySource.map((s) => ({ source: s._id, listings: s.active, visible_after_dedupe: s.visible })));
  if (inMemory) console.log("(in-memory DB: these listings are discarded on exit)");
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
