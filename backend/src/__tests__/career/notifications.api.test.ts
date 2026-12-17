import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { notificationsRouter } from "../../routes/career/notifications.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { NotificationPrefsModel } from "../../models/career/NotificationPrefs.js";
import { UserModel } from "../../models/User.js";
import { runWeeklyDigest } from "../../services/career/weeklyEmail.js";
import { sendEmail, type SendResult } from "../../services/career/email.js";

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api", notFound);
app.use(errorHandler);

const alice = request.agent(app);
const bob = request.agent(app);
const DAY = 24 * 60 * 60 * 1000;

beforeAll(async () => {
  await connectDB();
  await alice.post("/api/auth/signup").send({ name: "Alice Mail", email: "alice@mail.dev", password: "secret123" });
  await bob.post("/api/auth/signup").send({ name: "Bob Mail", email: "bob@mail.dev", password: "secret123" });
});
afterAll(disconnectDB);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("notification prefs API", () => {
  it("requires login", async () => {
    expect((await request(app).get("/api/notifications")).status).toBe(401);
    expect((await request(app).post("/api/notifications/test-weekly")).status).toBe(401);
  });

  it("defaults to off and reports that email isn't configured", async () => {
    const res = await alice.get("/api/notifications");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ prefs: { weeklyReportEmail: false, lastWeeklySentAt: null }, email: { configured: false, to: "alice@mail.dev", available: true } });
  });

  it("validates and saves the opt-in", async () => {
    expect((await alice.patch("/api/notifications").send({ weeklyReportEmail: "yes" })).status).toBe(400);
    expect((await alice.patch("/api/notifications").send({ weeklyReportEmail: true, extra: 1 })).status).toBe(400);
    const res = await alice.patch("/api/notifications").send({ weeklyReportEmail: true });
    expect(res.status).toBe(200);
    expect(res.body.prefs.weeklyReportEmail).toBe(true);
    expect((await alice.get("/api/notifications")).body.prefs.weeklyReportEmail).toBe(true);
    expect((await bob.get("/api/notifications")).body.prefs.weeklyReportEmail).toBe(false);
  });

  it("sends a test email through the mock transport without a key", async () => {
    const res = await alice.post("/api/notifications/test-weekly");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ delivered: false, reason: "no_key", to: "alice@mail.dev" });
  });

  it("sends through Resend when configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "ResumeMatch <reports@example.com>");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await alice.post("/api/notifications/test-weekly");
    expect(res.body).toEqual({ delivered: true, reason: null, to: "alice@mail.dev" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ from: "ResumeMatch <reports@example.com>", to: ["alice@mail.dev"] });
    expect(body.subject).toMatch(/weekly career report/);
    expect((await alice.get("/api/notifications")).body.email.configured).toBe(true);

    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    expect((await alice.post("/api/notifications/test-weekly")).status).toBe(502);
  });

  it("blocks the shared demo account", async () => {
    await UserModel.updateOne({ email: "bob@mail.dev" }, { $set: { isDemo: true } });
    expect((await bob.patch("/api/notifications").send({ weeklyReportEmail: true })).status).toBe(403);
    expect((await bob.post("/api/notifications/test-weekly")).status).toBe(403);
    expect((await bob.patch("/api/notifications").send({ weeklyReportEmail: false })).status).toBe(200);
    expect((await bob.get("/api/notifications")).body.email.available).toBe(false);
    await UserModel.updateOne({ email: "bob@mail.dev" }, { $set: { isDemo: false } });
  });
});

describe("runWeeklyDigest", () => {
  it("sends once per week to opted-in users only, and retries failures next tick", async () => {
    const now = new Date();
    const alicePrefs = await NotificationPrefsModel.findOne({ weeklyReportEmail: true });
    const aliceId = alicePrefs!.userId;
    const carol = await UserModel.create({ name: "Carol", email: "carol@mail.dev", passwordHash: "x" });
    const dave = await UserModel.create({ name: "Dave", email: "dave@mail.dev", passwordHash: "x" });
    await NotificationPrefsModel.create([
      { userId: carol._id, weeklyReportEmail: true, lastWeeklySentAt: new Date(now.getTime() - 3 * DAY) }, // too recent
      { userId: dave._id, weeklyReportEmail: true, lastWeeklySentAt: new Date(now.getTime() - 8 * DAY) }, // due
    ]);

    const sent: string[] = [];
    const send = vi.fn(async (msg: Parameters<typeof sendEmail>[0]): Promise<SendResult> => {
      sent.push(msg.to);
      return { delivered: true, id: "x" };
    });
    const first = await runWeeklyDigest(now, { send });
    expect(sent.sort()).toEqual(["alice@mail.dev", "dave@mail.dev"]); // bob opted out, carol not due
    expect(first).toMatchObject({ due: 2, sent: 2, failed: 0 });
    expect((await NotificationPrefsModel.findOne({ userId: aliceId }))!.lastWeeklySentAt!.getTime()).toBe(now.getTime());

    // An hour later nothing is due.
    sent.length = 0;
    expect((await runWeeklyDigest(new Date(now.getTime() + 60 * 60 * 1000), { send })).due).toBe(0);
    expect(sent).toEqual([]);

    // A week later both are due again; a failed send releases the claim for the next tick.
    const later = new Date(now.getTime() + 7 * DAY);
    const failing = vi.fn(async (): Promise<SendResult> => ({ delivered: false, reason: "send_failed", status: 500 }));
    const failed = await runWeeklyDigest(later, { send: failing });
    expect(failed).toMatchObject({ due: 3, failed: 3, sent: 0 }); // carol is due by then too
    expect((await NotificationPrefsModel.findOne({ userId: dave._id }))!.lastWeeklySentAt!.getTime()).toBe(now.getTime());
  });
});
