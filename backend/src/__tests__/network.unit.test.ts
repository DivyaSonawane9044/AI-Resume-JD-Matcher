import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  applyStatusChange,
  computeNetworkStats,
  dayBounds,
  reminderState,
  suggestFollowUp,
  type StatsOutreach,
  type StatusState,
} from "../services/network/tracking.js";
import { findPlaceholders, fitToLimit, mockDraft, unverifiedNumbers, contextText, type DraftContext } from "../services/network/draft.js";
import { OUTREACH_KINDS } from "../models/Outreach.js";
import { DRAFT_TONES } from "../schemas/network.schema.js";

const t0 = new Date("2026-12-01T10:00:00Z");

describe("applyStatusChange", () => {
  const base: StatusState = { kind: "referral_request", status: "draft", sentAt: null, followUpAt: null, history: [{ status: "draft", at: t0, note: "" }] };

  it("marks sent: sets sentAt, suggests a follow-up and records history", () => {
    const { next, changed } = applyStatusChange(base, { status: "sent" }, t0);
    expect(changed).toBe(true);
    expect(next.sentAt).toEqual(t0);
    expect(next.followUpAt).toEqual(new Date(t0.getTime() + 5 * DAY_MS));
    expect(next.history.map((h) => h.status)).toEqual(["draft", "sent"]);
    expect(base.history).toHaveLength(1); // not mutated
  });

  it("keeps an explicit follow-up (or none) and has no follow-up for thank-you notes", () => {
    expect(applyStatusChange(base, { status: "sent", followUpAt: null }, t0).next.followUpAt).toBeNull();
    expect(suggestFollowUp("thank_you", t0)).toBeNull();
    expect(applyStatusChange({ ...base, kind: "thank_you" }, { status: "sent" }, t0).next.followUpAt).toBeNull();
  });

  it("replied clears the follow-up and fills sentAt if it was never set", () => {
    const { next } = applyStatusChange(base, { status: "replied", note: "Said yes" }, t0);
    expect(next).toMatchObject({ status: "replied", sentAt: t0, followUpAt: null });
    expect(next.history.at(-1)).toEqual({ status: "replied", at: t0, note: "Said yes" });
  });

  it("is a no-op when nothing changes", () => {
    const { changed, next } = applyStatusChange(base, { status: "draft" }, t0);
    expect(changed).toBe(false);
    expect(next).toBe(base);
  });
});

describe("reminders", () => {
  it("computes the user's day in their timezone", () => {
    // 2026-12-01 20:00 UTC is already 2 Dec 01:30 in India (offset -330).
    const b = dayBounds(new Date("2026-12-01T20:00:00Z"), -330);
    expect(b.start.toISOString()).toBe("2026-12-01T18:30:00.000Z");
    expect(b.end.toISOString()).toBe("2026-12-02T18:30:00.000Z");
  });

  it("labels overdue, due and upcoming", () => {
    const b = dayBounds(t0, 0);
    expect(reminderState(new Date("2026-11-28T12:00:00Z"), b)).toEqual({ state: "overdue", daysOverdue: 3 });
    expect(reminderState(new Date("2026-12-01T23:00:00Z"), b)).toEqual({ state: "due", daysOverdue: 0 });
    expect(reminderState(new Date("2026-12-02T00:00:00Z"), b).state).toBe("upcoming");
  });
});

describe("computeNetworkStats", () => {
  const o = (over: Partial<StatsOutreach>): StatsOutreach => ({ kind: "connection_request", channel: "linkedin", status: "sent", sentAt: t0, followUpAt: null, history: [], ...over });

  it("reports reply rates only with enough data, with sample sizes", () => {
    const data = [
      ...Array.from({ length: 4 }, () => o({})),
      o({ status: "replied" }),
      o({ status: "closed", history: [{ status: "sent" }, { status: "replied" }, { status: "closed" }] }), // replied earlier
      o({ kind: "referral_request", channel: "email", status: "no_response" }),
      o({ kind: "referral_request", channel: "email", status: "draft", sentAt: null }),
    ];
    const s = computeNetworkStats([{ verified: true }, { verified: false }], data, t0);
    expect(s.totals).toMatchObject({ contacts: 2, confirmedContacts: 1, outreach: 8, drafts: 1, sent: 7, replied: 2, awaitingReply: 4 });
    expect(s.overall).toEqual({ sent: 7, replied: 2, replyRate: 28.6, sampleSize: 7, enoughData: true });
    const conn = s.byKind.find((k) => k.key === "connection_request")!;
    expect(conn).toMatchObject({ total: 6, sent: 6, replied: 2, replyRate: 33.3, enoughData: true });
    const ref = s.byKind.find((k) => k.key === "referral_request")!;
    expect(ref).toMatchObject({ total: 2, sent: 1, replied: 0, replyRate: null, sampleSize: 1, enoughData: false });
  });

  it("has no rate at all with no data", () => {
    const s = computeNetworkStats([], []);
    expect(s.overall).toEqual({ sent: 0, replied: 0, replyRate: null, sampleSize: 0, enoughData: false });
    expect(s.byKind).toEqual([]);
  });
});

describe("mock drafts", () => {
  const ctx: DraftContext = {
    sender: { name: "Aarav Mehta", title: "Frontend Engineer", years: 3, skills: ["React", "TypeScript", "Node.js"], recentRole: { title: "Frontend Engineer", company: "BrightCart" }, targetRole: "Senior Frontend Engineer" },
    contact: { name: "Priya Sharma", role: "Technical Recruiter", company: "Globex", specialisation: "", source: "" },
    job: null,
    application: null,
    extra: "",
  };

  it("fills real fields, uses placeholders for missing ones and invents no numbers, for every kind and tone", () => {
    for (const kind of OUTREACH_KINDS) {
      for (const tone of DRAFT_TONES) {
        for (const channel of ["email", "linkedin", "other"] as const) {
          const d = mockDraft(kind, tone, channel, ctx);
          expect(d.message, `${kind}/${tone}/${channel}`).toContain("Priya");
          expect(unverifiedNumbers(`${d.subject}\n${d.message}`, contextText(ctx)), `${kind}/${tone}`).toEqual([]);
        }
      }
    }
    expect(mockDraft("referral_request", "professional", "email", ctx).message).toContain("[mutual connection]");
    expect(mockDraft("interview_follow_up", "professional", "email", ctx).message).toContain("[interview date]");
  });

  it("keeps LinkedIn connection notes within 300 characters even with long inputs", () => {
    const long: DraftContext = {
      ...ctx,
      sender: { ...ctx.sender, title: "Principal Software Engineer, Platform Infrastructure and Developer Experience", skills: ["Distributed Systems Architecture", "Kubernetes Operators", "Site Reliability Engineering"] },
      contact: { ...ctx.contact!, specialisation: "Senior and staff-level platform, infrastructure and developer tooling engineers across EMEA" },
      extra: "I have followed your posts about building inclusive hiring loops for engineering teams for a while now.",
    };
    for (const tone of DRAFT_TONES) {
      const d = mockDraft("connection_request", tone, "linkedin", long);
      expect(d.message.length).toBeLessThanOrEqual(300);
      expect(d.message).toContain("Priya");
      expect(d.subject).toBe("");
    }
  });

  it("uses [name] and [company] when there's no contact or job", () => {
    const d = mockDraft("application_follow_up", "concise", "email", { ...ctx, contact: null });
    expect(findPlaceholders(d.message)).toEqual(expect.arrayContaining(["[name]", "[company]"]));
  });

  it("guards: flags unknown numbers and trims to a limit at a sentence end", () => {
    expect(unverifiedNumbers("I grew revenue 40% in 3 years [N users]", '{"years":3}')).toEqual(["40"]);
    const t = fitToLimit("First sentence here. Second sentence that is much longer than the limit allows.", 40);
    expect(t).toBe("First sentence here.");
  });
});
