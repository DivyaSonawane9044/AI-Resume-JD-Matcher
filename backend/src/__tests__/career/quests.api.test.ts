import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { QuizAttemptModel } from "../../models/career/QuizAttempt.js";
import { PERSONALITY_ITEMS } from "../../data/career/personalityItems.js";
import { createQuestsTestApp } from "./questsApp.js";

const app = createQuestsTestApp();
const user = request.agent(app);
const stranger = request.agent(app);

beforeAll(async () => {
  await connectDB();
  await user.post("/api/auth/signup").send({ name: "Quest User", email: "quest-user@test.dev", password: "secret123" });
  await stranger.post("/api/auth/signup").send({ name: "Stranger", email: "quest-stranger@test.dev", password: "secret123" });
});
afterAll(disconnectDB);

type ClientQuestion = { id: string; text: string; options: string[]; topic: string; answerIndex?: number; explanation?: string };

describe("quests API", () => {
  let attemptId = "";
  let questions: ClientQuestion[] = [];

  it("requires login", async () => {
    expect((await request(app).post("/api/quests/start").send({ track: "aptitude" })).status).toBe(401);
  });

  it("starts a bank quiz without leaking answers", async () => {
    const res = await user.post("/api/quests/start").send({ track: "aptitude", count: 5, source: "bank" });
    expect(res.status).toBe(201);
    expect(res.body.timeLimitSec).toBe(5 * 75);
    expect(res.body.attemptId).toBe(res.body.attempt.id);
    const a = res.body.attempt;
    expect(a).toMatchObject({ status: "in_progress", track: "aptitude", source: "bank", total: 5, result: null });
    expect(a.questions).toHaveLength(5);
    expect(a.remainingSec).toBeGreaterThan(5 * 75 - 5);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/answerIndex|explanation/);
    attemptId = a.id;
    questions = a.questions;

    const again = await user.get(`/api/quests/${attemptId}`);
    expect(again.status).toBe(200);
    expect(JSON.stringify(again.body)).not.toMatch(/answerIndex|explanation/);
  });

  it("starts an AI quiz, falling back to the bank (mock) without a key", async () => {
    const res = await user.post("/api/quests/start").send({ track: "engineering", count: 6, source: "ai", difficulty: "easy" });
    expect(res.status).toBe(201);
    expect(res.body.attempt).toMatchObject({ requestedSource: "ai", source: "mock", mockReason: "no_key", total: 6 });
  });

  it("supports custom topics (AI) and rejects custom bank quizzes with no matching questions", async () => {
    const ai = await user.post("/api/quests/start").send({ track: "custom", topic: "Kubernetes operators", count: 5, source: "ai" });
    expect(ai.status).toBe(201);
    expect(ai.body.attempt.total).toBe(5);
    const bank = await user.post("/api/quests/start").send({ track: "custom", topic: "Kubernetes operators", count: 5, source: "bank" });
    expect(bank.status).toBe(400);
  });

  it("validates start input", async () => {
    expect((await user.post("/api/quests/start").send({ track: "aptitude", count: 4 })).status).toBe(400);
    expect((await user.post("/api/quests/start").send({ track: "aptitude", count: 21 })).status).toBe(400);
    expect((await user.post("/api/quests/start").send({ track: "astrology" })).status).toBe(400);
    expect((await user.post("/api/quests/start").send({ track: "custom" })).status).toBe(400);
  });

  it("hides other users' attempts (404)", async () => {
    expect((await stranger.get(`/api/quests/${attemptId}`)).status).toBe(404);
    expect((await stranger.post(`/api/quests/${attemptId}/submit`).send({ responses: [], durationSec: 10 })).status).toBe(404);
    expect((await user.get("/api/quests/not-an-id")).status).toBe(404);
  });

  it("grades server-side and returns explanations and a topic breakdown", async () => {
    const stored = await QuizAttemptModel.findById(attemptId).lean();
    const answers = new Map(stored!.questions.map((q) => [q.id, q.answerIndex]));
    // First three right, fourth wrong, fifth unanswered.
    const responses = questions.map((q, i) => ({
      questionId: q.id,
      choiceIndex: i < 3 ? answers.get(q.id)! : i === 3 ? (answers.get(q.id)! + 1) % 4 : null,
    }));
    const res = await user.post(`/api/quests/${attemptId}/submit`).send({ responses, durationSec: 120 });
    expect(res.status).toBe(200);
    const a = res.body.attempt;
    expect(a.status).toBe("submitted");
    expect(a.result).toMatchObject({ correct: 3, total: 5, score: 60 });
    expect(a.result.durationSec).toBeLessThanOrEqual(120);
    expect(a.questions.map((q: { correct: boolean }) => q.correct)).toEqual([true, true, true, false, false]);
    expect(a.questions[0].explanation.length).toBeGreaterThan(0);
    expect(a.questions[4].choiceIndex).toBeNull();
    const breakdownTotal = a.result.topicBreakdown.reduce((s: number, t: { total: number }) => s + t.total, 0);
    expect(breakdownTotal).toBe(5);
  });

  it("rejects a second submit (409)", async () => {
    const res = await user.post(`/api/quests/${attemptId}/submit`).send({ responses: [], durationSec: 5 });
    expect(res.status).toBe(409);
  });

  it("lists history and stats from real attempts", async () => {
    const hist = await user.get("/api/quests/history");
    expect(hist.status).toBe(200);
    expect(hist.body.attempts.length).toBeGreaterThanOrEqual(3);
    expect(hist.body.attempts.find((a: { id: string }) => a.id === attemptId)).toMatchObject({ status: "submitted", score: 60 });

    const stats = await user.get("/api/quests/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.totalAttempts).toBe(1);
    expect(stats.body.tracks.find((t: { track: string }) => t.track === "aptitude")).toMatchObject({ attempts: 1, best: 60, average: 60 });

    const strangerStats = await stranger.get("/api/quests/stats");
    expect(strangerStats.body.totalAttempts).toBe(0);
  });
});

describe("personality API", () => {
  it("serves items without dimensions or reverse flags", async () => {
    const res = await user.get("/api/personality/items");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(30);
    expect(JSON.stringify(res.body.items)).not.toMatch(/reverse|dimension/);
    expect(res.body.disclaimer).toMatch(/not a psychological or clinical assessment/);
  });

  it("returns null before the test is taken, then saves and replaces the latest result", async () => {
    expect((await user.get("/api/personality/latest")).body.result).toBeNull();

    const answers = PERSONALITY_ITEMS.map((i) => ({ itemId: i.id, value: i.reverse ? 1 : 5 }));
    const res = await user.post("/api/personality/submit").send({ answers });
    expect(res.status).toBe(201);
    expect(res.body.result.dimensions).toHaveLength(5);
    expect(res.body.result.dimensions.every((d: { score: number }) => d.score === 100)).toBe(true);
    expect(res.body.result.strengths.length).toBeGreaterThan(0);

    const retake = PERSONALITY_ITEMS.map((i) => ({ itemId: i.id, value: 3 }));
    await user.post("/api/personality/submit").send({ answers: retake });
    const latest = await user.get("/api/personality/latest");
    expect(latest.body.result.dimensions.every((d: { score: number }) => d.score === 50)).toBe(true);
  });

  it("requires every item exactly once", async () => {
    const partial = PERSONALITY_ITEMS.slice(0, 29).map((i) => ({ itemId: i.id, value: 3 }));
    expect((await user.post("/api/personality/submit").send({ answers: partial })).status).toBe(400);
    const dup = [...partial, { itemId: PERSONALITY_ITEMS[0]!.id, value: 3 }];
    expect((await user.post("/api/personality/submit").send({ answers: dup })).status).toBe(400);
    const outOfRange = PERSONALITY_ITEMS.map((i) => ({ itemId: i.id, value: 6 }));
    expect((await user.post("/api/personality/submit").send({ answers: outOfRange })).status).toBe(400);
  });
});

describe("scorecard API", () => {
  it("summarises only the user's own data and marks missing parts as null", async () => {
    const res = await user.get("/api/scorecard");
    expect(res.status).toBe(200);
    const s = res.body.scorecard;
    expect(s.quests.totalAttempts).toBe(1);
    expect(s.personality.dimensions).toHaveLength(5);
    expect(s.resume).toBeNull();
    expect(s.interview).toBeNull();

    const other = (await stranger.get("/api/scorecard")).body.scorecard;
    expect(other.quests.totalAttempts).toBe(0);
    expect(other.personality).toBeNull();
  });
});
