import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { codeRouter } from "../../routes/career/code.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { CODING_PROBLEMS, findProblem } from "../../data/career/codingProblems.js";
import { CodeSnippetModel } from "../../models/career/CodeSnippet.js";
import { UserModel } from "../../models/User.js";

/* Minimal app with the router mounted the way routes/index.ts will mount it. */
const app = express();
app.use(express.json({ limit: "200kb" }));
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/code", codeRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);
const twoSum = findProblem("two-sum")!;
const TOTAL = twoSum.examples.length + twoSum.tests.length;

beforeAll(async () => {
  await connectDB();
  await alice.post("/api/auth/signup").send({ name: "Asha Rao", email: "asha@code.dev", password: "secret123" });
  await bob.post("/api/auth/signup").send({ name: "Bob Stone", email: "bob@code.dev", password: "secret123" });
});
afterAll(disconnectDB);

describe("Code Quest API", () => {
  it("requires login everywhere", async () => {
    for (const path of ["/api/code/problems", "/api/code/problems/two-sum", "/api/code/problems/two-sum/tests", "/api/code/stats", "/api/code/snippets"]) {
      expect((await request(app).get(path)).status, path).toBe(401);
    }
    expect((await request(app).post("/api/code/submissions").send({})).status).toBe(401);
  });

  it("lists problems without statements or tests", async () => {
    const res = await alice.get("/api/code/problems");
    expect(res.status).toBe(200);
    expect(res.body.problems).toHaveLength(CODING_PROBLEMS.length);
    const first = res.body.problems[0];
    expect(first).toMatchObject({ slug: "two-sum", difficulty: "easy", solved: false, attempted: false, testCount: TOTAL });
    expect(first.tests).toBeUndefined();
    expect(first.statement).toBeUndefined();
  });

  it("serves one problem with visible examples only", async () => {
    const res = await alice.get("/api/code/problems/two-sum");
    expect(res.status).toBe(200);
    expect(res.body.problem).toMatchObject({ slug: "two-sum", functionName: "twoSum", hiddenTestCount: twoSum.tests.length });
    expect(res.body.problem.examples).toHaveLength(2);
    expect(res.body.problem.tests).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(JSON.stringify(twoSum.tests[0]!.args));
    expect((await alice.get("/api/code/problems/does-not-exist")).status).toBe(404);
  });

  it("serves every test for Submit, examples first", async () => {
    const res = await alice.get("/api/code/problems/two-sum/tests");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.tests).toHaveLength(TOTAL);
    expect(res.body.tests[0]).toEqual({ args: twoSum.examples[0]!.args, expected: twoSum.examples[0]!.expected });
  });

  it("validates submissions", async () => {
    const ok = { slug: "two-sum", code: "function twoSum() {}", passed: 1, total: TOTAL };
    expect((await alice.post("/api/code/submissions").send({ ...ok, passed: TOTAL + 1 })).status).toBe(400);
    expect((await alice.post("/api/code/submissions").send({ ...ok, total: 3 })).status).toBe(400);
    expect((await alice.post("/api/code/submissions").send({ ...ok, code: "" })).status).toBe(400);
    expect((await alice.post("/api/code/submissions").send({ ...ok, code: "x".repeat(20_001) })).status).toBe(400);
    expect((await alice.post("/api/code/submissions").send({ ...ok, slug: "nope" })).status).toBe(404);
    expect((await alice.post("/api/code/submissions").send({ ...ok, extra: true })).status).toBe(400);
  });

  it("records attempts and solves, and reports stats", async () => {
    const partial = await alice.post("/api/code/submissions").send({ slug: "two-sum", code: "function twoSum() {}", passed: 2, total: TOTAL });
    expect(partial.status).toBe(201);
    expect(partial.body).toMatchObject({ accepted: false, firstSolve: false });

    const solved = await alice.post("/api/code/submissions").send({ slug: "two-sum", code: "function twoSum(n, t) { return [0, 1]; }", passed: TOTAL, total: TOTAL });
    expect(solved.body).toMatchObject({ accepted: true, firstSolve: true });
    const again = await alice.post("/api/code/submissions").send({ slug: "two-sum", code: "function twoSum(n, t) { return [0, 1]; }", passed: TOTAL, total: TOTAL });
    expect(again.body.firstSolve).toBe(false);

    const hard = findProblem("edit-distance")!;
    await alice.post("/api/code/submissions").send({ slug: hard.slug, code: "function editDistance() {}", passed: 0, total: hard.examples.length + hard.tests.length });

    const list = await alice.get("/api/code/problems");
    const bySlug = Object.fromEntries(list.body.problems.map((p: { slug: string }) => [p.slug, p]));
    expect(bySlug["two-sum"]).toMatchObject({ solved: true, attempted: true });
    expect(bySlug["edit-distance"]).toMatchObject({ solved: false, attempted: true });
    expect((await alice.get("/api/code/problems/two-sum")).body.problem.solved).toBe(true);

    const stats = await alice.get("/api/code/stats?tzOffset=-330");
    expect(stats.status).toBe(200);
    expect(stats.body.solved).toEqual({ easy: 1, medium: 0, hard: 0, total: 1 });
    expect(stats.body.totals.total).toBe(CODING_PROBLEMS.length);
    expect(stats.body).toMatchObject({ attempted: 2, submissions: 4, streakDays: 1 });
    expect(stats.body.recent[0]).toMatchObject({ slug: "edit-distance", title: hard.title, difficulty: "hard", accepted: false });
    expect(stats.body.recent[0].code).toBeUndefined();

    // Bob sees none of Alice's progress.
    const bobStats = await bob.get("/api/code/stats");
    expect(bobStats.body).toMatchObject({ attempted: 0, submissions: 0, streakDays: 0, recent: [] });
  });

  it("gives rule-based feedback without an AI key", async () => {
    const res = await alice.post("/api/code/explain").send({ mode: "explain", code: "for (const a of xs) { for (const b of xs) { log(a, b); } }" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: "mock", mockReason: "no_key" });
    expect(res.body.result.timeComplexity).toBe("O(n²)");
    expect((await alice.post("/api/code/explain").send({ mode: "shout", code: "x" })).status).toBe(400);
  });
});

describe("Code Lab snippets API", () => {
  let snippetId = "";

  it("creates, lists, reads, updates and deletes the owner's snippets", async () => {
    const created = await alice.post("/api/code/snippets").send({ title: "  Fizz  ", code: "console.log(1)" });
    expect(created.status).toBe(201);
    expect(created.body.snippet).toMatchObject({ title: "Fizz", code: "console.log(1)" });
    snippetId = created.body.snippet.id;

    const list = await alice.get("/api/code/snippets");
    expect(list.body).toMatchObject({ limit: 50 });
    expect(list.body.snippets.map((s: { id: string }) => s.id)).toEqual([snippetId]);

    expect((await alice.get(`/api/code/snippets/${snippetId}`)).body.snippet.title).toBe("Fizz");
    const updated = await alice.patch(`/api/code/snippets/${snippetId}`).send({ code: "console.log(2)" });
    expect(updated.status).toBe(200);
    expect(updated.body.snippet).toMatchObject({ title: "Fizz", code: "console.log(2)" });
  });

  it("validates titles, size and empty updates", async () => {
    expect((await alice.post("/api/code/snippets").send({ title: "", code: "" })).status).toBe(400);
    expect((await alice.post("/api/code/snippets").send({ title: "Big", code: "x".repeat(20_001) })).status).toBe(400);
    expect((await alice.post("/api/code/snippets").send({ title: "x".repeat(81) })).status).toBe(400);
    expect((await alice.patch(`/api/code/snippets/${snippetId}`).send({})).status).toBe(400);
    expect((await alice.post("/api/code/snippets").send({ title: "Exactly 20k", code: "x".repeat(20_000) })).status).toBe(201);
  });

  it("hides other users' snippets (404, never 403)", async () => {
    expect((await bob.get(`/api/code/snippets/${snippetId}`)).status).toBe(404);
    expect((await bob.patch(`/api/code/snippets/${snippetId}`).send({ title: "mine now" })).status).toBe(404);
    expect((await bob.delete(`/api/code/snippets/${snippetId}`)).status).toBe(404);
    expect((await bob.get("/api/code/snippets")).body.snippets).toEqual([]);
    expect((await alice.get("/api/code/snippets/not-an-id")).status).toBe(404);
    expect((await alice.get(`/api/code/snippets/${snippetId}`)).body.snippet.title).toBe("Fizz");
  });

  it("caps each user at 50 snippets", async () => {
    const user = await UserModel.findOne({ email: "asha@code.dev" });
    const existing = await CodeSnippetModel.countDocuments({ userId: user!._id });
    await CodeSnippetModel.insertMany(Array.from({ length: 50 - existing }, (_, i) => ({ userId: user!._id, title: `S${i}`, code: "" })));
    const res = await alice.post("/api/code/snippets").send({ title: "One too many" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SNIPPET_LIMIT");
    // Other users are unaffected.
    expect((await bob.post("/api/code/snippets").send({ title: "Bob's first" })).status).toBe(201);
    // Deleting frees a slot.
    expect((await alice.delete(`/api/code/snippets/${snippetId}`)).status).toBe(204);
    expect((await alice.post("/api/code/snippets").send({ title: "Fits again" })).status).toBe(201);
  });
});
