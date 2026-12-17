import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import mongoose, { Types } from "mongoose";
import { connectDB, disconnectDB } from "../../config/db.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { AUTH_COOKIE, signToken } from "../../services/auth.service.js";
import { AnalysisModel } from "../../models/Analysis.js";
import { ProfileModel } from "../../models/Profile.js";
import { JobListingModel } from "../../models/JobListing.js";
import { ApplicationModel } from "../../models/career/Application.js";
import { RoadmapModel } from "../../models/career/Roadmap.js";
import { milestonesRouter } from "../../routes/career/milestones.routes.js";
import { eventsRouter } from "../../routes/career/events.routes.js";
import { positionRouter } from "../../routes/career/position.routes.js";

/* The routers on their own app, mounted where routes/index.ts will mount them. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/milestones", milestonesRouter);
app.use("/api/events", eventsRouter);
app.use("/api/position", positionRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = new Types.ObjectId().toString();
const bob = new Types.ObjectId().toString();
const as = (userId: string) => ({ Cookie: `${AUTH_COOKIE}=${signToken(userId)}` });
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);

const RESUME = `Asha Rao - Frontend developer
Built a React + TypeScript dashboard; responsive CSS and HTML; REST APIs; Git; Jest unit tests.`;

let seq = 0;
function listing(title: string, skills: string[]) {
  const id = `pos-${++seq}`;
  const url = `https://boards.greenhouse.io/acme/jobs/${id}`;
  const now = new Date();
  return {
    source: "greenhouse" as const,
    feed: "greenhouse:acme",
    sourceJobId: id,
    originalUrl: url,
    applyUrl: url,
    attribution: { name: "Acme careers (via Greenhouse)", url },
    company: { name: "Acme", domain: "acme.com", logoUrl: null },
    title,
    skills,
    description: "We are hiring.",
    postedAt: daysFromNow(-3),
    firstSeenAt: now,
    fetchedAt: now,
    lastVerifiedAt: now,
    dedupeKey: `acme|${title.toLowerCase()}|${id}`,
  };
}

beforeAll(async () => {
  await connectDB();
  const uid = new Types.ObjectId(alice);
  await AnalysisModel.create(
    [80, 60].map((score, i) => ({
      userId: uid,
      jobTitle: "Frontend Developer",
      jobDescription: "React developer",
      resumeFileName: "cv.pdf",
      resumeText: RESUME,
      score,
      result: { missingKeywords: [] },
      source: "mock" as const,
      inputHash: `pos-${i}`,
      createdAt: daysFromNow(-1 - i),
    })),
  );
  await ProfileModel.create({
    userId: uid,
    personal: { fullName: "Asha Rao" },
    professional: { totalExperienceYears: 1, currentSalary: 1_200_000, expectedSalary: 2_000_000 },
    preferences: { targetRoles: ["Frontend Developer", "Data Analyst"] },
    skills: [{ name: "React" }, { name: "TypeScript" }, { name: "JavaScript" }],
  });
  await ApplicationModel.create([
    { userId: uid, title: "SDE", company: "Acme", stage: "interview", stageChangedAt: daysFromNow(-2), reminderAt: daysFromNow(5) },
    { userId: uid, title: "QA", company: "Beta", stage: "applied" },
  ]);
  await RoadmapModel.create({
    userId: uid,
    targetRole: "Frontend",
    skills: [{ name: "Accessibility", status: "learned", weekPlan: [{ week: 1, focus: "A11y basics", tasks: ["Read WCAG"] }] }],
    source: "mock",
  });
  await JobListingModel.create(Array.from({ length: 22 }, (_, i) => listing("Frontend Developer", i % 2 ? ["React", "Redux"] : ["React", "Accessibility"])));
});
afterAll(disconnectDB);

describe("GET /api/milestones", () => {
  it("requires auth", async () => {
    expect((await request(app).get("/api/milestones")).status).toBe(401);
  });

  it("returns badges earned from real records, streak and XP", async () => {
    const res = await request(app).get("/api/milestones").set(as(alice));
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.badges.map((b: { id: string }) => [b.id, b]));
    expect(byId["first-analysis"]).toMatchObject({ earned: true, tier: "bronze" });
    expect(byId["ats-75"]).toMatchObject({ earned: true });
    expect(byId["first-application"].earned).toBe(true);
    expect(byId["first-interview"].earned).toBe(true);
    expect(byId["first-offer"].earned).toBe(false);
    expect(byId["skill-learned"]).toMatchObject({ earned: true, earnedAt: null });
    expect(byId["analyses-5"].progress).toEqual({ current: 2, target: 5 });
    // Collections other features haven't registered yet stay locked, never error.
    if (!mongoose.models.VideoResume) expect(byId["video-resume"]).toMatchObject({ earned: false, available: false });
    expect(res.body.xp.xp).toBeGreaterThan(0);
    expect(res.body.streak.longest).toBeGreaterThanOrEqual(1);
  });

  it("a new user has nothing earned", async () => {
    const res = await request(app).get("/api/milestones").set(as(bob));
    expect(res.body.earnedCount).toBe(0);
    expect(res.body.xp.xp).toBe(0);
  });
});

describe("/api/events", () => {
  let eventId = "";

  it("validates input: https links only, end after start", async () => {
    const base = { title: "Hackathon", type: "hackathon", startsAt: daysFromNow(10).toISOString() };
    expect((await request(app).post("/api/events").set(as(alice)).send({ ...base, url: "http://x.dev" })).status).toBe(400);
    expect((await request(app).post("/api/events").set(as(alice)).send({ ...base, url: "javascript:alert(1)" })).status).toBe(400);
    expect((await request(app).post("/api/events").set(as(alice)).send({ ...base, endsAt: daysFromNow(9).toISOString() })).status).toBe(400);
    expect((await request(app).post("/api/events").set(as(alice)).send({ ...base, type: "party" })).status).toBe(400);
  });

  it("creates an event and merges it with tracker and roadmap dates", async () => {
    const created = await request(app)
      .post("/api/events")
      .set(as(alice))
      .send({ title: "Smart India Hackathon", type: "hackathon", startsAt: daysFromNow(10).toISOString(), url: "https://example.com/sih", remindAt: daysFromNow(9).toISOString() });
    expect(created.status).toBe(201);
    eventId = created.body.event.id;
    expect(created.body.event).toMatchObject({ source: "own", readOnly: false });

    const res = await request(app).get("/api/events").set(as(alice));
    expect(res.status).toBe(200);
    const sources = res.body.events.map((e: { source: string }) => e.source);
    expect(sources).toEqual(expect.arrayContaining(["own", "tracker", "roadmap"]));
    const ids = res.body.events.map((e: { id: string }) => e.id);
    expect(ids.some((id: string) => id.endsWith("-reminder"))).toBe(true);
    expect(ids.some((id: string) => id.endsWith("-interview"))).toBe(true);
    const starts = res.body.events.map((e: { startsAt: string }) => Date.parse(e.startsAt));
    expect(starts).toEqual([...starts].sort((a, b) => a - b));

    const narrow = await request(app).get("/api/events").query({ from: daysFromNow(9).toISOString(), to: daysFromNow(11).toISOString() }).set(as(alice));
    expect(narrow.body.events.map((e: { id: string }) => e.id)).toEqual([eventId]);
    expect((await request(app).get("/api/events").query({ from: daysFromNow(5).toISOString(), to: daysFromNow(1).toISOString() }).set(as(alice))).status).toBe(400);
  });

  it("keeps events private to their owner", async () => {
    const theirs = await request(app).get("/api/events").set(as(bob));
    expect(theirs.body.events).toEqual([]);
    expect((await request(app).patch(`/api/events/${eventId}`).set(as(bob)).send({ title: "Mine now" })).status).toBe(404);
    expect((await request(app).delete(`/api/events/${eventId}`).set(as(bob))).status).toBe(404);
    expect((await request(app).patch("/api/events/not-an-id").set(as(alice)).send({ title: "x" })).status).toBe(404);
  });

  it("updates own events and rejects an end before the stored start", async () => {
    const res = await request(app).patch(`/api/events/${eventId}`).set(as(alice)).send({ title: "SIH 2026 finale", notes: "Team of 4" });
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ title: "SIH 2026 finale", notes: "Team of 4" });
    expect((await request(app).patch(`/api/events/${eventId}`).set(as(alice)).send({ endsAt: daysFromNow(1).toISOString() })).status).toBe(400);
  });

  it("exports upcoming events as .ics", async () => {
    const res = await request(app).get("/api/events/ics").set(as(alice));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/calendar/);
    expect(res.headers["content-disposition"]).toMatch(/attachment; filename="career-calendar.ics"/);
    expect(res.text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(res.text).toContain(`UID:${eventId}@resumematch.dev`);
    expect(res.text).toContain("SUMMARY:SIH 2026 finale");
    expect(res.text).toContain("BEGIN:VALARM");
  });

  it("lists discover platforms as links only", async () => {
    const res = await request(app).get("/api/events/discover").set(as(alice));
    expect(res.body.platforms.length).toBeGreaterThanOrEqual(8);
    for (const p of res.body.platforms) expect(p.url).toMatch(/^https:\/\//);
  });

  it("deletes own events", async () => {
    expect((await request(app).delete(`/api/events/${eventId}`).set(as(alice))).status).toBe(204);
    expect((await request(app).delete(`/api/events/${eventId}`).set(as(alice))).status).toBe(404);
  });
});

describe("/api/position (mock mode)", () => {
  it("has no report before the first run", async () => {
    expect((await request(app).get("/api/position/latest").set(as(alice))).body.report).toBeNull();
  });

  it("validates the role list", async () => {
    const six = ["a1", "b1", "c1", "d1", "e1", "f1"];
    expect((await request(app).post("/api/position").set(as(alice)).send({ targetRoles: six })).status).toBe(400);
  });

  it("defaults to the profile's target roles and returns fit estimates with evidence", async () => {
    const res = await request(app).post("/api/position").set(as(alice)).send({});
    expect(res.status).toBe(201);
    const r = res.body.report;
    expect(r).toMatchObject({ source: "mock", mockReason: "no_key", targetRoles: ["Frontend Developer", "Data Analyst"] });
    expect(r.note).toMatch(/Not a ranking against other candidates/);
    const [fe, da] = r.roles;
    expect(fe).toMatchObject({ roleId: "frontend-developer", known: true });
    expect(fe.fit).toBeGreaterThan(da.fit);
    expect(fe.evidence.map((e: { matchedAs: string }) => e.matchedAs)).toEqual(expect.arrayContaining(["React", "TypeScript"]));
    expect(fe.market).toMatchObject({ listingCount: 22 });
    expect(fe.gaps[0].demand).not.toBeNull();
    expect(da.market).toBeNull(); // fewer than 20 listings
    expect(r.bestFit[0].roleId).toBe("frontend-developer");
    expect(JSON.stringify(r)).not.toMatch(/1200000|2000000/); // salary never travels
    expect(r.summary.text).not.toMatch(/chance|probability/i);

    const latest = await request(app).get("/api/position/latest").set(as(alice));
    expect(latest.body.report.id).toBe(r.id);
    expect((await request(app).get("/api/position/latest").set(as(bob))).body.report).toBeNull();
  });

  it("handles an unknown role without inventing requirements", async () => {
    const res = await request(app).post("/api/position").set(as(alice)).send({ targetRoles: ["Underwater basket weaver"] });
    expect(res.status).toBe(201);
    expect(res.body.report.roles[0]).toMatchObject({ known: false, fit: null });
  });

  it("lists the roles that have requirement sets", async () => {
    const res = await request(app).get("/api/position/roles").set(as(alice));
    expect(res.body.roles.length).toBeGreaterThanOrEqual(24);
  });
});
