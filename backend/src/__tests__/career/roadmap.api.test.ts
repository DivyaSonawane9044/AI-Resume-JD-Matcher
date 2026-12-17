import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { seedDemoData } from "../../services/seed.js";
import { createCareerTestApp } from "./interviewRoadmapApp.js";

const app = createCareerTestApp();
const demo = request.agent(app);
const stranger = request.agent(app);

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await demo.post("/api/auth/demo");
  await stranger.post("/api/auth/signup").send({ name: "Stranger", email: "stranger-roadmap@test.dev", password: "secret123" });
});
afterAll(disconnectDB);

describe("roadmap API (mock mode)", () => {
  let topSkill = "";

  it("ranks skill gaps from the user's analyses", async () => {
    const res = await demo.get("/api/roadmap/gaps");
    expect(res.status).toBe(200);
    expect(res.body.analysesCount).toBe(4);
    expect(res.body.gaps.length).toBeGreaterThan(0);
    expect(res.body.gaps[0]).toMatchObject({ name: expect.any(String), frequency: expect.any(Number) });
    topSkill = res.body.gaps[0].name;

    const empty = await stranger.get("/api/roadmap/gaps");
    expect(empty.body).toMatchObject({ gaps: [], analysesCount: 0 });
  });

  it("adds skills from pasted target JDs", async () => {
    const res = await stranger
      .post("/api/roadmap/gaps")
      .send({ jobDescriptions: ["Platform engineer: Kubernetes, Terraform and Golang. You'll run Kubernetes clusters on GCP."] });
    expect(res.status).toBe(200);
    expect(res.body.gaps.map((g: { name: string }) => g.name)).toEqual(expect.arrayContaining(["Kubernetes", "Terraform", "Go", "GCP"]));
  });

  it("validates roadmap input", async () => {
    expect((await demo.get("/api/roadmap")).body.roadmap).toBeNull();
    expect((await demo.post("/api/roadmap").send({ targetRole: "Dev", skills: [], hoursPerWeek: 5 })).status).toBe(400);
    expect((await demo.post("/api/roadmap").send({ targetRole: "Dev", skills: ["a", "b", "c", "d", "e", "f", "g"], hoursPerWeek: 5 })).status).toBe(400);
    expect((await demo.post("/api/roadmap").send({ targetRole: "Dev", skills: ["Docker"], hoursPerWeek: 0 })).status).toBe(400);
  });

  it("generates a week-by-week plan with free resources", async () => {
    const res = await demo.post("/api/roadmap").send({ targetRole: "Backend Engineer", skills: [topSkill, "Docker"], hoursPerWeek: 6 });
    expect(res.status).toBe(201);
    const r = res.body.roadmap;
    expect(r).toMatchObject({ targetRole: "Backend Engineer", source: "mock", mockReason: "no_key" });
    expect(r.skills.map((s: { name: string }) => s.name.toLowerCase())).toEqual([topSkill.toLowerCase(), "docker"].filter((v, i, a) => a.indexOf(v) === i));
    const weeks = r.skills.flatMap((s: { weekPlan: { week: number }[] }) => s.weekPlan.map((w) => w.week));
    expect(weeks).toEqual(weeks.map((_: number, i: number) => i + 1));
    for (const s of r.skills) {
      expect(s.status).toBe("todo");
      for (const w of s.weekPlan) {
        expect(w.tasks.length).toBeGreaterThan(0);
        for (const res of w.resources) expect(res).toMatchObject({ url: expect.stringMatching(/^https:\/\//), free: true });
      }
    }
    expect(r.skills[0].frequency).toBeGreaterThan(0);
    expect((await demo.get("/api/roadmap")).body.roadmap.id).toBe(r.id);
  });

  it("marks a skill learned, says which analyses it would improve, and drops it from gaps", async () => {
    const res = await demo.patch(`/api/roadmap/skills/${encodeURIComponent(topSkill.toUpperCase())}`).send({ status: "learned" });
    expect(res.status).toBe(200);
    expect(res.body.roadmap.skills[0].status).toBe("learned");
    expect(res.body.wouldImprove.length).toBeGreaterThan(0);
    expect(res.body.wouldImprove[0]).toMatchObject({ id: expect.any(String), jobTitle: expect.any(String), score: expect.any(Number) });

    const gaps = await demo.get("/api/roadmap/gaps");
    expect(gaps.body.gaps.some((g: { name: string }) => g.name.toLowerCase() === topSkill.toLowerCase())).toBe(false);

    const learning = await demo.patch("/api/roadmap/skills/Docker").send({ status: "learning" });
    expect(learning.body.wouldImprove).toEqual([]);
    expect((await demo.patch("/api/roadmap/skills/Docker").send({ status: "done" })).status).toBe(400);
    expect((await demo.patch("/api/roadmap/skills/Cobol").send({ status: "learned" })).status).toBe(404);
  });

  it("keeps roadmaps private", async () => {
    expect((await stranger.get("/api/roadmap")).body.roadmap).toBeNull();
    expect((await stranger.patch("/api/roadmap/skills/Docker").send({ status: "learned" })).status).toBe(404);
    expect((await request(app).get("/api/roadmap/gaps")).status).toBe(401);
  });
});
