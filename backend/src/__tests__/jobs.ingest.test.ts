import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { connectDB, disconnectDB } from "../config/db.js";
import { JobListingModel } from "../models/JobListing.js";
import { JobSourceRunModel } from "../models/JobSourceRun.js";
import { JobRefreshLockModel } from "../models/JobRefreshLock.js";
import { ingestFeed, markStale } from "../services/jobs/ingest.js";
import { acquireLock, releaseLock } from "../services/jobs/lock.js";
import { refreshJobs } from "../services/jobs/refresh.js";
import { NO_SALARY } from "../services/jobs/normalize.js";
import { SEARCH_RETENTION_DAYS, type JobSource, type NormalizedJob } from "../services/jobs/types.js";

/** Test inputs for the ingestion pipeline (never served: these tests use their own in-memory DB). */
function job(over: Partial<NormalizedJob> & { sourceJobId: string }): NormalizedJob {
  return {
    source: "greenhouse",
    originalUrl: `https://boards.greenhouse.io/acme/jobs/${over.sourceJobId}`,
    applyUrl: `https://boards.greenhouse.io/acme/jobs/${over.sourceJobId}`,
    attribution: { name: "Acme careers (via Greenhouse)", url: "https://boards.greenhouse.io/acme" },
    company: { name: "Acme", domain: "acme.com", logoUrl: null },
    title: `Engineer ${over.sourceJobId}`,
    location: "Pune, India",
    country: "India",
    city: "Pune",
    workMode: "unknown",
    employmentType: "unknown",
    experienceMin: null,
    experienceMax: null,
    salary: NO_SALARY,
    skills: [],
    description: "Short.",
    category: "Software",
    postedAt: new Date("2026-12-01"),
    deadline: null,
    ...over,
  };
}

function feed(id: string, jobs: () => NormalizedJob[] | Promise<NormalizedJob[]>, over: Partial<JobSource> = {}): JobSource {
  return { id, source: "greenhouse", name: id, refreshIntervalMinutes: 60, fetch: async () => jobs(), ...over };
}

beforeAll(connectDB);
afterAll(disconnectDB);
beforeEach(async () => {
  await Promise.all([JobListingModel.deleteMany({}), JobSourceRunModel.deleteMany({}), JobRefreshLockModel.deleteMany({})]);
});

describe("ingestion", () => {
  it("upserts on source + sourceJobId and records the run", async () => {
    let list = [job({ sourceJobId: "1" }), job({ sourceJobId: "2" }), job({ sourceJobId: "3" })];
    const src = feed("greenhouse:acme", () => list);

    const first = await ingestFeed(src);
    expect(first).toMatchObject({ ok: true, fetched: 3, inserted: 3, updated: 0, expired: 0, error: null });

    list = list.map((j) => ({ ...j, title: `${j.title} (updated)` }));
    const second = await ingestFeed(src);
    expect(second).toMatchObject({ ok: true, fetched: 3, inserted: 0, updated: 3 });
    expect(await JobListingModel.countDocuments()).toBe(3);
    expect((await JobListingModel.findOne({ sourceJobId: "1" }))!.title).toBe("Engineer 1 (updated)");

    const runs = await JobSourceRunModel.find({ feed: "greenhouse:acme" }).sort({ startedAt: 1 });
    expect(runs).toHaveLength(2);
    expect(runs[1]).toMatchObject({ ok: true, fetched: 3, inserted: 0, updated: 3, expired: 0 });
    expect(runs[1]!.finishedAt).toBeInstanceOf(Date);
  });

  it("expires listings missing from the latest SUCCESSFUL fetch only", async () => {
    let mode: "all" | "fewer" | "fail" = "all";
    const src = feed("greenhouse:acme", () => {
      if (mode === "fail") throw new Error("HTTP 503");
      return mode === "all" ? [job({ sourceJobId: "1" }), job({ sourceJobId: "2" })] : [job({ sourceJobId: "1" })];
    });
    await ingestFeed(src);

    mode = "fail";
    const failed = await ingestFeed(src);
    expect(failed).toMatchObject({ ok: false, error: "HTTP 503", expired: 0 });
    expect(await JobListingModel.countDocuments({ status: "active" })).toBe(2);

    mode = "fewer";
    const res = await ingestFeed(src);
    expect(res.expired).toBe(1);
    expect(await JobListingModel.findOne({ sourceJobId: "2" })).toMatchObject({ status: "expired", expiredAt: expect.any(Date) });

    // Back again: re-activated.
    mode = "all";
    await ingestFeed(src);
    expect(await JobListingModel.findOne({ sourceJobId: "2" })).toMatchObject({ status: "active", expiredAt: null });
  });

  it("search APIs (expiresOnAbsence: false) keep missing listings until SEARCH_RETENTION_DAYS pass", async () => {
    let ids = ["1", "2"];
    const src = feed("jsearch", () => ids.map((id) => job({ sourceJobId: id, source: "jsearch" })), { source: "jsearch", expiresOnAbsence: false });
    await ingestFeed(src);

    ids = ["1"]; // "2" rotated out of the search results
    expect((await ingestFeed(src)).expired).toBe(0);
    expect(await JobListingModel.findOne({ sourceJobId: "2" })).toMatchObject({ status: "active" });

    // Not seen again for longer than the retention window: now it expires.
    await JobListingModel.updateOne({ sourceJobId: "2" }, { $set: { lastVerifiedAt: new Date(Date.now() - (SEARCH_RETENTION_DAYS + 1) * 86_400_000) } });
    expect((await ingestFeed(src)).expired).toBe(1);
    expect(await JobListingModel.findOne({ sourceJobId: "2" })).toMatchObject({ status: "expired" });
    expect(await JobListingModel.findOne({ sourceJobId: "1" })).toMatchObject({ status: "active" });
  });

  it("expiry is scoped to the feed: another board's listings are untouched", async () => {
    await ingestFeed(feed("greenhouse:acme", () => [job({ sourceJobId: "1" })]));
    await ingestFeed(feed("greenhouse:other", () => [job({ sourceJobId: "9", company: { name: "Other", domain: null, logoUrl: null } })]));
    await ingestFeed(feed("greenhouse:acme", () => []));
    expect(await JobListingModel.findOne({ sourceJobId: "9" })).toMatchObject({ status: "active" });
    expect(await JobListingModel.findOne({ sourceJobId: "1" })).toMatchObject({ status: "expired" });
  });

  it("dedupes the same opening across sources, keeping the most complete copy visible", async () => {
    const sparse = job({ sourceJobId: "a1", title: "Backend Engineer", location: "Berlin", city: "Berlin" });
    const rich = job({
      sourceJobId: "b1",
      source: "arbeitnow",
      title: "Backend Engineer (m/w/d)",
      location: "berlin",
      city: "Berlin",
      salary: { min: 60000, max: 75000, currency: "EUR", period: "year", disclosed: true },
      experienceMin: 3,
      description: "A much longer and more useful description. ".repeat(20),
    });
    await ingestFeed(feed("greenhouse:acme", () => [sparse]));
    await ingestFeed(feed("arbeitnow", () => [rich], { source: "arbeitnow" }));

    const a = await JobListingModel.findOne({ sourceJobId: "a1" });
    const b = await JobListingModel.findOne({ sourceJobId: "b1" });
    expect(a!.dedupeKey).toBe(b!.dedupeKey);
    expect(b!.duplicateOf).toBeNull();
    expect(String(a!.duplicateOf)).toBe(String(b!._id));

    // The visible copy expires: the other one becomes visible again.
    await ingestFeed(feed("arbeitnow", () => [], { source: "arbeitnow" }));
    expect((await JobListingModel.findOne({ sourceJobId: "a1" }))!.duplicateOf).toBeNull();
  });

  it("stores content warnings and annual salary figures at ingest", async () => {
    await ingestFeed(
      feed("greenhouse:acme", () => [
        job({
          sourceJobId: "r1",
          description: "Selected candidates must pay a registration fee. Contact acme.hr@gmail.com",
          salary: { min: 5000, max: 6000, currency: "INR", period: "month", disclosed: true },
        }),
      ]),
    );
    const doc = await JobListingModel.findOne({ sourceJobId: "r1" });
    expect(doc!.riskFlags.map((f) => f.code).sort()).toEqual(["application_fee", "personal_email"]);
    expect(doc!.salary).toMatchObject({ annualMin: 60000, annualMax: 72000 });
  });

  it("marks listings not verified within N days as stale", async () => {
    await ingestFeed(feed("greenhouse:acme", () => [job({ sourceJobId: "1" })]), new Date("2026-12-01T00:00:00Z"));
    expect(await markStale(3, new Date("2026-12-03T00:00:00Z"))).toBe(0);
    expect(await markStale(3, new Date("2026-12-05T00:00:00Z"))).toBe(1);
    expect(await JobListingModel.findOne({ sourceJobId: "1" })).toMatchObject({ status: "stale" });
  });
});

describe("refresh lock and scheduling rules", () => {
  it("only one holder at a time; an expired lease can be taken over", async () => {
    const now = new Date();
    expect(await acquireLock("instance-a", 60_000, now)).toBe(true);
    expect(await acquireLock("instance-b", 60_000, now)).toBe(false);
    expect(await acquireLock("instance-b", 60_000, new Date(now.getTime() + 61_000))).toBe(true);
    await releaseLock("instance-b");
    expect(await acquireLock("instance-a", 60_000)).toBe(true);
    await releaseLock("instance-a");
  });

  it("refreshJobs reports when another instance holds the lock", async () => {
    await JobRefreshLockModel.create({ _id: "jobs-refresh", owner: "someone-else", lockedUntil: new Date(Date.now() + 60_000), acquiredAt: new Date() });
    const res = await refreshJobs({ sources: [feed("greenhouse:acme", () => [job({ sourceJobId: "1" })])] });
    expect(res).toMatchObject({ locked: true, runs: [] });
  });

  it("honours a source's minimum interval even when forced (Remotive: 6h)", async () => {
    let calls = 0;
    const remotiveLike = feed("remotive", () => (calls++, [job({ sourceJobId: "1", source: "remotive" })]), {
      source: "remotive",
      refreshIntervalMinutes: 360,
      minIntervalMinutes: 360,
    });
    expect((await refreshJobs({ force: true, sources: [remotiveLike] })).runs).toHaveLength(1);
    const again = await refreshJobs({ force: true, sources: [remotiveLike] });
    expect(again.runs).toHaveLength(0);
    expect(again.skipped[0]!.reason).toMatch(/one fetch per 360 min/);
    expect(calls).toBe(1);
  });

  it("skips feeds that aren't due unless forced", async () => {
    const src = feed("greenhouse:acme", () => [job({ sourceJobId: "1" })]);
    await refreshJobs({ sources: [src] });
    expect((await refreshJobs({ sources: [src] })).skipped).toEqual([{ feed: "greenhouse:acme", reason: "not due yet" }]);
    expect((await refreshJobs({ sources: [src], force: true })).runs).toHaveLength(1);
  });
});
