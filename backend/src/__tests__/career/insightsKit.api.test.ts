import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { Types } from "mongoose";
import { connectDB, disconnectDB } from "../../config/db.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { AUTH_COOKIE, signToken } from "../../services/auth.service.js";
import { AnalysisModel } from "../../models/Analysis.js";
import { JobListingModel } from "../../models/JobListing.js";
import { ApplicationModel } from "../../models/career/Application.js";
import { insightsRouter } from "../../routes/career/insights.routes.js";
import { kitRouter } from "../../routes/career/kit.routes.js";

/* The routers on their own app, mounted where routes/index.ts will mount them. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/insights", insightsRouter);
app.use("/api/career/kit", kitRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = new Types.ObjectId().toString();
const as = (userId: string) => ({ Cookie: `${AUTH_COOKIE}=${signToken(userId)}` });
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

let seq = 0;
/** A JobListing document that satisfies the schema's required fields. */
function listing(over: Record<string, unknown> & { title: string; company?: string; source?: string; salary?: [number, number, string?, string?] }) {
  const { title, company = "Acme", source = "greenhouse", salary, ...rest } = over;
  const id = `job-${++seq}`;
  const token = company.toLowerCase().replace(/\s+/g, "");
  const url = `https://boards.greenhouse.io/${token}/jobs/${id}`;
  const now = new Date();
  return {
    source,
    feed: source === "remotive" ? "remotive" : `${source}:${token}`,
    sourceJobId: id,
    originalUrl: url,
    applyUrl: url,
    attribution: { name: `${company} careers (via Greenhouse)`, url },
    company: { name: company, domain: `${token}.com`, logoUrl: null },
    title,
    location: "Bengaluru, India",
    country: "India",
    city: "Bengaluru",
    salary: salary
      ? { min: salary[0], max: salary[1], currency: salary[2] ?? "INR", period: salary[3] ?? "year", disclosed: true }
      : { min: null, max: null, currency: null, period: null, disclosed: false },
    skills: [],
    description: "We are hiring. ".repeat(30),
    postedAt: daysAgo(2),
    firstSeenAt: now,
    fetchedAt: now,
    lastVerifiedAt: now,
    dedupeKey: `${token}|${title.toLowerCase()}|${id}`,
    ...rest,
  };
}

const RESUME = `Priya Sharma
Frontend developer, Bengaluru
- Built a React dashboard with TypeScript used by 1,200 analysts
- Wrote Jest unit tests for the checkout flow and cut bugs in half
- Worked with REST APIs and Node.js services
Skills: React, TypeScript, JavaScript, CSS, Jest, Node.js`;

let reactJobId = "";

beforeAll(async () => {
  await connectDB();
  await ApplicationModel.init();
  const docs = await JobListingModel.insertMany([
    listing({ title: "Frontend Developer", company: "Acme", salary: [1_000_000, 1_400_000], experienceMin: 1, experienceMax: 3 }),
    listing({ title: "Senior Frontend Developer", company: "Acme", salary: [1_800_000, 2_200_000], experienceMin: 5 }),
    listing({ title: "Frontend Developer", company: "Globex", salary: [125_000, 125_000, "INR", "month"], experienceMin: 0, experienceMax: 1 }),
    listing({ title: "Frontend Developer II", company: "Initech", salary: [1_600_000, 1_600_000], experienceMin: 2, experienceMax: 4 }),
    listing({ title: "Frontend Developer", company: "Abroad Inc", salary: [90_000, 110_000, "USD"] }),
    listing({ title: "Frontend Developer", company: "Hidden Pay" }),
    listing({ title: "Frontend Developer", company: "Pune Co", city: "Pune", location: "Pune, India", salary: [5_000_000, 5_000_000] }),
    listing({ title: "Backend Engineer", company: "Acme", salary: [2_000_000, 2_400_000] }),
    listing({ title: "Expired Frontend Developer", company: "Acme", status: "expired", salary: [9_000_000, 9_000_000] }),
    listing({ title: "React Engineer", company: "Lever Co", source: "lever", skills: ["React", "TypeScript"], description: `React engineer building our product UI with TypeScript and GraphQL. ${"Details. ".repeat(60)}` }),
    listing({ title: "Frontend Developer", company: "Board Only", source: "remotive" }),
  ]);
  reactJobId = String(docs.find((d) => d.title === "React Engineer")!._id);
  await AnalysisModel.create({
    userId: alice,
    jobTitle: "Frontend Developer",
    jobDescription: "Frontend developer with React and TypeScript. ".repeat(4),
    resumeFileName: "cv.pdf",
    resumeText: RESUME,
    score: 70,
    result: {},
    source: "mock",
    inputHash: "h",
  });
});
afterAll(disconnectDB);

describe("GET /api/insights/salary", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/insights/salary")).status).toBe(401);
  });

  it("aggregates disclosed salaries for the role and city, in the dominant currency", async () => {
    const res = await request(app).get("/api/insights/salary").query({ q: "frontend developer", city: "Bengaluru" }).set(as(alice));
    expect(res.status).toBe(200);
    // 7 visible frontend listings in Bengaluru (expired and Pune excluded, every source counts), 5 disclose salary, 4 in INR.
    expect(res.body.matchedListings).toBe(7);
    expect(res.body.disclosedListings).toBe(5);
    expect(res.body).toMatchObject({ currency: "INR", count: 4, min: 1_200_000, max: 2_000_000 });
    expect(res.body.median).toBe(1_550_000);
    expect(res.body.sampleSize).toMatch(/^Estimate from 4 listings that disclose salary/);
    expect(res.body.otherCurrencies).toEqual([{ currency: "USD", count: 1 }]);
    expect(res.body.currencyNote).toMatch(/USD/);
    expect(res.body.topCompanies).toEqual([{ company: "Acme", median: 1_600_000, count: 2 }]);
  });

  it("filters by experience band and validates input", async () => {
    const res = await request(app).get("/api/insights/salary").query({ q: "frontend", experience: "5+" }).set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.median).toBeNull();
    expect(res.body.sampleSize).toMatch(/too few/);
    expect((await request(app).get("/api/insights/salary").query({ experience: "ancient" }).set(as(alice))).status).toBe(400);
  });
});

describe("GET /api/insights/companies", () => {
  it("lists only company-board sources, grouped and sorted by matching openings", async () => {
    const res = await request(app).get("/api/insights/companies").query({ q: "react" }).set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.basis).toBe("query");
    const names = res.body.companies.map((c: { company: string }) => c.company);
    expect(names[0]).toBe("Lever Co");
    expect(names).not.toContain("Board Only"); // remotive is a job board, not a company board
    const acme = res.body.companies.find((c: { company: string }) => c.company === "Acme");
    expect(acme).toMatchObject({ openings: 3, matchingOpenings: 0, careersUrl: "https://boards.greenhouse.io/acme" });
    expect(res.body.companies[0]).toMatchObject({ openings: 1, matchingOpenings: 1, careersUrl: "https://jobs.lever.co/leverco" });
    expect(res.body.companies[0].jobs[0]).toMatchObject({ id: reactJobId, matches: true });
  });

  it("falls back to the profile/analysis when there's no search", async () => {
    const res = await request(app).get("/api/insights/companies").set(as(alice));
    expect(res.status).toBe(200);
    expect(["profile", "none"]).toContain(res.body.basis);
    expect(res.body.totalOpenings).toBe(9);
  });
});

describe("POST /api/career/kit (mock mode)", () => {
  it("requires login and a resume", async () => {
    expect((await request(app).post("/api/career/kit").send({})).status).toBe(401);
    const res = await request(app).post("/api/career/kit").set(as(alice)).send({ jobId: reactJobId });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("builds every part for a listing, each labelled mock, and saves to the tracker idempotently", async () => {
    const res = await request(app).post("/api/career/kit").set(as(alice)).send({ jobId: reactJobId, resumeText: RESUME, saveToTracker: true });
    expect(res.status).toBe(200);
    const b = res.body;
    expect(b.job).toEqual({ title: "React Engineer", company: "Lever Co" });
    expect(b.fit.matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(b.fit.missing).toContain("GraphQL");
    expect(b.freshness.label).toBeDefined();
    expect(b.coverLetter).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(b.coverLetter.result.letter.paragraphs.length).toBeGreaterThan(1);
    expect(b.interview).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(b.interview.result.questions).toHaveLength(8);
    expect(b.outreach).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(b.outreach.result.connectionNote.length).toBeLessThanOrEqual(300);
    expect(b.outreach.result.needsReview).toEqual([]);
    expect(b.tracker).toMatchObject({ created: true, application: { jobId: reactJobId, company: "Lever Co", stage: "saved", platform: "Lever" } });

    const again = await request(app).post("/api/career/kit").set(as(alice)).send({ jobId: reactJobId, resumeText: RESUME, saveToTracker: true });
    expect(again.body.tracker).toMatchObject({ created: false, application: { id: b.tracker.application.id } });
    expect(await ApplicationModel.countDocuments({ userId: alice, jobId: reactJobId })).toBe(1);
  });

  it("works with a pasted JD and an analysis, without freshness or tracker", async () => {
    const analysis = await AnalysisModel.findOne({ userId: alice }).lean();
    const res = await request(app)
      .post("/api/career/kit")
      .set(as(alice))
      .send({ analysisId: String(analysis!._id), jobDescription: "Looking for a Frontend Engineer skilled in React, TypeScript and Docker to own our web app.", company: "Nimbus", role: "Frontend Engineer", saveToTracker: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ freshness: null, tracker: null, jobId: null, job: { title: "Frontend Engineer", company: "Nimbus" } });
    expect(res.body.fit.missing).toContain("Docker");
  });

  it("404s for unknown jobs and other users' analyses", async () => {
    const missing = new Types.ObjectId().toString();
    expect((await request(app).post("/api/career/kit").set(as(alice)).send({ jobId: missing, resumeText: RESUME })).status).toBe(404);
    const bob = new Types.ObjectId().toString();
    const analysis = await AnalysisModel.findOne({ userId: alice }).lean();
    expect((await request(app).post("/api/career/kit").set(as(bob)).send({ analysisId: String(analysis!._id), jobId: reactJobId })).status).toBe(404);
  });
});
