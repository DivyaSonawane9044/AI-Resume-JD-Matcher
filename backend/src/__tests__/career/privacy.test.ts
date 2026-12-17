import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose, { Schema, Types } from "mongoose";
import request from "supertest";
import { createApp } from "../../app.js";
import { connectDB, disconnectDB } from "../../config/db.js";
import { errorHandler } from "../../middleware/errorHandler.js";
import { privacyRouter } from "../../routes/career/privacy.routes.js";
import { seedDemoData } from "../../services/seed.js";
import { AnalysisModel } from "../../models/Analysis.js";
import { ChatMessageModel } from "../../models/ChatMessage.js";
import { ApplicationModel } from "../../models/career/Application.js";
import { AnalysisCacheModel } from "../../models/AnalysisCache.js";
import { UserModel } from "../../models/User.js";

// A model "someone adds later": must be exported and deleted without touching privacy code.
const NoteModel =
  mongoose.models.PrivacyTestNote ??
  mongoose.model("PrivacyTestNote", new Schema({ userId: { type: Types.ObjectId, required: true }, text: String }));

// Mount the privacy router in front of the real app (routes/index.ts wiring is done separately).
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/privacy", privacyRouter);
app.use(createApp());
app.use(errorHandler);

const password = "secret123";
const alice = request.agent(app);
const bob = request.agent(app);
let aliceId = "";
let bobId = "";

async function seedFor(userId: string, tag: string) {
  const analysis = await AnalysisModel.create({
    userId,
    jobTitle: `${tag} engineer`,
    jobDescription: `${tag} JD`,
    resumeFileName: `${tag}.pdf`,
    resumeText: `${tag} resume text`,
    score: 70,
    result: {},
    source: "mock",
    inputHash: `${tag}-hash`,
  });
  await ChatMessageModel.create({ analysisId: analysis._id, userId, role: "user", content: `${tag} question` });
  await ApplicationModel.create({ userId, title: `${tag} role`, company: `${tag} Co` });
  await NoteModel.create({ userId, text: `${tag} note` });
}

beforeAll(async () => {
  await connectDB();
  await seedDemoData();
  aliceId = (await alice.post("/api/auth/signup").send({ name: "Alice", email: "alice@privacy.dev", password })).body.user.id;
  bobId = (await bob.post("/api/auth/signup").send({ name: "Bob", email: "bob@privacy.dev", password })).body.user.id;
  await seedFor(aliceId, "alice");
  await seedFor(bobId, "bob");
  await AnalysisCacheModel.create({ hash: "shared-cache", analysis: {}, model: "mock" });
});
afterAll(disconnectDB);

describe("privacy API", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/privacy/summary")).status).toBe(401);
    expect((await request(app).get("/api/privacy/export")).status).toBe(401);
    expect((await request(app).delete("/api/privacy/account").send({ confirm: "DELETE", password })).status).toBe(401);
  });

  it("summarises counts per collection, including models added later, and skips caches", async () => {
    const res = await alice.get("/api/privacy/summary");
    expect(res.status).toBe(200);
    const counts = Object.fromEntries(res.body.collections.map((c: { model: string; count: number }) => [c.model, c.count]));
    expect(counts).toMatchObject({ Analysis: 1, ChatMessage: 1, Application: 1, PrivacyTestNote: 1 });
    expect(counts).not.toHaveProperty("AnalysisCache");
    expect(counts).not.toHaveProperty("User");
    expect(res.body.total).toBe(4);
  });

  it("exports only the user's own data as a dated JSON download", async () => {
    const res = await alice.get("/api/privacy/export");
    expect(res.status).toBe(200);
    expect(res.headers["content-disposition"]).toMatch(/^attachment; filename="resumematch-export-\d{4}-\d{2}-\d{2}\.json"$/);
    const body = JSON.parse(res.text);
    expect(body.about.exportedAt).toBeTruthy();
    expect(body.account).toMatchObject({ id: aliceId, email: "alice@privacy.dev" });
    expect(res.text).not.toMatch(/passwordHash/);
    expect(res.text).not.toMatch(/bob/i);
    expect(res.text).not.toMatch(/shared-cache/);
    expect(body.data.analyses).toHaveLength(1);
    expect(body.data.chatmessages[0].content).toBe("alice question");
    expect(body.data.applications[0].company).toBe("alice Co");
    expect(body.data.privacytestnotes[0].text).toBe("alice note");
  });

  it("validates the delete request", async () => {
    const res = await alice.delete("/api/privacy/account").send({ confirm: "delete", password: "" });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual(expect.arrayContaining(["confirm", "password"]));
  });

  it("refuses a wrong password and keeps the data", async () => {
    const res = await alice.delete("/api/privacy/account").send({ confirm: "DELETE", password: "wrong-pass1" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("WRONG_PASSWORD");
    expect(await AnalysisModel.countDocuments({ userId: aliceId })).toBe(1);
  });

  it("refuses to delete the shared demo account", async () => {
    const demo = request.agent(app);
    await demo.post("/api/auth/demo").expect(200);
    const res = await demo.delete("/api/privacy/account").send({ confirm: "DELETE", password: "DemoPass123" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("DEMO_ACCOUNT");
    expect(res.body.error.message).toMatch(/demo account/i);
    expect(await UserModel.exists({ isDemo: true })).toBeTruthy();
  });

  it("deletes the account and all of its data, leaving other users and caches alone", async () => {
    const res = await alice.delete("/api/privacy/account").send({ confirm: "DELETE", password });
    expect(res.status).toBe(204);
    expect(String(res.headers["set-cookie"])).toMatch(/rjm_token=;/);

    expect(await UserModel.exists({ _id: aliceId })).toBeNull();
    for (const m of [AnalysisModel, ChatMessageModel, ApplicationModel, NoteModel]) {
      expect(await (m as typeof AnalysisModel).countDocuments({ userId: aliceId })).toBe(0);
      expect(await (m as typeof AnalysisModel).countDocuments({ userId: bobId })).toBe(1);
    }
    expect(await AnalysisCacheModel.countDocuments({ hash: "shared-cache" })).toBe(1);
    expect((await alice.get("/api/auth/me")).status).toBe(401);
    expect((await bob.get("/api/privacy/summary")).body.total).toBe(4);
  });
});
