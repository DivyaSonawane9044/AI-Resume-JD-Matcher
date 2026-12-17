import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { seedDemoData } from "../../services/seed.js";
import { createCareerTestApp } from "./interviewRoadmapApp.js";

const app = createCareerTestApp();
const demo = request.agent(app);
const stranger = request.agent(app);
let analysisId = "";

const JD =
  "We are hiring a Backend Engineer to build REST APIs with Node.js, Express and MongoDB. Experience with Docker, AWS and CI/CD is a plus.";

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await demo.post("/api/auth/demo");
  await stranger.post("/api/auth/signup").send({ name: "Stranger", email: "stranger-interview@test.dev", password: "secret123" });
  analysisId = (await demo.get("/api/analyses")).body.analyses[0].id;
});
afterAll(disconnectDB);

describe("interview API (mock mode)", () => {
  let sessionId = "";
  let questions: { id: string; type: string; text: string; idealPoints: string[] }[] = [];

  it("creates a session from an analysis with predicted questions", async () => {
    const res = await demo.post("/api/interviews").send({ analysisId, count: 6 });
    expect(res.status).toBe(201);
    const s = res.body.session;
    expect(s).toMatchObject({ status: "active", readiness: 0, source: "mock", mockReason: "no_key", analysisId });
    expect(s.questions).toHaveLength(6);
    expect(s.questions[0]).toMatchObject({ id: "q1", type: expect.stringMatching(/technical|behavioural|hr|role/) });
    expect(s.questions[0].idealPoints.length).toBeGreaterThan(0);
    sessionId = s.id;
    questions = s.questions;
  });

  it("creates a session from a pasted JD", async () => {
    const res = await demo.post("/api/interviews").send({ jobDescription: JD, jobTitle: "Backend Engineer", count: 5, mix: ["technical", "hr"] });
    expect(res.status).toBe(201);
    expect(res.body.session.questions).toHaveLength(5);
    expect(res.body.session.questions.every((q: { type: string }) => ["technical", "hr"].includes(q.type))).toBe(true);
    expect(res.body.session.jobTitle).toBe("Backend Engineer");
  });

  it("validates create input", async () => {
    expect((await demo.post("/api/interviews").send({ count: 6 })).status).toBe(400);
    expect((await demo.post("/api/interviews").send({ jobDescription: JD, count: 3 })).status).toBe(400);
    expect((await demo.post("/api/interviews").send({ jobDescription: JD, count: 11 })).status).toBe(400);
    expect((await demo.post("/api/interviews").send({ jobDescription: "too short" })).status).toBe(400);
    expect((await stranger.post("/api/interviews").send({ analysisId })).status).toBe(404); // not their analysis
  });

  it("answers a question and returns feedback plus updated readiness", async () => {
    const q = questions[0]!;
    const answer =
      "In my last project I built a REST API with Node.js and Express. I designed the routes, added validation and wrote tests with Vitest. " +
      "We deployed it with Docker, which cut setup time for new developers from a day to 20 minutes. Next time I would add monitoring earlier.";
    const res = await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: q.id, answer });
    expect(res.status).toBe(201);
    expect(res.body.answer.feedback.score).toBeGreaterThanOrEqual(0);
    expect(res.body.answer.feedback.score).toBeLessThanOrEqual(10);
    expect(res.body.answer.feedback.star === null).toBe(q.type !== "behavioural");
    expect(res.body.answer).toMatchObject({ questionId: q.id, source: "mock", mockReason: "no_key" });
    expect(res.body.session.answers).toHaveLength(1);
    expect(res.body.session.readiness).toBeGreaterThan(0);

    // answering again replaces the earlier attempt
    const again = await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: q.id, answer: "Short but valid answer." });
    expect(again.body.session.answers).toHaveLength(1);
    expect(again.body.session.readiness).toBeLessThan(res.body.session.readiness);
  });

  it("validates answers", async () => {
    expect((await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: "q1", answer: "too short" })).status).toBe(400);
    expect((await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: "q1", answer: "x".repeat(4001) })).status).toBe(400);
    expect((await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: "q99", answer: "A perfectly fine answer." })).status).toBe(404);
  });

  it("hides sessions from other users", async () => {
    expect((await stranger.get(`/api/interviews/${sessionId}`)).status).toBe(404);
    expect((await stranger.post(`/api/interviews/${sessionId}/answers`).send({ questionId: "q1", answer: "Trying to answer." })).status).toBe(404);
    expect((await stranger.patch(`/api/interviews/${sessionId}/complete`)).status).toBe(404);
    expect((await stranger.delete(`/api/interviews/${sessionId}`)).status).toBe(404);
    expect((await stranger.get("/api/interviews")).body.sessions).toEqual([]);
    expect((await demo.get("/api/interviews/not-an-id")).status).toBe(404);
    expect((await request(app).get("/api/interviews")).status).toBe(401);
  });

  it("lists, completes and deletes", async () => {
    const list = await demo.get("/api/interviews");
    expect(list.body.sessions[0]).toMatchObject({ questionCount: 5 }); // newest first
    expect(list.body.sessions.find((s: { id: string }) => s.id === sessionId)).toMatchObject({ answeredCount: 1, status: "active" });

    const done = await demo.patch(`/api/interviews/${sessionId}/complete`);
    expect(done.status).toBe(200);
    expect(done.body.session.status).toBe("completed");
    expect((await demo.post(`/api/interviews/${sessionId}/answers`).send({ questionId: "q2", answer: "One more answer here." })).status).toBe(409);

    expect((await demo.delete(`/api/interviews/${sessionId}`)).status).toBe(204);
    expect((await demo.get(`/api/interviews/${sessionId}`)).status).toBe(404);
  });
});
