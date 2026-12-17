import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../config/db.js";
import { networkRouter } from "../routes/network.routes.js";
import { errorHandler, notFound } from "../middleware/errorHandler.js";
import { AUTH_COOKIE, signToken } from "../services/auth.service.js";
import { UserModel } from "../models/User.js";
import { ProfileModel } from "../models/Profile.js";
import { ApplicationModel } from "../models/career/Application.js";
import { DAY_MS } from "../services/network/tracking.js";

/** The router on its own app (the integrator mounts it at /api/network in routes/index.ts). */
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/network", networkRouter);
app.use("/api", notFound);
app.use(errorHandler);

let alice = "";
let bob = "";
let aliceApp = "";
let bobApp = "";
const as = (id: string) => ({ Cookie: `${AUTH_COOKIE}=${signToken(id)}` });
const A = () => as(alice);
const B = () => as(bob);

beforeAll(async () => {
  await connectDB();
  const [a, b] = await UserModel.create([
    { name: "Aarav Mehta", email: "aarav@network.dev", passwordHash: "x" },
    { name: "Bea Nolan", email: "bea@network.dev", passwordHash: "x" },
  ]);
  alice = a!.id;
  bob = b!.id;
  await ProfileModel.create({
    userId: alice,
    personal: { fullName: "Aarav Mehta" },
    professional: { currentTitle: "Frontend Engineer", totalExperienceYears: 3 },
    preferences: { targetRoles: ["Senior Frontend Engineer"] },
    skills: [{ name: "TypeScript", level: "advanced" }, { name: "React", level: "expert" }, { name: "CSS", level: "intermediate" }],
    experience: [{ title: "Frontend Engineer", company: "BrightCart", startDate: "2023-01", current: true, bullets: ["Built the checkout"] }],
  });
  aliceApp = (await ApplicationModel.create({ userId: alice, title: "Frontend Developer", company: "Globex", stage: "applied" })).id;
  bobApp = (await ApplicationModel.create({ userId: bob, title: "Designer", company: "Initech" })).id;
});
afterAll(disconnectDB);

const contact = {
  name: "Priya Sharma",
  role: "Technical Recruiter",
  company: "Globex",
  specialisation: "Frontend and mobile engineers",
  profileUrl: "https://www.linkedin.com/in/priya-sharma-example",
  email: "Priya@Globex.example",
  source: "LinkedIn",
  tags: ["frontend", "frontend", "globex"],
};

describe("contacts", () => {
  let id = "";

  it("requires login", async () => {
    expect((await request(app).get("/api/network/contacts")).status).toBe(401);
    expect((await request(app).post("/api/network/draft").send({ kind: "thank_you" })).status).toBe(401);
  });

  it("creates, reads, updates and lists a contact", async () => {
    const res = await request(app).post("/api/network/contacts").set(A()).send(contact);
    expect(res.status).toBe(201);
    id = res.body.contact.id;
    expect(res.body.contact).toMatchObject({ name: "Priya Sharma", email: "priya@globex.example", verified: false, verifiedAt: null, tags: ["frontend", "globex"] });

    const confirmed = await request(app).patch(`/api/network/contacts/${id}`).set(A()).send({ verified: true, notes: "Confirmed on a call" });
    expect(confirmed.body.contact.verified).toBe(true);
    expect(confirmed.body.contact.verifiedAt).not.toBeNull();

    const list = await request(app).get("/api/network/contacts").query({ q: "globex" }).set(A());
    expect(list.body.contacts.map((c: { id: string }) => c.id)).toEqual([id]);
    const one = await request(app).get(`/api/network/contacts/${id}`).set(A());
    expect(one.body).toMatchObject({ contact: { id, notes: "Confirmed on a call" }, outreach: [] });
  });

  it("validates input: name required, https-only profile links, valid email", async () => {
    const res = await request(app)
      .post("/api/network/contacts")
      .set(A())
      .send({ name: " ", profileUrl: "http://linkedin.com/in/x", email: "nope" });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(["name", "profileUrl", "email"]));
    for (const bad of ["javascript:alert(1)", "https://user:pw@linkedin.com/in/x", "https://localhost/x"]) {
      expect((await request(app).post("/api/network/contacts").set(A()).send({ name: "X", profileUrl: bad })).status, bad).toBe(400);
    }
    expect((await request(app).patch(`/api/network/contacts/${id}`).set(A()).send({})).status).toBe(400);
  });

  it("isolates users: Bob can't see, edit or delete Alice's contact", async () => {
    expect((await request(app).get("/api/network/contacts").set(B())).body.contacts).toEqual([]);
    expect((await request(app).get(`/api/network/contacts/${id}`).set(B())).status).toBe(404);
    expect((await request(app).patch(`/api/network/contacts/${id}`).set(B()).send({ name: "Hacked" })).status).toBe(404);
    expect((await request(app).delete(`/api/network/contacts/${id}`).set(B())).status).toBe(404);
    expect((await request(app).get("/api/network/contacts/not-an-id").set(A())).status).toBe(404);
  });
});

describe("outreach", () => {
  let contactId = "";
  let id = "";

  beforeAll(async () => {
    contactId = (await request(app).post("/api/network/contacts").set(A()).send({ name: "Rahul Verma", company: "Initech", source: "met at event" })).body.contact.id;
  });

  it("creates a draft linked to the user's own application", async () => {
    const res = await request(app)
      .post("/api/network/outreach")
      .set(A())
      .send({ contactId, applicationId: aliceApp, kind: "referral_request", message: "Hi Rahul" });
    expect(res.status).toBe(201);
    id = res.body.outreach.id;
    expect(res.body.outreach).toMatchObject({ status: "draft", channel: "email", applicationId: aliceApp, sentAt: null, followUpAt: null });
    expect(res.body.outreach.history).toHaveLength(1);
  });

  it("refuses an application, contact or job that isn't the user's", async () => {
    const other = await request(app).post("/api/network/outreach").set(A()).send({ contactId, applicationId: bobApp, kind: "referral_request" });
    expect(other.status).toBe(404);
    expect(other.body.error.message).toBe("Application not found.");
    expect((await request(app).patch(`/api/network/outreach/${id}`).set(A()).send({ applicationId: bobApp })).status).toBe(404);
    // Bob can't attach outreach to Alice's contact.
    expect((await request(app).post("/api/network/outreach").set(B()).send({ contactId, kind: "thank_you" })).status).toBe(404);
    expect((await request(app).post("/api/network/outreach").set(A()).send({ contactId, kind: "thank_you", jobId: "aaaaaaaaaaaaaaaaaaaaaaaa" })).status).toBe(404);
  });

  it("records status changes in the history and suggests a follow-up when sent", async () => {
    const sent = await request(app).post(`/api/network/outreach/${id}/status`).set(A()).send({ status: "sent" });
    expect(sent.status).toBe(200);
    const o = sent.body.outreach;
    expect(o.sentAt).not.toBeNull();
    expect(new Date(o.followUpAt).getTime() - new Date(o.sentAt).getTime()).toBe(5 * DAY_MS); // referral asks: 5 days

    const replied = await request(app).post(`/api/network/outreach/${id}/status`).set(A()).send({ status: "replied", note: "Happy to refer" });
    expect(replied.body.outreach).toMatchObject({ status: "replied", followUpAt: null });
    expect(replied.body.outreach.history.map((h: { status: string }) => h.status)).toEqual(["draft", "sent", "replied"]);
    expect(replied.body.outreach.history.at(-1).note).toBe("Happy to refer");

    expect((await request(app).post(`/api/network/outreach/${id}/status`).set(A()).send({ status: "won" })).status).toBe(400);
    expect((await request(app).post(`/api/network/outreach/${id}/status`).set(B()).send({ status: "closed" })).status).toBe(404);
    // Status can't be smuggled in through PATCH.
    const patched = await request(app).patch(`/api/network/outreach/${id}`).set(A()).send({ message: "Edited", status: "draft" });
    expect(patched.body.outreach).toMatchObject({ message: "Edited", status: "replied" });
  });

  it("lists by contact and shows on the contact's timeline; Bob sees nothing", async () => {
    const list = await request(app).get("/api/network/outreach").query({ contactId }).set(A());
    expect(list.body.outreach.map((o: { id: string }) => o.id)).toEqual([id]);
    expect((await request(app).get(`/api/network/contacts/${contactId}`).set(A())).body.outreach).toHaveLength(1);
    expect((await request(app).get("/api/network/outreach").set(B())).body.outreach).toEqual([]);
    expect((await request(app).get(`/api/network/outreach/${id}`).set(B())).status).toBe(404);
  });

  it("deleting a contact deletes its outreach", async () => {
    const c = (await request(app).post("/api/network/contacts").set(A()).send({ name: "Temp" })).body.contact.id;
    const o = (await request(app).post("/api/network/outreach").set(A()).send({ contactId: c, kind: "thank_you" })).body.outreach.id;
    expect((await request(app).delete(`/api/network/contacts/${c}`).set(A())).status).toBe(204);
    expect((await request(app).get(`/api/network/outreach/${o}`).set(A())).status).toBe(404);
  });
});

describe("reminders and stats (known dataset for a fresh user)", () => {
  let carol = "";
  const C = () => as(carol);

  beforeAll(async () => {
    carol = (await UserModel.create({ name: "Carol", email: "carol@network.dev", passwordHash: "x" })).id;
    const c1 = (await request(app).post("/api/network/contacts").set(C()).send({ name: "Dev One", verified: true })).body.contact.id;
    const c2 = (await request(app).post("/api/network/contacts").set(C()).send({ name: "Dev Two" })).body.contact.id;

    const make = async (contactId: string, kind: string, status?: string, followUpAt?: string | null) => {
      const o = (await request(app).post("/api/network/outreach").set(C()).send({ contactId, kind })).body.outreach.id;
      if (status) await request(app).post(`/api/network/outreach/${o}/status`).set(C()).send({ status, ...(followUpAt !== undefined ? { followUpAt } : {}) });
      return o;
    };
    const past = new Date(Date.now() - 3 * DAY_MS).toISOString();
    const later = new Date(Date.now() + 10 * DAY_MS).toISOString();
    // 6 connection requests: 2 replied, 1 overdue, 3 waiting with a follow-up in 10 days.
    await make(c1, "connection_request", "replied");
    await make(c1, "connection_request", "replied");
    await make(c1, "connection_request", "sent", past);
    for (let i = 0; i < 3; i++) await make(c2, "connection_request", "sent", later);
    // 1 referral sent (not enough data for a rate), 1 draft, 1 closed.
    await make(c2, "referral_request", "sent", null);
    await make(c2, "thank_you");
    await make(c2, "hiring_manager_intro", "closed");
  });

  it("GET /reminders returns only due or overdue follow-ups by default", async () => {
    const res = await request(app).get("/api/network/reminders").set(C());
    expect(res.status).toBe(200);
    expect(res.body.counts).toEqual({ overdue: 1, due: 0, upcoming: 0 });
    expect(res.body.reminders[0]).toMatchObject({ state: "overdue", daysOverdue: expect.any(Number), contact: { name: "Dev One" } });

    const ahead = await request(app).get("/api/network/reminders").query({ days: 14 }).set(C());
    expect(ahead.body.counts).toEqual({ overdue: 1, due: 0, upcoming: 3 });
    expect((await request(app).get("/api/network/reminders").set(A())).body.reminders.every((r: { contact: { name: string } }) => r.contact.name !== "Dev One")).toBe(true);
  });

  it("GET /stats reports totals and reply rates with sample sizes", async () => {
    const res = await request(app).get("/api/network/stats").set(C());
    expect(res.status).toBe(200);
    expect(res.body.totals).toMatchObject({ contacts: 2, confirmedContacts: 1, outreach: 9, drafts: 1, sent: 7, replied: 2, awaitingReply: 5, overdueFollowUps: 1 });
    expect(res.body.overall).toEqual({ sent: 7, replied: 2, replyRate: 28.6, sampleSize: 7, enoughData: true });
    const byKind = Object.fromEntries(res.body.byKind.map((k: { key: string }) => [k.key, k]));
    expect(byKind.connection_request).toMatchObject({ total: 6, sent: 6, replied: 2, replyRate: 33.3, enoughData: true });
    expect(byKind.referral_request).toMatchObject({ total: 1, sent: 1, replyRate: null, sampleSize: 1, enoughData: false });
    expect(res.body.minSample).toBe(5);
  });
});

describe("POST /draft (mock mode: no AI key in tests)", () => {
  let contactId = "";
  beforeAll(async () => {
    contactId = (await request(app).post("/api/network/contacts").set(A()).send({ name: "Neha Kapoor", role: "Engineering Manager", company: "Globex", source: "referral" })).body.contact.id;
  });

  it("writes a personalised message from the profile and contact only", async () => {
    const res = await request(app).post("/api/network/draft").set(A()).send({ kind: "referral_request", contactId, applicationId: aliceApp, tone: "professional" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: "mock", mockReason: "no_key", draft: { kind: "referral_request", channel: "email", maxLength: null, warnings: [] } });
    const { message, subject } = res.body.draft;
    expect(message).toContain("Neha");
    expect(message).toContain("Aarav Mehta");
    expect(message).toContain("Frontend Developer"); // the application's job title
    expect(message).toContain("React"); // top skill (expert first)
    expect(message).toContain("[mutual connection]"); // source "referral", but we don't know who
    // No invented numbers: the only number allowed is the real years of experience (3).
    for (const n of `${subject} ${message}`.match(/\d+/g) ?? []) expect(n).toBe("3");
    expect(res.body.draft.length).toBe(message.length);
  });

  it("keeps LinkedIn connection notes within 300 characters", async () => {
    const res = await request(app).post("/api/network/draft").set(A()).send({ kind: "connection_request", contactId, tone: "friendly", extra: "x ".repeat(240) });
    expect(res.status).toBe(200);
    expect(res.body.draft).toMatchObject({ channel: "linkedin", maxLength: 300, subject: "" });
    expect(res.body.draft.message.length).toBeLessThanOrEqual(300);
    expect(res.body.draft.message).toContain("Neha");
  });

  it("checks ownership of the contact and application", async () => {
    expect((await request(app).post("/api/network/draft").set(A()).send({ kind: "referral_request", applicationId: bobApp })).status).toBe(404);
    expect((await request(app).post("/api/network/draft").set(B()).send({ kind: "thank_you", contactId })).status).toBe(404);
    expect((await request(app).post("/api/network/draft").set(A()).send({ kind: "nope" })).status).toBe(400);
  });

  it("works with no contact at all, using placeholders", async () => {
    const res = await request(app).post("/api/network/draft").set(B()).send({ kind: "application_follow_up", tone: "concise" });
    expect(res.status).toBe(200);
    expect(res.body.draft.placeholders).toEqual(expect.arrayContaining(["[name]"]));
    expect(res.body.draft.message).toContain("Bea Nolan"); // falls back to the account name
  });
});
