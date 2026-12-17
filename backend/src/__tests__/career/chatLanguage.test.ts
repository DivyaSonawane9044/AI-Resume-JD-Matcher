import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { connectDB, disconnectDB } from "../../config/db.js";
import { seedDemoData } from "../../services/seed.js";
import { mockChatReply } from "../../services/mockAi.service.js";

const app = createApp();
const demo = request.agent(app);
let analysisId = "";

const collect = (r: request.Response, cb: (err: Error | null, body: unknown) => void) => {
  let body = "";
  r.on("data", (c: Buffer) => (body += c.toString()));
  r.on("end", () => cb(null, body));
};

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await demo.post("/api/auth/demo");
  analysisId = (await demo.get("/api/analyses")).body.analyses[0].id;
});
afterAll(disconnectDB);

describe("chat reply language", () => {
  it("accepts a supported language and replies with a greeting in it", async () => {
    const res = await demo.post("/api/chat").send({ analysisId, message: "Why is my score low?", language: "hi" }).buffer(true).parse(collect);
    expect(res.status).toBe(200);
    expect(res.body as string).toContain("नमस्ते");
  });

  it("rejects an unsupported language with 400", async () => {
    const res = await demo.post("/api/chat").send({ analysisId, message: "hi", language: "fr" });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe("language");
  });

  it("adds a language prefix to mock replies only when not English", () => {
    const ctx = { score: 60, jobTitle: "Dev", matched: [], missing: ["Docker"], summary: "ok", bullets: [] };
    expect(mockChatReply("why low?", ctx)).toMatch(/^Your match score/);
    expect(mockChatReply("why low?", ctx, "mr")).toMatch(/^नमस्कार/);
    expect(mockChatReply("why low?", ctx, "hinglish")).toMatch(/^Namaste/);
  });
});
