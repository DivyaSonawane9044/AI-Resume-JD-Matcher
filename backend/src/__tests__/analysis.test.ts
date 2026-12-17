import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { seedDemoData } from "../services/seed.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../data/samples.js";
import { makePdf } from "./helpers/makePdf.js";

const app = createApp();
const agent = request.agent(app);
const resumePdf = makePdf(SAMPLE_RESUME.split("\n").filter(Boolean));
const jd = SAMPLE_JOBS[1]!.jd;
const pdf = { filename: "resume.pdf", contentType: "application/pdf" };

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await agent.post("/api/auth/signup").send({ name: "Test User", email: "analysis@test.dev", password: "secret123" });
});
afterAll(disconnectDB);

describe("analyses API (mock AI mode)", () => {
  let id = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/analyses")).status).toBe(401);
  });

  it("analyses an uploaded PDF and returns a full, validated result", async () => {
    const res = await agent.post("/api/analyses").field("jobDescription", jd).attach("resume", resumePdf, pdf);

    expect(res.status).toBe(201);
    const a = res.body.analysis;
    id = a.id;
    expect(a).toMatchObject({ source: "mock", mockReason: "no_key", jobTitle: "Full Stack Developer" });
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(a.result.matchedKeywords).toEqual(expect.arrayContaining(["React", "Node.js", "MongoDB"]));
    expect(a.result.missingKeywords).toEqual(expect.arrayContaining(["Docker", "AWS"]));
    expect(Object.keys(a.result.sections)).toEqual(["skills", "experience", "projects"]);
    expect(a.result.bulletRewrites.length).toBeGreaterThan(0);
  });

  it("lists, fetches and reports stats only for the owner", async () => {
    expect((await agent.get("/api/analyses")).body.analyses).toHaveLength(1);
    expect((await agent.get(`/api/analyses/${id}`)).body.analysis.id).toBe(id);

    const stats = await agent.get("/api/analyses/stats");
    expect(stats.body).toMatchObject({ count: 1 });
    expect(stats.body.trend).toHaveLength(1);

    const other = request.agent(app);
    await other.post("/api/auth/demo");
    expect((await other.get(`/api/analyses/${id}`)).status).toBe(404);
    expect((await other.get("/api/analyses")).body.analyses).toHaveLength(SAMPLE_JOBS.length); // seeded demo data
  });

  it("rejects a non-PDF disguised as .pdf (content sniffing)", async () => {
    const fake = Buffer.from("MZ this is not a pdf ".repeat(20));
    const res = await agent.post("/api/analyses").field("jobDescription", jd).attach("resume", fake, pdf);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/PDF or DOCX/);
  });

  it("rejects unsupported types, oversized files, missing files and short JDs", async () => {
    const txt = await agent
      .post("/api/analyses")
      .field("jobDescription", jd)
      .attach("resume", Buffer.from("hi"), { filename: "cv.txt", contentType: "text/plain" });
    expect(txt.status).toBe(400);

    const big = await agent
      .post("/api/analyses")
      .field("jobDescription", jd)
      .attach("resume", Buffer.alloc(5 * 1024 * 1024 + 10, 1), pdf);
    expect(big.status).toBe(413);

    expect((await agent.post("/api/analyses").field("jobDescription", jd)).status).toBe(400);

    const shortJd = await agent.post("/api/analyses").field("jobDescription", "too short").attach("resume", resumePdf, pdf);
    expect(shortJd.status).toBe(400);
    expect(shortJd.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns an ATS report for the owner only, using the PDF's real page count", async () => {
    const res = await agent.get(`/api/analyses/${id}/ats`);
    expect(res.status).toBe(200);
    expect(res.body.report.checks).toHaveLength(8);
    expect(res.body.report.summary.total).toBe(8);
    const length = res.body.report.checks.find((c: { id: string }) => c.id === "length");
    expect(length.reason).toMatch(/1 page\b/);
    expect(length.reason).not.toMatch(/about/);

    const other = request.agent(app);
    await other.post("/api/auth/demo");
    expect((await other.get(`/api/analyses/${id}/ats`)).status).toBe(404);
    expect((await agent.get("/api/analyses/not-an-id/ats")).status).toBe(404);
  });

  it("deletes an analysis", async () => {
    await agent.delete(`/api/analyses/${id}`).expect(204);
    expect((await agent.get(`/api/analyses/${id}`)).status).toBe(404);
  });
});
