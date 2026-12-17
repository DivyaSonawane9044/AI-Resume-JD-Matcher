import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { Types } from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { jobsRouter } from "../routes/jobs.routes.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { AUTH_COOKIE, signToken } from "../services/auth.service.js";
import { AnalysisModel } from "../models/Analysis.js";
import { JobListingModel } from "../models/JobListing.js";
import { ingestFeed } from "../services/jobs/ingest.js";
import { NO_SALARY } from "../services/jobs/normalize.js";
import type { JobSource, NormalizedJob } from "../services/jobs/types.js";

/** The router on its own app (the integrator mounts it at /api/jobs in routes/index.ts). */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/jobs", jobsRouter);
app.use(errorHandler);

const alice = new Types.ObjectId().toString(); // has a resume analysis
const bob = new Types.ObjectId().toString(); // has nothing yet
const as = (userId: string) => ({ Cookie: `${AUTH_COOKIE}=${signToken(userId)}` });
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

/** Pipeline test inputs, stored in this test's own in-memory DB. */
function job(over: Partial<NormalizedJob> & { sourceJobId: string; title: string }): NormalizedJob {
  return {
    source: "greenhouse",
    originalUrl: `https://boards.greenhouse.io/acme/jobs/${over.sourceJobId}`,
    applyUrl: `https://boards.greenhouse.io/acme/jobs/${over.sourceJobId}`,
    attribution: { name: "Acme careers (via Greenhouse)", url: "https://boards.greenhouse.io/acme" },
    company: { name: "Acme", domain: "acme.com", logoUrl: null },
    location: "Pune, Maharashtra, India",
    country: "India",
    city: "Pune",
    workMode: "unknown",
    employmentType: "full_time",
    experienceMin: null,
    experienceMax: null,
    salary: NO_SALARY,
    skills: [],
    description: "Role description.",
    category: "Software",
    postedAt: daysAgo(2),
    deadline: null,
    ...over,
  };
}
const feed = (id: string, source: NormalizedJob["source"], jobs: NormalizedJob[]): JobSource => ({ id, source, name: id, refreshIntervalMinutes: 60, fetch: async () => jobs });

const inr = (min: number, max: number) => ({ min, max, currency: "INR", period: "year" as const, disclosed: true });

beforeAll(async () => {
  await connectDB();
  await JobListingModel.syncIndexes(); // the text index
  await AnalysisModel.create({
    userId: alice,
    jobTitle: "Backend Developer",
    jobDescription: "x".repeat(100),
    resumeFileName: "cv.pdf",
    resumeText: "Backend developer. Node.js, Express, MongoDB, Docker, REST APIs.",
    score: 70,
    result: {},
    source: "mock",
    inputHash: "h",
  });
  await ingestFeed(
    feed("greenhouse:acme", "greenhouse", [
      job({ sourceJobId: "be", title: "Backend Engineer", skills: ["Node.js", "MongoDB", "Docker"], category: "Backend", workMode: "hybrid", experienceMin: 2, experienceMax: 4, salary: inr(1_500_000, 2_500_000), postedAt: daysAgo(5) }),
      job({ sourceJobId: "fe", title: "Frontend Engineer", skills: ["React", "TypeScript", "CSS"], category: "Frontend", workMode: "remote", location: "Remote - India", city: null, postedAt: daysAgo(1) }),
      job({ sourceJobId: "java", title: "Java Developer", skills: ["Java", "Spring Boot", "MongoDB"], category: "Java", workMode: "onsite", experienceMin: 5, salary: inr(3_000_000, 4_000_000), postedAt: daysAgo(10) }),
      job({ sourceJobId: "intern", title: "Software Engineering Intern", skills: ["Python"], employmentType: "internship", experienceMin: 0, experienceMax: 1, postedAt: daysAgo(40) }),
      job({ sourceJobId: "fee", title: "Data Analyst", category: "Data Analyst", skills: ["SQL"], description: "Pay a registration fee to apply.", location: "Bengaluru, India", city: "Bengaluru", postedAt: daysAgo(3) }),
    ]),
  );
  await ingestFeed(
    feed("remotive", "remotive", [
      job({
        source: "remotive",
        sourceJobId: "r1",
        title: "Node.js Backend Developer",
        company: { name: "Globex", domain: null, logoUrl: null },
        skills: ["Node.js", "Express", "MongoDB", "REST APIs"],
        category: "Backend",
        workMode: "remote",
        location: "Remote (Worldwide)",
        city: null,
        country: null,
        salary: { min: 60_000, max: 80_000, currency: "USD", period: "year", disclosed: true },
        attribution: { name: "Remotive", url: "https://remotive.com/remote-jobs/x-r1" },
        originalUrl: "https://remotive.com/remote-jobs/x-r1",
        applyUrl: "https://remotive.com/remote-jobs/x-r1",
        postedAt: daysAgo(0.5),
      }),
      // Same opening as Acme's "Backend Engineer" in Pune, less complete: hidden as a duplicate.
      job({ source: "remotive", sourceJobId: "dup", title: "Backend Engineer", originalUrl: "https://remotive.com/dup", applyUrl: "https://remotive.com/dup" }),
    ]),
  );
});
afterAll(disconnectDB);

describe("GET /api/jobs", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/jobs")).status).toBe(401);
  });

  it("ranks by best match for a user with a resume analysis, with breakdown and warnings on each job", async () => {
    const res = await request(app).get("/api/jobs").set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ sort: "best_match", total: 6, page: 1, sourcesHaveRun: true, profile: { hasData: true, targetRoles: ["Backend Developer"] } });
    const ids = res.body.jobs.map((j: { title: string }) => j.title);
    expect(ids[0]).toBe("Node.js Backend Developer"); // 4/4 skills + role
    const overall = res.body.jobs.map((j: { match: { overall: number | null } }) => j.match.overall ?? -1);
    expect(overall).toEqual([...overall].sort((a, b) => b - a));

    const top = res.body.jobs[0];
    expect(top.match.skills).toMatchObject({ score: 100, matched: ["Node.js", "Express", "MongoDB", "REST APIs"], missing: [] });
    expect(top.match.salary).toMatchObject({ score: null }); // no salary preference: excluded, not guessed
    expect(top).toMatchObject({ source: "remotive", sourceName: "Remotive", attribution: { name: "Remotive" } });
    expect(top.description).toBeUndefined(); // list payload stays small

    const fee = res.body.jobs.find((j: { title: string }) => j.title === "Data Analyst");
    expect(fee.riskFlags).toEqual([expect.objectContaining({ code: "application_fee", severity: "high" })]);
  });

  it("hides duplicates and falls back to latest when the user has no profile data", async () => {
    const res = await request(app).get("/api/jobs").set(as(bob));
    expect(res.body).toMatchObject({ sort: "latest", profile: { hasData: false } });
    expect(res.body.jobs.map((j: { title: string }) => j.title)).toEqual([
      "Node.js Backend Developer",
      "Frontend Engineer",
      "Data Analyst",
      "Backend Engineer",
      "Java Developer",
      "Software Engineering Intern",
    ]);
    expect(res.body.jobs.every((j: { match: { overall: null } }) => j.match.overall === null)).toBe(true);
  });

  it("paginates (limit ≤ 50)", async () => {
    const p2 = await request(app).get("/api/jobs?sort=latest&limit=2&page=2").set(as(bob));
    expect(p2.body).toMatchObject({ page: 2, limit: 2, total: 6, totalPages: 3 });
    expect(p2.body.jobs.map((j: { title: string }) => j.title)).toEqual(["Data Analyst", "Backend Engineer"]);
    expect((await request(app).get("/api/jobs?limit=51").set(as(bob))).status).toBe(400);
    expect((await request(app).get("/api/jobs?page=0").set(as(bob))).status).toBe(400);
  });

  it("sorts by salary (disclosed first, highest annual first)", async () => {
    const res = await request(app).get("/api/jobs?sort=salary&currency=INR").set(as(bob));
    expect(res.body.jobs.map((j: { title: string }) => j.title)).toEqual(["Java Developer", "Backend Engineer"]);
  });

  const titles = async (qs: string) => (await request(app).get(`/api/jobs?sort=latest&${qs}`).set(as(bob))).body.jobs.map((j: { title: string }) => j.title);

  it.each([
    ["workMode=remote", ["Node.js Backend Developer", "Frontend Engineer"]],
    ["workMode=remote&workMode=onsite", ["Node.js Backend Developer", "Frontend Engineer", "Java Developer"]],
    ["workMode=remote,hybrid", ["Node.js Backend Developer", "Frontend Engineer", "Backend Engineer"]],
    ["category=Backend", ["Node.js Backend Developer", "Backend Engineer"]],
    ["employmentType=internship", ["Software Engineering Intern"]],
    ["country=india", ["Frontend Engineer", "Data Analyst", "Backend Engineer", "Java Developer", "Software Engineering Intern"]],
    ["city=bengaluru", ["Data Analyst"]],
    ["experience=fresher", ["Software Engineering Intern"]],
    ["experience=3-5", ["Backend Engineer", "Java Developer"]],
    ["experience=5%2B", ["Java Developer"]],
    ["experience=0-1", ["Software Engineering Intern"]],
    ["salaryMin=2000000&currency=INR", ["Backend Engineer", "Java Developer"]],
    ["salaryMax=2000000&currency=INR", ["Backend Engineer"]],
    ["disclosedOnly=true", ["Node.js Backend Developer", "Backend Engineer", "Java Developer"]],
    ["postedWithin=1", ["Node.js Backend Developer"]],
    ["postedWithin=7", ["Node.js Backend Developer", "Frontend Engineer", "Data Analyst", "Backend Engineer"]],
    ["source=remotive", ["Node.js Backend Developer"]],
    ["skills=mongodb", ["Node.js Backend Developer", "Backend Engineer", "Java Developer"]],
    ["skills=React&skills=Python", ["Frontend Engineer", "Software Engineering Intern"]],
    ["q=java", ["Java Developer"]],
    ["q=backend&category=Backend&workMode=hybrid", ["Backend Engineer"]],
  ])("filter %s", async (qs, expected) => {
    expect(await titles(qs)).toEqual(expected);
  });

  it("rejects unknown filter values", async () => {
    expect((await request(app).get("/api/jobs?workMode=space").set(as(bob))).status).toBe(400);
    expect((await request(app).get("/api/jobs?postedWithin=2").set(as(bob))).status).toBe(400);
    expect((await request(app).get("/api/jobs?sort=random").set(as(bob))).status).toBe(400);
  });
});

describe("GET /api/jobs/:id, /facets, /sources", () => {
  it("returns detail with description, match, warnings and other openings at the company", async () => {
    const be = await JobListingModel.findOne({ sourceJobId: "be" });
    const res = await request(app).get(`/api/jobs/${be!.id}`).set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.job).toMatchObject({ title: "Backend Engineer", description: "Role description.", status: "active" });
    expect(res.body.job.match.experience).toMatchObject({ score: null, reason: expect.stringMatching(/experience aren't known/) });
    expect(res.body.moreFromCompany.map((o: { title: string }) => o.title)).toEqual(["Frontend Engineer", "Data Analyst", "Java Developer", "Software Engineering Intern"]);

    const dup = await JobListingModel.findOne({ sourceJobId: "dup" });
    const dupRes = await request(app).get(`/api/jobs/${dup!.id}`).set(as(alice));
    expect(dupRes.body.job.duplicateOf).toBe(be!.id);
    expect(dupRes.body.job.riskFlags).toEqual([expect.objectContaining({ code: "duplicate_listing", severity: "info" })]);

    expect((await request(app).get("/api/jobs/not-an-id").set(as(alice))).status).toBe(404);
    expect((await request(app).get(`/api/jobs/${new Types.ObjectId()}`).set(as(alice))).status).toBe(404);
  });

  it("facets count visible listings only", async () => {
    const res = await request(app).get("/api/jobs/facets").set(as(bob));
    expect(res.body.total).toBe(6);
    expect(res.body.source).toEqual(
      expect.arrayContaining([
        { value: "greenhouse", count: 5, label: "Greenhouse" },
        { value: "remotive", count: 1, label: "Remotive" },
      ]),
    );
    expect(res.body.workMode).toEqual(expect.arrayContaining([{ value: "remote", count: 2 }]));
    expect(res.body.currency).toEqual(expect.arrayContaining([{ value: "INR", count: 2 }, { value: "USD", count: 1 }]));
    expect(res.body.skills).toEqual(expect.arrayContaining([{ value: "MongoDB", count: 3 }]));
  });

  it("reports source health and which sources need credentials", async () => {
    const res = await request(app).get("/api/jobs/sources").set(as(bob));
    expect(res.status).toBe(200);
    expect(res.body.sources.find((s: { id: string }) => s.id === "adzuna")).toMatchObject({ configured: false, needs: "ADZUNA_APP_ID and ADZUNA_APP_KEY" });
    const remotive = res.body.feeds.find((f: { id: string }) => f.id === "remotive");
    expect(remotive).toMatchObject({ lastRun: { ok: true, fetched: 2, inserted: 2 }, listings: { active: 2 }, refreshIntervalMinutes: 360 });
  });
});

describe("saved searches", () => {
  it("are private to their owner", async () => {
    const created = await request(app)
      .post("/api/jobs/searches")
      .set(as(alice))
      .send({ name: "Remote backend", filters: { workMode: ["remote"], category: "Backend", q: "", junk: "ignored" } });
    expect(created.status).toBe(201);
    expect(created.body.search).toMatchObject({ name: "Remote backend", filters: { workMode: ["remote"], category: ["Backend"], sort: "best_match" } });
    expect(created.body.search.filters).not.toHaveProperty("junk");
    const id = created.body.search.id;

    expect((await request(app).get("/api/jobs/searches").set(as(alice))).body.searches).toHaveLength(1);
    expect((await request(app).get("/api/jobs/searches").set(as(bob))).body.searches).toHaveLength(0);
    expect((await request(app).delete(`/api/jobs/searches/${id}`).set(as(bob))).status).toBe(404);
    expect((await request(app).delete(`/api/jobs/searches/${id}`).set(as(alice))).status).toBe(204);
    expect((await request(app).get("/api/jobs/searches").set(as(alice))).body.searches).toHaveLength(0);
  });

  it("validates name and filters", async () => {
    expect((await request(app).post("/api/jobs/searches").set(as(alice)).send({ name: "", filters: {} })).status).toBe(400);
    expect((await request(app).post("/api/jobs/searches").set(as(alice)).send({ name: "x", filters: { workMode: ["moon"] } })).status).toBe(400);
    expect((await request(app).post("/api/jobs/searches").send({ name: "x" })).status).toBe(401);
  });
});
