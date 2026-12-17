import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { connectDB, disconnectDB } from "../../config/db.js";
import { authRouter } from "../../routes/auth.routes.js";
import { mentorRouter } from "../../routes/career/mentor.routes.js";
import { errorHandler, notFound } from "../../middleware/errorHandler.js";
import { UserModel } from "../../models/User.js";
import { MentorBookingModel } from "../../models/career/MentorBooking.js";
import { normaliseSlots, openSlots, transitionError } from "../../services/career/mentor.service.js";

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/mentors", mentorRouter);
app.use("/api", notFound);
app.use(errorHandler);

const mentor = request.agent(app);
const menteeA = request.agent(app);
const menteeB = request.agent(app);
const demo = request.agent(app);
let mentorId = "";

const HOUR = 60 * 60 * 1000;
// Whole minutes, a few days out, so they survive JSON round trips exactly.
const at = (hoursFromNow: number) => new Date(Math.ceil((Date.now() + hoursFromNow * HOUR) / 60_000) * 60_000).toISOString();
const slot1 = at(48);
const slot2 = at(50);
const slot3 = at(72);

const profile = (extra: Record<string, unknown> = {}) => ({
  displayName: "Meera Mentor",
  headline: "Backend engineer, 6 years in fintech",
  expertise: ["Node.js", "System design", "node.js"],
  yearsExperience: 6,
  bio: "Happy to review resumes and do mock interviews.",
  languages: ["English", "Hindi"],
  timezone: "Asia/Kolkata",
  slots: [
    { start: slot1, durationMin: 30 },
    { start: slot2, durationMin: 60 },
    { start: slot3, durationMin: 45 },
  ],
  meetingLink: "https://meet.example.com/meera-office-hours",
  ...extra,
});

beforeAll(async () => {
  await connectDB();
  await MentorBookingModel.init(); // build the unique partial index before the concurrency test
  const users: [request.Agent, string, string][] = [
    [mentor, "Meera Mentor", "meera@mentors.dev"],
    [menteeA, "Arjun Mentee", "arjun@mentors.dev"],
    [menteeB, "Bina Mentee", "bina@mentors.dev"],
    [demo, "Demo User", "demo@mentors.dev"],
  ];
  for (const [agent, name, email] of users) await agent.post("/api/auth/signup").send({ name, email, password: "secret123" });
  await UserModel.updateOne({ email: "demo@mentors.dev" }, { $set: { isDemo: true } });
  mentorId = String((await UserModel.findOne({ email: "meera@mentors.dev" }).lean())!._id);
});
afterAll(disconnectDB);

describe("mentor rules (pure)", () => {
  const now = new Date("2026-12-17T10:00:00Z");
  it("rejects past and overlapping slots, dedupes and sorts", () => {
    expect(normaliseSlots([{ start: new Date("2026-12-17T09:00:00Z"), durationMin: 30 }], now)).toHaveProperty("error");
    expect(
      normaliseSlots(
        [
          { start: new Date("2026-12-18T10:00:00Z"), durationMin: 60 },
          { start: new Date("2026-12-18T10:30:00Z"), durationMin: 30 },
        ],
        now,
      ),
    ).toEqual({ error: expect.stringMatching(/overlap/) });
    const ok = normaliseSlots(
      [
        { start: new Date("2026-12-19T10:00:00Z"), durationMin: 30 },
        { start: new Date("2026-12-18T10:00:00Z"), durationMin: 30 },
        { start: new Date("2026-12-18T10:00:00Z"), durationMin: 30 },
      ],
      now,
    );
    expect("slots" in ok && ok.slots.map((s) => s.start.toISOString())).toEqual(["2026-12-18T10:00:00.000Z", "2026-12-19T10:00:00.000Z"]);
  });
  it("hides taken and past slots", () => {
    const slots = [
      { start: new Date("2026-12-17T09:00:00Z"), durationMin: 30 as const },
      { start: new Date("2026-12-18T09:00:00Z"), durationMin: 30 as const },
      { start: new Date("2026-12-19T09:00:00Z"), durationMin: 30 as const },
    ];
    expect(openSlots(slots, [new Date("2026-12-18T09:00:00Z")], now).map((s) => s.start.toISOString())).toEqual(["2026-12-19T09:00:00.000Z"]);
  });
  it("applies role rules to status changes", () => {
    const future = new Date("2026-12-18T09:00:00Z");
    const past = new Date("2026-12-17T09:00:00Z");
    expect(transitionError("mentor", "requested", "accepted", future, now)).toBeNull();
    expect(transitionError("mentee", "requested", "accepted", future, now)).not.toBeNull();
    expect(transitionError("mentee", "accepted", "cancelled", future, now)).toBeNull();
    expect(transitionError("mentee", "accepted", "cancelled", past, now)).not.toBeNull();
    expect(transitionError("mentor", "accepted", "completed", future, now)).not.toBeNull();
    expect(transitionError("mentor", "accepted", "completed", past, now)).toBeNull();
    expect(transitionError("mentee", "declined", "cancelled", future, now)).not.toBeNull();
  });
});

describe("mentors API", () => {
  it("starts with an honest empty directory", async () => {
    const res = await menteeA.get("/api/mentors");
    expect(res.status).toBe(200);
    expect(res.body.mentors).toEqual([]);
    expect((await menteeA.get("/api/mentors/me/profile")).body.profile).toBeNull();
  });

  it("refuses the demo account and invalid profiles", async () => {
    const d = await demo.put("/api/mentors/me/profile").send(profile());
    expect(d.status).toBe(403);
    expect(d.body.error.message).toMatch(/demo account/i);

    const http = await mentor.put("/api/mentors/me/profile").send(profile({ meetingLink: "http://meet.example.com/x" }));
    expect(http.status).toBe(400);
    const js = await mentor.put("/api/mentors/me/profile").send(profile({ meetingLink: "javascript:alert(1)" }));
    expect(js.status).toBe(400);
    const tz = await mentor.put("/api/mentors/me/profile").send(profile({ timezone: "Mars/Olympus" }));
    expect(tz.status).toBe(400);
    const tooMany = await mentor.put("/api/mentors/me/profile").send(profile({ expertise: Array.from({ length: 9 }, (_, i) => `skill ${i}`) }));
    expect(tooMany.status).toBe(400);
  });

  it("rejects a past slot", async () => {
    const res = await mentor.put("/api/mentors/me/profile").send(profile({ slots: [{ start: at(-2), durationMin: 30 }] }));
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/future/);
    const badDuration = await mentor.put("/api/mentors/me/profile").send(profile({ slots: [{ start: slot1, durationMin: 20 }] }));
    expect(badDuration.status).toBe(400);
  });

  it("becomes a mentor and appears in the directory without the meeting link", async () => {
    const res = await mentor.put("/api/mentors/me/profile").send(profile());
    expect(res.status).toBe(200);
    expect(res.body.profile.expertise).toEqual(["Node.js", "System design"]);
    expect(res.body.profile.meetingLink).toBe("https://meet.example.com/meera-office-hours");
    expect(res.body.profile.slots).toHaveLength(3);

    const list = await menteeA.get("/api/mentors?expertise=node.js&language=hindi");
    expect(list.body.mentors).toHaveLength(1);
    expect(list.body.mentors[0]).toMatchObject({ userId: mentorId, displayName: "Meera Mentor", isMe: false });
    expect(list.body.mentors[0]).not.toHaveProperty("meetingLink");
    expect(JSON.stringify(list.body)).not.toContain("meera-office-hours");
    expect((await menteeA.get("/api/mentors?expertise=Rust")).body.mentors).toHaveLength(0);
    expect((await menteeA.get("/api/mentors?q=fintech")).body.mentors).toHaveLength(1);

    const detail = await menteeA.get(`/api/mentors/${mentorId}`);
    expect(detail.body.mentor.openSlots).toHaveLength(3);
    expect(JSON.stringify(detail.body)).not.toContain("meera-office-hours");
  });

  it("rejects self-booking, demo booking and slots that aren't offered", async () => {
    expect((await mentor.post(`/api/mentors/${mentorId}/book`).send({ slotStart: slot1, topic: "Self chat" })).status).toBe(400);
    expect((await demo.post(`/api/mentors/${mentorId}/book`).send({ slotStart: slot1, topic: "Demo chat" })).status).toBe(403);
    expect((await menteeA.post(`/api/mentors/${mentorId}/book`).send({ slotStart: at(30), topic: "Random time" })).status).toBe(400);
  });

  it("prevents double-booking even when requests arrive together", async () => {
    const body = { slotStart: slot1, topic: "Resume review", message: "I'm applying to backend roles." };
    const [a, b] = await Promise.all([menteeA.post(`/api/mentors/${mentorId}/book`).send(body), menteeB.post(`/api/mentors/${mentorId}/book`).send(body)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await MentorBookingModel.countDocuments({ mentorUserId: mentorId, slotStart: new Date(slot1) })).toBe(1);

    const detail = await menteeB.get(`/api/mentors/${mentorId}`);
    expect(detail.body.mentor.openSlots.map((s: { start: string }) => s.start)).not.toContain(slot1);
  });

  it("request → accept reveals the meeting link to the mentee only then", async () => {
    const req = await menteeA.post(`/api/mentors/${mentorId}/book`).send({ slotStart: slot2, topic: "Mock interview" });
    expect(req.status).toBe(201);
    expect(req.body.booking).toMatchObject({ status: "requested", role: "mentee", meetingLink: null, durationMin: 60 });
    const id = req.body.booking.id;

    let mine = await menteeA.get("/api/mentors/me/bookings");
    expect(mine.body.asMentee.find((b: { id: string }) => b.id === id).meetingLink).toBeNull();

    // The mentee can't accept their own request.
    expect((await menteeA.patch(`/api/mentors/bookings/${id}`).send({ status: "accepted" })).status).toBe(409);
    // A stranger can't see it.
    expect((await menteeB.patch(`/api/mentors/bookings/${id}`).send({ status: "cancelled" })).status).toBe(404);

    const incoming = await mentor.get("/api/mentors/me/bookings");
    expect(incoming.body.asMentor.find((b: { id: string }) => b.id === id)).toMatchObject({ role: "mentor", menteeName: "Arjun Mentee", topic: "Mock interview" });

    const accepted = await mentor.patch(`/api/mentors/bookings/${id}`).send({ status: "accepted", mentorNote: "See you then!" });
    expect(accepted.status).toBe(200);
    expect(accepted.body.booking.status).toBe("accepted");

    mine = await menteeA.get("/api/mentors/me/bookings");
    expect(mine.body.asMentee.find((b: { id: string }) => b.id === id)).toMatchObject({
      status: "accepted",
      meetingLink: "https://meet.example.com/meera-office-hours",
      mentorNote: "See you then!",
    });
    // Completing before the session has started is refused.
    expect((await mentor.patch(`/api/mentors/bookings/${id}`).send({ status: "completed" })).status).toBe(409);
    // Mentees can't write mentor notes.
    expect((await menteeA.patch(`/api/mentors/bookings/${id}`).send({ mentorNote: "hi" })).status).toBe(403);
  });

  it("applies cancel rules and frees the slot", async () => {
    const mine = await menteeA.get("/api/mentors/me/bookings");
    const first = mine.body.asMentee.find((b: { slotStart: string }) => b.slotStart === slot1);
    const owner = first ? menteeA : menteeB;
    const list = first ? mine : await menteeB.get("/api/mentors/me/bookings");
    const booking = list.body.asMentee.find((b: { slotStart: string }) => b.slotStart === slot1);

    const cancelled = await owner.patch(`/api/mentors/bookings/${booking.id}`).send({ status: "cancelled" });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe("cancelled");
    // Can't un-cancel or cancel twice into another state.
    expect((await owner.patch(`/api/mentors/bookings/${booking.id}`).send({ status: "requested" })).status).toBe(409);
    expect((await mentor.patch(`/api/mentors/bookings/${booking.id}`).send({ status: "accepted" })).status).toBe(409);

    // The slot is bookable again.
    const rebook = await menteeB.post(`/api/mentors/${mentorId}/book`).send({ slotStart: slot1, topic: "Second try" });
    expect(rebook.status).toBe(201);
    const declined = await mentor.patch(`/api/mentors/bookings/${rebook.body.booking.id}`).send({ status: "declined" });
    expect(declined.body.booking).toMatchObject({ status: "declined", meetingLink: "https://meet.example.com/meera-office-hours" }); // mentor's own view
    const asB = await menteeB.get("/api/mentors/me/bookings");
    expect(asB.body.asMentee.find((b: { id: string }) => b.id === rebook.body.booking.id).meetingLink).toBeNull();
  });

  it("hides inactive mentors from the directory", async () => {
    await mentor.put("/api/mentors/me/profile").send(profile({ active: false }));
    expect((await menteeA.get("/api/mentors")).body.mentors).toHaveLength(0);
    expect((await menteeA.get(`/api/mentors/${mentorId}`)).status).toBe(404);
    expect((await mentor.get(`/api/mentors/${mentorId}`)).status).toBe(200);
  });
});
