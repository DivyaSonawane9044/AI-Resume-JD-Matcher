import { describe, expect, it } from "vitest";
import { delta, DIGEST_INTERVAL_MS, formatRange, isDigestDue, renderWeeklyEmail } from "../../services/career/weeklyEmail.js";
import { maskEmail } from "../../services/career/email.js";
import type { WeeklyReport } from "../../services/career/applicationStats.js";

const now = new Date("2026-12-16T09:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

const report = (over: Partial<WeeklyReport> = {}): WeeklyReport => ({
  range: { from: new Date(now.getTime() - 7 * DAY), to: now, previousFrom: new Date(now.getTime() - 14 * DAY) },
  current: { applicationsSent: 3, replies: 1, stageMoves: 2, analysesRun: 1, avgScore: 72 },
  previous: { applicationsSent: 1, replies: 1, stageMoves: 4, analysesRun: 0, avgScore: null },
  nextActions: [{ kind: "follow_up", title: "Follow up with <Acme & Co>", detail: "Sent 9 days ago with no reply.", applicationId: "a1" }],
  ...over,
});

describe("renderWeeklyEmail", () => {
  it("renders subject, numbers with deltas, next steps and links", () => {
    const { subject, html, text } = renderWeeklyEmail(report(), { name: "Asha Rao" }, { baseUrl: "https://app.example.com/" });
    expect(subject).toBe("Your weekly career report: 3 applications sent, 1 reply");
    expect(text).toContain("Hi Asha,");
    expect(text).toContain("Applications sent: 3 (+2 vs last week)");
    expect(text).toContain("Replies: 1 (same as last week)");
    expect(text).toContain("Stage moves: 2 (−2 vs last week)");
    expect(text).toContain("Average match score: 72");
    expect(text).toContain("1. Follow up with <Acme & Co>: Sent 9 days ago with no reply.");
    expect(text).toContain("https://app.example.com/tracker");
    expect(text).toContain("https://app.example.com/settings");

    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('role="presentation"');
    expect(html).toContain("Follow up with &lt;Acme &amp; Co&gt;"); // escaped
    expect(html).not.toContain("<Acme");
    expect(html).toContain('href="https://app.example.com/tracker"');
    expect(html).not.toMatch(/<style|<script/); // inline styles only
  });

  it("escapes the user's name and handles a quiet week", () => {
    const quiet = report({
      current: { applicationsSent: 0, replies: 0, stageMoves: 0, analysesRun: 0, avgScore: null },
      nextActions: [],
    });
    const { subject, html, text } = renderWeeklyEmail(quiet, { name: "<b>Eve</b>" }, { baseUrl: "https://x.dev" });
    expect(subject).toBe("Your weekly career report: your next steps");
    expect(html).toContain("&lt;b&gt;Eve&lt;/b&gt;");
    expect(html).not.toContain("Your next steps");
    expect(text).not.toContain("Average match score");
  });

  it("formats helpers", () => {
    expect(delta(5, 2)).toBe("+3 vs last week");
    expect(delta(1, 4)).toBe("−3 vs last week");
    expect(formatRange(new Date("2026-12-09T09:00:00Z"), now)).toBe("9 Dec – 16 Dec");
    expect(maskEmail("asha@example.com")).toBe("a***@example.com");
  });
});

describe("isDigestDue", () => {
  it("only picks opted-in users whose last digest is older than 6.5 days", () => {
    expect(isDigestDue({ weeklyReportEmail: false, lastWeeklySentAt: null }, now)).toBe(false);
    expect(isDigestDue({ weeklyReportEmail: true, lastWeeklySentAt: null }, now)).toBe(true);
    expect(isDigestDue({ weeklyReportEmail: true, lastWeeklySentAt: new Date(now.getTime() - 6 * DAY) }, now)).toBe(false);
    expect(isDigestDue({ weeklyReportEmail: true, lastWeeklySentAt: new Date(now.getTime() - DIGEST_INTERVAL_MS) }, now)).toBe(false);
    expect(isDigestDue({ weeklyReportEmail: true, lastWeeklySentAt: new Date(now.getTime() - 6.6 * DAY) }, now)).toBe(true);
  });
});
