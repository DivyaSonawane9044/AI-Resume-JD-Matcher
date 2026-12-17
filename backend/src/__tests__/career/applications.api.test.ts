import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { applicationRouter } from "../../routes/career/application.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { ApplicationModel } from "../../models/career/Application.js";

/* Builds a minimal app instead of createApp() so this slice is testable before the router is mounted in routes/index.ts. */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/applications", applicationRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);

beforeAll(async () => {
  await connectDB();
  await ApplicationModel.init(); // build the unique (userId, jobId) index before the idempotency tests
  await alice.post("/api/auth/signup").send({ name: "Alice Tracker", email: "alice@tracker.dev", password: "secret123" });
  await bob.post("/api/auth/signup").send({ name: "Bob Tracker", email: "bob@tracker.dev", password: "secret123" });
});
afterAll(disconnectDB);

describe("applications API", () => {
  let id = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/applications")).status).toBe(401);
    expect((await request(app).post("/api/applications").send({ title: "x", company: "y" })).status).toBe(401);
  });

  it("creates an application with defaults", async () => {
    const res = await alice.post("/api/applications").send({ title: "Frontend Developer", company: "Acme", platform: "LinkedIn" });
    expect(res.status).toBe(201);
    id = res.body.application.id;
    expect(res.body.application).toMatchObject({ title: "Frontend Developer", company: "Acme", stage: "saved", appliedAt: null, repliedAt: null, archived: false });
  });

  it("rejects invalid input with a 400 and field details", async () => {
    const res = await alice.post("/api/applications").send({ title: "", company: "Acme", jobUrl: "javascript:alert(1)", stage: "hired" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["title", "jobUrl", "stage"]));

    expect((await alice.patch(`/api/applications/${id}`).send({})).status).toBe(400);
    expect((await alice.patch(`/api/applications/${id}`).send({ salary: { min: 10, max: 5 } })).status).toBe(400);
  });

  it("is idempotent when saving the same jobId twice", async () => {
    const body = { jobId: "jsearch:123", title: "Backend Engineer", company: "Globex", source: "jsearch", platform: "LinkedIn", jobUrl: "https://example.com/job" };
    const first = await alice.post("/api/applications").send(body);
    const second = await alice.post("/api/applications").send(body);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.application.id).toBe(first.body.application.id);
    // Another user saving the same job gets their own copy.
    expect((await bob.post("/api/applications").send(body)).status).toBe(201);
  });

  it("sets stageChangedAt, appliedAt and repliedAt automatically", async () => {
    const before = (await alice.get("/api/applications")).body.applications.find((a: { id: string }) => a.id === id);

    const applied = await alice.patch(`/api/applications/${id}`).send({ stage: "applied" });
    expect(applied.status).toBe(200);
    expect(applied.body.application.appliedAt).not.toBeNull();
    expect(applied.body.application.repliedAt).toBeNull();
    expect(new Date(applied.body.application.stageChangedAt).getTime()).toBeGreaterThanOrEqual(new Date(before.stageChangedAt).getTime());

    const interview = await alice.patch(`/api/applications/${id}`).send({ stage: "interview" });
    expect(interview.body.application.appliedAt).toBe(applied.body.application.appliedAt); // never overwritten
    expect(interview.body.application.repliedAt).not.toBeNull();

    // Creating straight into a later stage also fills the dates.
    const direct = await alice.post("/api/applications").send({ title: "QA", company: "Initech", stage: "test" });
    expect(direct.body.application.appliedAt).not.toBeNull();
    expect(direct.body.application.repliedAt).not.toBeNull();
  });

  it("updates other fields and merges salary", async () => {
    await alice.patch(`/api/applications/${id}`).send({ salary: { min: 800000, currency: "INR" } });
    const res = await alice.patch(`/api/applications/${id}`).send({ salary: { max: 1200000 }, notes: "Spoke to the recruiter", reminderAt: "2030-01-01T09:00:00.000Z" });
    expect(res.body.application.salary).toEqual({ min: 800000, max: 1200000, currency: "INR" });
    expect(res.body.application.notes).toBe("Spoke to the recruiter");
    expect(res.body.application.reminderAt).toBe("2030-01-01T09:00:00.000Z");
  });

  it("filters by stage and text, and hides archived unless asked", async () => {
    expect((await alice.get("/api/applications?stage=interview")).body.applications.map((a: { id: string }) => a.id)).toEqual([id]);
    expect((await alice.get("/api/applications?q=globex")).body.applications).toHaveLength(1);
    expect((await alice.get("/api/applications?q=.*")).body.applications).toHaveLength(0); // regex chars are escaped
    expect((await alice.get("/api/applications?stage=nope")).status).toBe(400);

    await alice.patch(`/api/applications/${id}`).send({ archived: true });
    expect((await alice.get("/api/applications")).body.applications.some((a: { id: string }) => a.id === id)).toBe(false);
    expect((await alice.get("/api/applications?includeArchived=true")).body.applications.some((a: { id: string }) => a.id === id)).toBe(true);
    await alice.patch(`/api/applications/${id}`).send({ archived: false });
  });

  it("keeps each user's applications private", async () => {
    const bobs = (await bob.get("/api/applications")).body.applications;
    expect(bobs).toHaveLength(1);
    expect(bobs.some((a: { id: string }) => a.id === id)).toBe(false);
    expect((await bob.patch(`/api/applications/${id}`).send({ stage: "offer" })).status).toBe(404);
    expect((await bob.delete(`/api/applications/${id}`)).status).toBe(404);
    expect((await alice.patch("/api/applications/not-an-id").send({ notes: "x" })).status).toBe(404);
  });

  it("returns stats and the weekly report", async () => {
    const stats = await alice.get("/api/applications/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.funnel).toHaveLength(6);
    expect(stats.body).toMatchObject({ total: 3, applied: 2, replied: 2, responseRate: 100 });
    expect(stats.body.platforms).toEqual(expect.arrayContaining([expect.objectContaining({ platform: "LinkedIn", applied: 1, replied: 1 })]));

    const weekly = await alice.get("/api/applications/report/weekly");
    expect(weekly.status).toBe(200);
    expect(weekly.body.report.current).toMatchObject({ applicationsSent: 2, replies: 2, analysesRun: 0, avgScore: null });
    expect(weekly.body.report.nextActions.length).toBeGreaterThan(0);
    expect(weekly.body.report.nextActions.length).toBeLessThanOrEqual(3);

    const bobStats = (await bob.get("/api/applications/stats")).body;
    expect(bobStats.total).toBe(1);
  });

  it("deletes with 204", async () => {
    expect((await alice.delete(`/api/applications/${id}`)).status).toBe(204);
    expect((await alice.delete(`/api/applications/${id}`)).status).toBe(404);
  });
});
