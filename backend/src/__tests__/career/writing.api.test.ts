import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { apiRouter } from "../../routes/index.js";
import { writingRouter } from "../../routes/career/writing.routes.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { connectDB, disconnectDB } from "../../config/db.js";
import { seedDemoData } from "../../services/seed.js";
import { SAMPLE_JOBS, SAMPLE_RESUME } from "../../data/samples.js";

// Same middleware as createApp(), with the career router mounted (routes/index.ts may not wire it yet).
const app = express();
app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());
app.use("/api/career", writingRouter);
app.use("/api", apiRouter);
app.use(errorHandler);

const demo = request.agent(app);
let analysisId = "";

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await demo.post("/api/auth/demo");
  analysisId = (await demo.get("/api/analyses")).body.analyses[0].id;
});
afterAll(disconnectDB);

describe("POST /api/career/cover-letter", () => {
  it("writes a letter from one of the user's analyses (mock mode)", async () => {
    const res = await demo.post("/api/career/cover-letter").send({ analysisId, tone: "friendly", length: "short", company: "Acme" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: "mock", mockReason: "no_key" });
    const { letter, highlights, needsReview } = res.body.result;
    expect(letter.greeting).toBe("Hello Acme team,");
    expect(letter.paragraphs).toHaveLength(3);
    expect(letter.signature).toBe("Aarav Mehta");
    expect(highlights.length).toBeGreaterThan(0);
    expect(needsReview).toEqual([]);
  });

  it("accepts pasted resume + JD", async () => {
    const res = await demo
      .post("/api/career/cover-letter")
      .send({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOBS[0]!.jd, role: "Frontend Engineer", tone: "formal", length: "standard" });
    expect(res.status).toBe(200);
    expect(res.body.result.letter.paragraphs).toHaveLength(4);
    expect(res.body.result.letter.paragraphs[0]).toMatch(/Frontend Engineer/);
  });

  it("validates input", async () => {
    const none = await demo.post("/api/career/cover-letter").send({ tone: "formal" });
    expect(none.status).toBe(400);
    expect(none.body.error.code).toBe("VALIDATION_ERROR");
    expect((await demo.post("/api/career/cover-letter").send({ analysisId, tone: "sarcastic" })).status).toBe(400);
    expect((await demo.post("/api/career/cover-letter").send({ analysisId: "nope" })).status).toBe(400);
    // pasted resume with no JD and no analysis to take one from
    const noJd = await demo.post("/api/career/cover-letter").send({ resumeText: SAMPLE_RESUME });
    expect(noJd.status).toBe(400);
    expect(noJd.body.error.details[0].path).toBe("jobDescription");
  });

  it("enforces auth and analysis ownership", async () => {
    expect((await request(app).post("/api/career/cover-letter").send({ analysisId })).status).toBe(401);
    const stranger = request.agent(app);
    await stranger.post("/api/auth/signup").send({ name: "Stranger", email: "writer-stranger@test.dev", password: "secret123" });
    const res = await stranger.post("/api/career/cover-letter").send({ analysisId });
    expect(res.status).toBe(404);
    expect((await stranger.post("/api/career/cover-letter").send({ analysisId: "0123456789abcdef01234567" })).status).toBe(404);
  });
});

describe("POST /api/career/linkedin", () => {
  const body = {
    headline: "Software Engineer at BrightCart",
    about: "Full stack developer building web apps with React, TypeScript and Node.js. I mentor two junior developers and run code reviews.",
    targetRole: "Frontend Engineer",
    skills: ["React"],
  };

  it("returns 3 headlines, an About section, evidenced skills and tips", async () => {
    const res = await demo.post("/api/career/linkedin").send(body);
    expect(res.status).toBe(200);
    expect(res.body.source).toBe("mock");
    const r = res.body.result;
    expect(r.headlines).toHaveLength(3);
    r.headlines.forEach((h: string) => expect(h.length).toBeLessThanOrEqual(220));
    expect(r.about.length).toBeLessThanOrEqual(2600);
    expect(r.suggestedSkills).toEqual(expect.arrayContaining(["TypeScript", "Node.js"]));
    expect(r.suggestedSkills).not.toContain("React"); // already listed
    expect(r.tips.length).toBeGreaterThan(0);
  });

  it("enforces LinkedIn's length limits", async () => {
    expect((await demo.post("/api/career/linkedin").send({ ...body, headline: "x".repeat(221) })).status).toBe(400);
    expect((await demo.post("/api/career/linkedin").send({ ...body, about: "x".repeat(2601) })).status).toBe(400);
    expect((await demo.post("/api/career/linkedin").send({ ...body, targetRole: "" })).status).toBe(400);
    expect((await request(app).post("/api/career/linkedin").send(body)).status).toBe(401);
  });
});

describe("POST /api/career/offers/compare", () => {
  const offer = (company: string, ctcAnnual: number, fixed: number, extra = {}) => ({
    company,
    role: "SDE 2",
    ctcAnnual,
    fixed,
    location: "Bengaluru",
    workMode: "hybrid",
    ...extra,
  });

  it("returns computed numbers, highlighted rows and a summary", async () => {
    const res = await demo.post("/api/career/offers/compare").send({
      offers: [offer("Alpha", 2_000_000, 1_800_000), offer("Beta", 2_400_000, 1_900_000, { variable: 300_000, joiningBonus: 100_000, workMode: "remote" })],
    });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe("mock");
    const r = res.body.result;
    expect(r.numbers).toHaveLength(2);
    expect(r.rows.find((x: { key: string }) => x.key === "monthlyInHand").bestIndices).toEqual([1]);
    expect(r.summary.prosCons.map((p: { company: string }) => p.company)).toEqual(["Alpha", "Beta"]);
    expect(r.summary.questionsToAskHR.join(" ")).toMatch(/variable/i);
    expect(r.disclaimer).toMatch(/not tax advice/i);
  });

  it("validates offers", async () => {
    expect((await demo.post("/api/career/offers/compare").send({ offers: [offer("Solo", 1_000_000, 900_000)] })).status).toBe(400);
    const four = Array.from({ length: 4 }, (_, i) => offer(`C${i}`, 1_000_000, 900_000));
    expect((await demo.post("/api/career/offers/compare").send({ offers: four })).status).toBe(400);
    const bad = await demo.post("/api/career/offers/compare").send({ offers: [offer("A", 1_000_000, 1_200_000), offer("B", 1_000_000, -5)] });
    expect(bad.status).toBe(400);
    const paths = bad.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["offers.0.fixed", "offers.1.fixed"]));
    expect((await request(app).post("/api/career/offers/compare").send({ offers: [] })).status).toBe(401);
  });
});
