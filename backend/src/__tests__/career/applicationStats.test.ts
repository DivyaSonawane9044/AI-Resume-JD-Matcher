import { describe, expect, it } from "vitest";
import {
  applyStageDates,
  computeApplicationStats,
  computeWeeklyReport,
  DAY_MS,
  type StatsApplication,
} from "../../services/career/applicationStats.js";

const now = new Date("2026-12-16T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
const ahead = (days: number) => new Date(now.getTime() + days * DAY_MS);

let n = 0;
function app(over: Partial<StatsApplication> = {}): StatsApplication {
  n++;
  return { id: `a${n}`, title: `Job ${n}`, company: `Co ${n}`, stage: "saved", platform: "", createdAt: ago(30), stageChangedAt: ago(30), ...over };
}

describe("applyStageDates", () => {
  it("sets appliedAt for applied and later, repliedAt for reply stages, never overwriting", () => {
    expect(applyStageDates({ appliedAt: null, repliedAt: null }, "saved", now)).toEqual({ appliedAt: null, repliedAt: null });
    expect(applyStageDates({ appliedAt: null, repliedAt: null }, "applied", now)).toEqual({ appliedAt: now, repliedAt: null });
    expect(applyStageDates({ appliedAt: null, repliedAt: null }, "interview", now)).toEqual({ appliedAt: now, repliedAt: now });
    const earlier = ago(5);
    expect(applyStageDates({ appliedAt: earlier, repliedAt: null }, "rejected", now)).toEqual({ appliedAt: earlier, repliedAt: now });
  });
});

describe("computeApplicationStats", () => {
  it("returns zeros for no applications", () => {
    const s = computeApplicationStats([], now);
    expect(s).toMatchObject({ total: 0, applied: 0, replied: 0, responseRate: 0, avgDaysToReply: null, platforms: [], upcomingReminders: [] });
    expect(s.funnel.map((f) => f.stage)).toEqual(["saved", "applied", "test", "interview", "offer", "rejected"]);
  });

  it("computes funnel, response rate, per-platform rates, avg days to reply and reminders", () => {
    const apps = [
      app({ stage: "saved", reminderAt: ahead(2) }),
      app({ stage: "applied", platform: "LinkedIn", appliedAt: ago(10) }),
      app({ stage: "applied", platform: "LinkedIn", appliedAt: ago(9), reminderAt: ahead(10) }),
      app({ stage: "interview", platform: "LinkedIn", appliedAt: ago(10), repliedAt: ago(6) }),
      app({ stage: "rejected", platform: "Referral", appliedAt: ago(8), repliedAt: ago(6) }),
      app({ stage: "offer", platform: "Referral", appliedAt: ago(20), repliedAt: ago(20), archived: true, reminderAt: ahead(1) }),
    ];
    const s = computeApplicationStats(apps, now);
    expect(s.total).toBe(5); // archived excluded from the board numbers
    expect(s.funnel.find((f) => f.stage === "applied")!.count).toBe(2);
    expect(s.funnel.find((f) => f.stage === "offer")!.count).toBe(0);
    expect(s.applied).toBe(5);
    expect(s.replied).toBe(3);
    expect(s.responseRate).toBe(60);
    expect(s.platforms).toEqual([
      { platform: "LinkedIn", applied: 3, replied: 1, replyRate: 33 },
      { platform: "Referral", applied: 2, replied: 2, replyRate: 100 },
    ]);
    expect(s.avgDaysToReply).toBe(2); // (4 + 2 + 0) / 3
    expect(s.upcomingReminders.map((r) => r.id)).toEqual([apps[0]!.id]); // 10 days out and archived are skipped
  });

  it("groups applications without a platform as 'Not set'", () => {
    const s = computeApplicationStats([app({ stage: "applied", appliedAt: ago(1) })], now);
    expect(s.platforms[0]!.platform).toBe("Not set");
  });
});

describe("computeWeeklyReport", () => {
  it("compares the last 7 days with the 7 before", () => {
    const apps = [
      app({ stage: "applied", appliedAt: ago(2), stageChangedAt: ago(2), createdAt: ago(3) }),
      app({ stage: "interview", appliedAt: ago(10), repliedAt: ago(1), stageChangedAt: ago(1), createdAt: ago(12) }),
      app({ stage: "applied", appliedAt: ago(9), stageChangedAt: ago(9), createdAt: ago(9) }), // created at that stage: not a move
    ];
    const analyses = [
      { score: 60, createdAt: ago(1) },
      { score: 81, createdAt: ago(3) },
      { score: 40, createdAt: ago(10) },
      { score: 99, createdAt: ago(20) }, // outside both windows
    ];
    const r = computeWeeklyReport(apps, analyses, now);
    expect(r.current).toEqual({ applicationsSent: 1, replies: 1, stageMoves: 2, analysesRun: 2, avgScore: 71 });
    expect(r.previous).toEqual({ applicationsSent: 2, replies: 0, stageMoves: 0, analysesRun: 1, avgScore: 40 });
  });

  it("suggests reminders, follow-ups and weak platforms, most urgent first", () => {
    const apps = [
      app({ stage: "applied", platform: "Naukri", appliedAt: ago(12), title: "Backend Dev", company: "Acme" }),
      app({ stage: "applied", platform: "Naukri", appliedAt: ago(9) }),
      app({ stage: "applied", platform: "Naukri", appliedAt: ago(3) }),
      app({ stage: "saved", reminderAt: ago(0.1) }),
    ];
    const r = computeWeeklyReport(apps, [], now);
    expect(r.nextActions.map((a) => a.kind)).toEqual(["reminder", "follow_up", "platform"]);
    expect(r.nextActions[1]).toMatchObject({ title: "Follow up on 2 applications", applicationId: apps[0]!.id });
    expect(r.nextActions[1]!.detail).toContain("Backend Dev at Acme");
    expect(r.nextActions[2]!.detail).toContain("0% of your 3 Naukri");
  });

  it("falls back to helpful defaults for a new user", () => {
    const r = computeWeeklyReport([], [], now);
    expect(r.nextActions.map((a) => a.kind)).toEqual(["analyse", "save"]);
    const withSaved = computeWeeklyReport([app()], [], now);
    expect(withSaved.nextActions.map((a) => a.kind)).toEqual(["apply", "analyse"]);
  });

  it("ignores offers, rejections and archived jobs for follow-ups", () => {
    const apps = [
      app({ stage: "applied", appliedAt: ago(20), archived: true }),
      app({ stage: "rejected", appliedAt: ago(20), repliedAt: ago(15) }),
    ];
    expect(computeWeeklyReport(apps, [{ score: 70, createdAt: ago(1) }], now).nextActions.some((a) => a.kind === "follow_up")).toBe(false);
  });
});
