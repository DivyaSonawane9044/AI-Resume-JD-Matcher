import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { seedDemoData } from "../services/seed.js";

const app = createApp();
const demo = request.agent(app);
let analysisId = "";

/** Parses an SSE body into [{event, data}] */
function parseSse(body: string) {
  return body
    .trim()
    .split("\n\n")
    .map((block) => {
      const event = block.match(/^event: (.+)$/m)?.[1];
      const data = block.match(/^data: (.+)$/m)?.[1];
      return { event, data: data ? JSON.parse(data) : null };
    });
}

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  await demo.post("/api/auth/demo");
  analysisId = (await demo.get("/api/analyses")).body.analyses[0].id;
});
afterAll(disconnectDB);

describe("chat API", () => {
  it("streams a reply as server-sent events and saves both messages", async () => {
    const res = await demo
      .post("/api/chat")
      .send({ analysisId, message: "Why is my score low?" })
      .buffer(true)
      .parse((r, cb) => {
        let body = "";
        r.on("data", (c: Buffer) => (body += c.toString()));
        r.on("end", () => cb(null, body));
      });

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/event-stream/);
    const events = parseSse(res.body as string);
    expect(events[0]).toEqual({ event: "meta", data: { source: "mock", mockReason: "no_key" } });
    const text = events.filter((e) => e.event === "delta").map((e) => e.data.text).join("");
    expect(text).toMatch(/match score is \*\*\d+\/100\*\*/);
    expect(events.at(-1)?.event).toBe("done");

    const history = await demo.get(`/api/chat/${analysisId}`);
    expect(history.body.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant"]);
    expect(history.body.messages[1].content).toBe(text.trim());
  });

  it("keeps history per analysis and can clear it", async () => {
    const other = (await demo.get("/api/analyses")).body.analyses[1].id;
    expect((await demo.get(`/api/chat/${other}`)).body.messages).toEqual([]);
    await demo.delete(`/api/chat/${analysisId}`).expect(204);
    expect((await demo.get(`/api/chat/${analysisId}`)).body.messages).toEqual([]);
  });

  it("validates input and ownership", async () => {
    expect((await demo.post("/api/chat").send({ analysisId, message: "  " })).status).toBe(400);
    expect((await demo.post("/api/chat").send({ analysisId: "nope", message: "hi" })).status).toBe(400);

    const stranger = request.agent(app);
    await stranger.post("/api/auth/signup").send({ name: "Stranger", email: "s@test.dev", password: "secret123" });
    expect((await stranger.post("/api/chat").send({ analysisId, message: "hi" })).status).toBe(404);
    expect((await stranger.get(`/api/chat/${analysisId}`)).status).toBe(404);
    expect((await request(app).post("/api/chat").send({ analysisId, message: "hi" })).status).toBe(401);
  });
});
