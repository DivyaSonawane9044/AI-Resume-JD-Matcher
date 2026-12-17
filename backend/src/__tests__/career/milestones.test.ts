import { describe, expect, it } from "vitest";
import {
  activityStreak,
  computeMilestones,
  EMPTY_FACTS,
  firstStreakDate,
  nthDate,
  RULES,
  TIER_XP,
  xpSummary,
  type MilestoneFacts,
} from "../../services/career/milestones.js";
import { adaptCodeSubmissions, adaptCommunity, adaptQuizAttempts, readNumber } from "../../services/career/milestoneSources.js";

const NOW = new Date("2026-12-17T12:00:00.000Z");
const day = (iso: string) => new Date(`${iso}T10:00:00.000Z`);
const badge = (facts: MilestoneFacts, id: string) => computeMilestones(facts, NOW).badges.find((b) => b.id === id)!;
const analyses = (n: number, score = 60) => Array.from({ length: n }, (_, i) => ({ createdAt: new Date(Date.UTC(2026, 0, 1 + i)), score }));

describe("milestone rules", () => {
  it("has ~25 unique badges with tiers and how-to-earn text", () => {
    expect(RULES.length).toBeGreaterThanOrEqual(24);
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const r of RULES) expect(r.howToEarn.length).toBeGreaterThan(5);
  });

  it("earns nothing from an empty account; absent collections are locked and unavailable", () => {
    const report = computeMilestones(EMPTY_FACTS, NOW);
    expect(report.earnedCount).toBe(0);
    expect(report.xp).toEqual({ xp: 0, level: 1, levelXp: 0, nextLevelXp: 100 });
    expect(report.streak.current).toBe(0);
    for (const id of ["first-quest", "quest-80", "first-solve", "code-streak-3", "first-post", "helpful-answer", "mentor-session", "video-resume", "documents-5"]) {
      const b = report.badges.find((x) => x.id === id)!;
      expect(b).toMatchObject({ earned: false, available: false, earnedAt: null });
      expect(b.progress.current).toBe(0);
    }
    expect(report.badges.find((b) => b.id === "first-analysis")!.available).toBe(true);
  });

  it("counts analyses with earnedAt = the date of the qualifying record", () => {
    const facts = { ...EMPTY_FACTS, analyses: analyses(6) };
    expect(badge(facts, "first-analysis")).toMatchObject({ earned: true, earnedAt: new Date(Date.UTC(2026, 0, 1)) });
    expect(badge(facts, "analyses-5")).toMatchObject({ earned: true, earnedAt: new Date(Date.UTC(2026, 0, 5)), progress: { current: 5, target: 5 } });
    expect(badge(facts, "analyses-20")).toMatchObject({ earned: false, earnedAt: null, progress: { current: 6, target: 20 } });
    expect(badge(facts, "ats-75")).toMatchObject({ earned: false, progress: { current: 60, target: 75 } });
  });

  it("ATS 75 uses the first analysis that reached 75", () => {
    const facts = { ...EMPTY_FACTS, analyses: [{ createdAt: day("2026-03-02"), score: 80 }, { createdAt: day("2026-02-01"), score: 76 }, { createdAt: day("2026-01-01"), score: 40 }] };
    expect(badge(facts, "ats-75")).toMatchObject({ earned: true, earnedAt: day("2026-02-01") });
  });

  it("profile completeness badges have no derivable date", () => {
    expect(badge({ ...EMPTY_FACTS, profileCompleteness: 64 }, "profile-50")).toMatchObject({ earned: true, earnedAt: null });
    expect(badge({ ...EMPTY_FACTS, profileCompleteness: 64 }, "profile-90")).toMatchObject({ earned: false, progress: { current: 64, target: 90 } });
  });

  it("applications: interview reached counts offers too, but only interview-stage cards carry a date", () => {
    const apps = [
      { createdAt: day("2026-04-01"), stage: "offer", stageChangedAt: day("2026-05-01") },
      { createdAt: day("2026-04-02"), stage: "applied", stageChangedAt: day("2026-04-02") },
    ];
    const facts = { ...EMPTY_FACTS, applications: apps };
    expect(badge(facts, "first-application")).toMatchObject({ earned: true, earnedAt: day("2026-04-01") });
    expect(badge(facts, "first-interview")).toMatchObject({ earned: true, earnedAt: null });
    expect(badge(facts, "first-offer")).toMatchObject({ earned: true, earnedAt: day("2026-05-01") });
    expect(badge(facts, "applications-10").progress).toEqual({ current: 2, target: 10 });
  });

  it("interview practice, roadmap skills", () => {
    const facts: MilestoneFacts = {
      ...EMPTY_FACTS,
      interviews: [
        { completedAt: null, readiness: 90, lastActivityAt: day("2026-06-03") },
        { completedAt: day("2026-06-01"), readiness: 50, lastActivityAt: day("2026-06-01") },
      ],
      roadmapSkills: [{ name: "Docker", status: "learned" }, { name: "Go", status: "learning" }],
    };
    expect(badge(facts, "first-mock")).toMatchObject({ earned: true, earnedAt: day("2026-06-01") });
    expect(badge(facts, "readiness-75")).toMatchObject({ earned: true, earnedAt: day("2026-06-03") });
    expect(badge(facts, "skill-learned")).toMatchObject({ earned: true, earnedAt: null });
    expect(badge(facts, "skills-learned-3").progress).toEqual({ current: 1, target: 3 });
  });

  it("quests: 80% on any track and all four tracks attempted", () => {
    const quizzes = [
      { createdAt: day("2026-07-01"), track: "DSA", percent: 60 },
      { createdAt: day("2026-07-02"), track: "dsa", percent: 85 },
      { createdAt: day("2026-07-03"), track: "Web", percent: null },
      { createdAt: day("2026-07-04"), track: "SQL", percent: 10 },
    ];
    const facts = { ...EMPTY_FACTS, quizzes };
    expect(badge(facts, "first-quest")).toMatchObject({ earned: true, earnedAt: day("2026-07-01"), available: true });
    expect(badge(facts, "quest-80")).toMatchObject({ earned: true, earnedAt: day("2026-07-02") });
    expect(badge(facts, "quest-all-tracks")).toMatchObject({ earned: false, progress: { current: 3, target: 4 } });
    const four = { ...EMPTY_FACTS, quizzes: [...quizzes, { createdAt: day("2026-07-09"), track: "Aptitude", percent: 50 }] };
    expect(badge(four, "quest-all-tracks")).toMatchObject({ earned: true, earnedAt: day("2026-07-09") });
  });

  it("code: distinct problems solved and a 3-day solving streak", () => {
    const subs = [
      { createdAt: day("2026-08-01"), problemId: "two-sum", solved: false },
      { createdAt: day("2026-08-02"), problemId: "two-sum", solved: true },
      { createdAt: day("2026-08-02"), problemId: "two-sum", solved: true }, // same problem again: not a new solve
      { createdAt: day("2026-08-03"), problemId: "fizz", solved: true },
      { createdAt: day("2026-08-04"), problemId: "rev", solved: true },
    ];
    const facts = { ...EMPTY_FACTS, codeSubmissions: subs };
    expect(badge(facts, "first-solve")).toMatchObject({ earned: true, earnedAt: day("2026-08-02") });
    expect(badge(facts, "solved-10").progress).toEqual({ current: 3, target: 10 });
    expect(badge(facts, "code-streak-3")).toMatchObject({ earned: true, earnedAt: day("2026-08-04") });
  });

  it("community: first post and a comment with ≥3 upvotes", () => {
    const facts = {
      ...EMPTY_FACTS,
      community: { posts: [{ createdAt: day("2026-09-01") }], comments: [{ createdAt: day("2026-09-02"), upvotes: 2 }, { createdAt: day("2026-09-05"), upvotes: 3 }] },
    };
    expect(badge(facts, "first-post")).toMatchObject({ earned: true, earnedAt: day("2026-09-01") });
    expect(badge(facts, "helpful-answer")).toMatchObject({ earned: true, earnedAt: day("2026-09-05") });
  });

  it("mentor, video resume, documents", () => {
    const facts: MilestoneFacts = {
      ...EMPTY_FACTS,
      mentorSessions: [{ status: "booked", completedAt: day("2026-10-01") }],
      videoResumes: [{ createdAt: day("2026-10-02") }],
      documents: analyses(5).map((a) => ({ createdAt: a.createdAt })),
    };
    expect(badge(facts, "mentor-session")).toMatchObject({ earned: false, available: true });
    expect(badge(facts, "video-resume")).toMatchObject({ earned: true, earnedAt: day("2026-10-02") });
    expect(badge(facts, "documents-5")).toMatchObject({ earned: true, earnedAt: new Date(Date.UTC(2026, 0, 5)) });
  });

  it("XP is the sum of earned tiers; levels every 100 XP", () => {
    expect(xpSummary([{ earned: true, tier: "gold" }, { earned: true, tier: "gold" }, { earned: true, tier: "silver" }, { earned: false, tier: "gold" }])).toEqual({
      xp: 125,
      level: 2,
      levelXp: 25,
      nextLevelXp: 100,
    });
    const report = computeMilestones({ ...EMPTY_FACTS, analyses: analyses(5, 80) }, NOW);
    expect(report.xp.xp).toBe(TIER_XP.bronze * 2 + TIER_XP.silver);
  });

  it("nthDate sorts and ignores invalid dates", () => {
    expect(nthDate([day("2026-01-03"), null, new Date("x"), day("2026-01-01")], 2)).toEqual(day("2026-01-03"));
    expect(nthDate([], 1)).toBeNull();
  });
});

describe("activity streak (UTC days)", () => {
  it("counts consecutive UTC days ending today", () => {
    const s = activityStreak([new Date("2026-12-15T23:59:00Z"), new Date("2026-12-16T00:01:00Z"), new Date("2026-12-17T08:00:00Z")], NOW);
    expect(s).toEqual({ current: 3, longest: 3, activeToday: true, lastActiveDay: "2026-12-17" });
  });

  it("keeps a streak alive until the end of today when yesterday was active", () => {
    const s = activityStreak([day("2026-12-15"), day("2026-12-16")], NOW);
    expect(s).toMatchObject({ current: 2, activeToday: false, lastActiveDay: "2026-12-16" });
  });

  it("breaks after a missed day and remembers the longest run", () => {
    const s = activityStreak([day("2026-12-01"), day("2026-12-02"), day("2026-12-03"), day("2026-12-04"), day("2026-12-15")], NOW);
    expect(s).toMatchObject({ current: 0, longest: 4, activeToday: false });
  });

  it("uses UTC, not local time: 23:30 in India the day before is still the same UTC day", () => {
    // 2026-12-16T18:30Z is 00:00 on the 17th in IST, but the 16th in UTC.
    const s = activityStreak([new Date("2026-12-16T18:30:00Z"), new Date("2026-12-16T05:00:00Z")], NOW);
    expect(s).toMatchObject({ current: 1, longest: 1, lastActiveDay: "2026-12-16" });
    const offset = activityStreak([new Date("2026-12-16T23:30:00-05:00")], NOW); // = 2026-12-17T04:30Z
    expect(offset).toMatchObject({ current: 1, activeToday: true, lastActiveDay: "2026-12-17" });
  });

  it("ignores future timestamps and many records on one day count once", () => {
    const s = activityStreak([day("2026-12-17"), day("2026-12-17"), day("2026-12-25")], NOW);
    expect(s).toMatchObject({ current: 1, longest: 1 });
  });

  it("finds the first day a 3-day run completed, across month boundaries", () => {
    expect(firstStreakDate([day("2026-02-27"), day("2026-02-28"), day("2026-03-01")], 3)).toEqual(day("2026-03-01"));
    expect(firstStreakDate([day("2026-02-27"), day("2026-03-01")], 2)).toBeNull();
  });
});

describe("adapters for collections that may not exist yet", () => {
  it("quiz attempts: only submitted attempts count; score is already a percentage", () => {
    const out = adaptQuizAttempts([
      { createdAt: day("2026-01-01"), submittedAt: day("2026-01-01"), track: "aptitude", score: 90, correct: 9, total: 10 },
      { createdAt: day("2026-01-02"), submittedAt: day("2026-01-02"), track: "engineering", score: 80, correct: 4, total: 5 },
      { createdAt: day("2026-01-03"), submittedAt: null, track: "management", score: null, total: 10 }, // in progress
    ]);
    expect(out).toEqual([
      { createdAt: day("2026-01-01"), track: "aptitude", percent: 90 },
      { createdAt: day("2026-01-02"), track: "engineering", percent: 80 },
    ]);
  });

  it("code submissions: solved when every test passed", () => {
    const out = adaptCodeSubmissions([
      { createdAt: day("2026-01-01"), slug: "two-sum", passed: 8, total: 8 },
      { createdAt: day("2026-01-01"), slug: "valid-parens", passed: 5, total: 8 },
      { createdAt: day("2026-01-01"), passed: 8, total: 8 }, // no slug: skipped
    ]);
    expect(out.map((s) => [s.problemId, s.solved])).toEqual([["two-sum", true], ["valid-parens", false]]);
  });

  it("community: separates posts from comments and reads embedded comments by this user", () => {
    const me = "64b000000000000000000001";
    const out = adaptCommunity(
      [{ createdAt: day("2026-01-01"), title: "Hi" }, { createdAt: day("2026-01-02"), type: "answer", upvotes: ["x", "y", "z"] }],
      [{ createdAt: day("2026-01-03"), comments: [{ userId: me, upvotes: 5, createdAt: day("2026-01-04") }, { userId: "other", upvotes: 9 }] }],
      me,
    );
    expect(out.posts).toHaveLength(1);
    expect(out.comments).toEqual([{ createdAt: day("2026-01-02"), upvotes: 3 }, { createdAt: day("2026-01-04"), upvotes: 5 }]);
  });

  it("readNumber treats an array as its length", () => {
    expect(readNumber({ upvotes: [1, 2] }, "upvotes")).toBe(2);
    expect(readNumber({}, "upvotes")).toBeNull();
  });
});
