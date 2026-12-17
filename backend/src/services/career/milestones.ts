/**
 * Milestones (achievement badges): a pure rules engine. Same facts in, same badges out.
 *
 * Every badge is earned from real records only. Facts come from small adapters
 * (services/career/milestoneSources.ts); a source that doesn't exist yet (the collection
 * isn't there) is `null`, and its badges stay locked with `available: false`.
 *
 * `earnedAt` is the date of the earliest record that qualified, when the data says so
 * (e.g. the 5th analysis's date for "5 analyses"); null when it can't be derived
 * (profile completeness and roadmap skill status have no history).
 */
import { DAY_MS } from "./applicationStats.js";

export const TIERS = ["bronze", "silver", "gold"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_XP: Record<Tier, number> = { bronze: 10, silver: 25, gold: 50 };
/** XP needed per level (level 1 starts at 0 XP). */
export const XP_PER_LEVEL = 100;

export const MILESTONE_CATEGORIES = ["resume", "profile", "applications", "interview", "learning", "quests", "code", "community", "extras"] as const;
export type MilestoneCategory = (typeof MILESTONE_CATEGORIES)[number];

/* ─── Facts (what the adapters produce) ─────────────────────────────────────── */

export type MilestoneFacts = {
  analyses: { createdAt: Date; score: number }[];
  /** Profile completeness 0–100, or null when there's no profile yet. */
  profileCompleteness: number | null;
  applications: { createdAt: Date; stage: string; stageChangedAt: Date | null }[];
  interviews: { completedAt: Date | null; readiness: number; lastActivityAt: Date }[];
  /** Skills from the latest roadmap. */
  roadmapSkills: { name: string; status: string }[];
  /* Sources below come from collections that may not exist yet: null = unavailable. */
  quizzes: { createdAt: Date; track: string; percent: number | null }[] | null;
  codeSubmissions: { createdAt: Date; problemId: string; solved: boolean }[] | null;
  community: { posts: { createdAt: Date }[]; comments: { createdAt: Date; upvotes: number }[] } | null;
  mentorSessions: { completedAt: Date | null; status: string }[] | null;
  videoResumes: { createdAt: Date }[] | null;
  documents: { createdAt: Date }[] | null;
};

export type Badge = {
  id: string;
  title: string;
  description: string;
  howToEarn: string;
  tier: Tier;
  category: MilestoneCategory;
  earned: boolean;
  earnedAt: Date | null;
  progress: { current: number; target: number };
  /** False when the feature behind this badge isn't available yet. */
  available: boolean;
  /** Where to go to work on it. */
  link: string;
};

export type Streak = { current: number; longest: number; activeToday: boolean; lastActiveDay: string | null };
export type XpSummary = { xp: number; level: number; levelXp: number; nextLevelXp: number };
export type MilestonesReport = {
  badges: Badge[];
  earnedCount: number;
  total: number;
  streak: Streak;
  xp: XpSummary;
};

/* ─── Helpers ───────────────────────────────────────────────────────────────── */

const byDate = (a: Date, b: Date) => a.getTime() - b.getTime();
const sortedDates = (ds: (Date | null | undefined)[]) => ds.filter((d): d is Date => d instanceof Date && !Number.isNaN(d.getTime())).sort(byDate);

/** Date of the n-th (1-based) qualifying record, or null when there are fewer than n. */
export function nthDate(ds: (Date | null | undefined)[], n: number): Date | null {
  const s = sortedDates(ds);
  return s.length >= n ? s[n - 1]! : null;
}

/** "YYYY-MM-DD" of the UTC day a timestamp falls on. */
export const utcDay = (d: Date) => d.toISOString().slice(0, 10);
const dayNumber = (d: Date) => Math.floor(d.getTime() / DAY_MS);

/** Longest run of consecutive UTC days in the list; with `endOf`, the run that ends on that day number. */
function runs(days: number[]) {
  const uniq = [...new Set(days)].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  const endRun = new Map<number, number>(); // day → length of the run ending there
  for (const d of uniq) {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    endRun.set(d, run);
    longest = Math.max(longest, run);
    prev = d;
  }
  return { uniq, longest, endRun };
}

/**
 * Activity streak in UTC days. The current streak counts back from today; if there's no activity
 * yet today, a streak that ended yesterday is still alive (you have until midnight UTC).
 */
export function activityStreak(timestamps: (Date | null | undefined)[], now: Date): Streak {
  const valid = sortedDates(timestamps).filter((d) => d.getTime() <= now.getTime() + 60_000);
  if (!valid.length) return { current: 0, longest: 0, activeToday: false, lastActiveDay: null };
  const { uniq, longest, endRun } = runs(valid.map(dayNumber));
  const today = dayNumber(now);
  const activeToday = endRun.has(today);
  const current = endRun.get(today) ?? endRun.get(today - 1) ?? 0;
  const last = uniq[uniq.length - 1]!;
  return { current, longest, activeToday, lastActiveDay: utcDay(new Date(last * DAY_MS)) };
}

/** Earliest date at which there had been `length` consecutive active UTC days, or null. */
export function firstStreakDate(timestamps: (Date | null | undefined)[], length: number): Date | null {
  const days = [...new Set(sortedDates(timestamps).map(dayNumber))];
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1]! + 1 ? run + 1 : 1;
    if (run >= length) {
      // The earliest record on that day.
      const day = days[i]!;
      return sortedDates(timestamps).find((d) => dayNumber(d) === day) ?? null;
    }
  }
  return null;
}

export function xpSummary(badges: Pick<Badge, "earned" | "tier">[]): XpSummary {
  const xp = badges.filter((b) => b.earned).reduce((s, b) => s + TIER_XP[b.tier], 0);
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  return { xp, level, levelXp: xp - (level - 1) * XP_PER_LEVEL, nextLevelXp: XP_PER_LEVEL };
}

/* ─── Rules ─────────────────────────────────────────────────────────────────── */

type Eval = { current: number; target: number; earnedAt: Date | null; earned?: boolean; available?: boolean };
type Rule = Omit<Badge, "earned" | "earnedAt" | "progress" | "available"> & { evaluate: (f: MilestoneFacts) => Eval };

/** Count-based rule: earned at the target-th qualifying date. */
const count = (dates: (Date | null)[], target: number): Eval => ({
  current: Math.min(dates.length, target),
  target,
  earnedAt: nthDate(dates, target),
  earned: dates.length >= target,
});
const unavailable = (target: number): Eval => ({ current: 0, target, earnedAt: null, earned: false, available: false });

const solvedProblems = (subs: NonNullable<MilestoneFacts["codeSubmissions"]>) => {
  const firstSolve = new Map<string, Date>();
  for (const s of [...subs].filter((x) => x.solved).sort((a, b) => byDate(a.createdAt, b.createdAt))) {
    if (!firstSolve.has(s.problemId)) firstSolve.set(s.problemId, s.createdAt);
  }
  return [...firstSolve.values()];
};

const firstTrackDates = (qs: NonNullable<MilestoneFacts["quizzes"]>) => {
  const first = new Map<string, Date>();
  for (const q of [...qs].sort((a, b) => byDate(a.createdAt, b.createdAt))) {
    const key = q.track.trim().toLowerCase();
    if (key && !first.has(key)) first.set(key, q.createdAt);
  }
  return [...first.values()];
};

const interviewStageReached = (a: MilestoneFacts["applications"][number]) => a.stage === "interview" || a.stage === "offer";

export const QUEST_TRACK_COUNT = 4;

export const RULES: Rule[] = [
  /* Resume */
  {
    id: "first-analysis", tier: "bronze", category: "resume", link: "/analyze",
    title: "First scan", description: "You checked your resume against a real job description.",
    howToEarn: "Run your first resume analysis.",
    evaluate: (f) => count(f.analyses.map((a) => a.createdAt), 1),
  },
  {
    id: "ats-75", tier: "silver", category: "resume", link: "/analyze",
    title: "Strong match", description: "One of your resumes scored 75 or more against a job description.",
    howToEarn: "Get a match score of 75+ on any analysis.",
    evaluate: (f) => {
      const best = f.analyses.reduce((m, a) => Math.max(m, a.score), 0);
      return { current: Math.min(best, 75), target: 75, earnedAt: nthDate(f.analyses.filter((a) => a.score >= 75).map((a) => a.createdAt), 1) };
    },
  },
  {
    id: "analyses-5", tier: "bronze", category: "resume", link: "/analyze",
    title: "Tailor in training", description: "Five analyses: you're tailoring, not spraying.",
    howToEarn: "Run 5 resume analyses.",
    evaluate: (f) => count(f.analyses.map((a) => a.createdAt), 5),
  },
  {
    id: "analyses-20", tier: "gold", category: "resume", link: "/analyze",
    title: "Tailoring pro", description: "Twenty analyses. You know your resume inside out.",
    howToEarn: "Run 20 resume analyses.",
    evaluate: (f) => count(f.analyses.map((a) => a.createdAt), 20),
  },
  /* Profile */
  {
    id: "profile-50", tier: "bronze", category: "profile", link: "/profile",
    title: "Halfway there", description: "Your profile is at least half complete.",
    howToEarn: "Fill in your profile to 50% complete.",
    evaluate: (f) => ({ current: Math.min(f.profileCompleteness ?? 0, 50), target: 50, earnedAt: null, earned: (f.profileCompleteness ?? 0) >= 50 }),
  },
  {
    id: "profile-90", tier: "silver", category: "profile", link: "/profile",
    title: "Profile polished", description: "Your profile is 90% complete or more.",
    howToEarn: "Fill in your profile to 90% complete.",
    evaluate: (f) => ({ current: Math.min(f.profileCompleteness ?? 0, 90), target: 90, earnedAt: null, earned: (f.profileCompleteness ?? 0) >= 90 }),
  },
  /* Applications */
  {
    id: "first-application", tier: "bronze", category: "applications", link: "/tracker",
    title: "On the board", description: "You started tracking your job applications.",
    howToEarn: "Add your first application to the tracker.",
    evaluate: (f) => count(f.applications.map((a) => a.createdAt), 1),
  },
  {
    id: "applications-10", tier: "silver", category: "applications", link: "/tracker",
    title: "Ten in play", description: "Ten applications tracked.",
    howToEarn: "Track 10 applications.",
    evaluate: (f) => count(f.applications.map((a) => a.createdAt), 10),
  },
  {
    id: "first-interview", tier: "silver", category: "applications", link: "/tracker",
    title: "Got the call", description: "An application reached the interview stage.",
    howToEarn: "Move an application to the Interview stage.",
    evaluate: (f) => {
      const reached = f.applications.filter(interviewStageReached);
      // Only the interview stage has a known date; an offer card doesn't record when its interview was.
      const dated = reached.filter((a) => a.stage === "interview").map((a) => a.stageChangedAt);
      return { current: Math.min(reached.length, 1), target: 1, earned: reached.length > 0, earnedAt: nthDate(dated, 1) };
    },
  },
  {
    id: "first-offer", tier: "gold", category: "applications", link: "/tracker",
    title: "Offer in hand", description: "You received a job offer.",
    howToEarn: "Move an application to the Offer stage.",
    evaluate: (f) => {
      const offers = f.applications.filter((a) => a.stage === "offer");
      return { current: Math.min(offers.length, 1), target: 1, earned: offers.length > 0, earnedAt: nthDate(offers.map((a) => a.stageChangedAt), 1) };
    },
  },
  /* Interview practice */
  {
    id: "first-mock", tier: "bronze", category: "interview", link: "/interview",
    title: "Practice round", description: "You finished a full mock interview with Divya.",
    howToEarn: "Complete one mock interview.",
    evaluate: (f) => {
      const done = f.interviews.filter((i) => i.completedAt);
      return { current: Math.min(done.length, 1), target: 1, earned: done.length > 0, earnedAt: nthDate(done.map((i) => i.completedAt), 1) };
    },
  },
  {
    id: "readiness-75", tier: "silver", category: "interview", link: "/interview",
    title: "Interview ready", description: "A mock interview rated you 75% ready or more.",
    howToEarn: "Reach 75+ interview readiness in a mock interview.",
    evaluate: (f) => {
      const best = f.interviews.reduce((m, i) => Math.max(m, i.readiness), 0);
      const hits = f.interviews.filter((i) => i.readiness >= 75).map((i) => i.lastActivityAt);
      return { current: Math.min(best, 75), target: 75, earned: hits.length > 0, earnedAt: nthDate(hits, 1) };
    },
  },
  /* Learning */
  {
    id: "skill-learned", tier: "bronze", category: "learning", link: "/roadmap",
    title: "New skill", description: "You marked a roadmap skill as learned.",
    howToEarn: "Mark one skill in your roadmap as learned.",
    evaluate: (f) => {
      const n = f.roadmapSkills.filter((s) => s.status === "learned").length;
      return { current: Math.min(n, 1), target: 1, earned: n >= 1, earnedAt: null };
    },
  },
  {
    id: "skills-learned-3", tier: "silver", category: "learning", link: "/roadmap",
    title: "Skill stack", description: "Three roadmap skills learned.",
    howToEarn: "Mark 3 roadmap skills as learned.",
    evaluate: (f) => {
      const n = f.roadmapSkills.filter((s) => s.status === "learned").length;
      return { current: Math.min(n, 3), target: 3, earned: n >= 3, earnedAt: null };
    },
  },
  /* Quests */
  {
    id: "first-quest", tier: "bronze", category: "quests", link: "/quests",
    title: "Quest begun", description: "You attempted your first quest.",
    howToEarn: "Attempt any quest.",
    evaluate: (f) => (f.quizzes ? count(f.quizzes.map((q) => q.createdAt), 1) : unavailable(1)),
  },
  {
    id: "quest-80", tier: "silver", category: "quests", link: "/quests",
    title: "Top marks", description: "You scored 80% or more on a quest.",
    howToEarn: "Score 80%+ on any quest track.",
    evaluate: (f) => {
      if (!f.quizzes) return unavailable(80);
      const best = f.quizzes.reduce((m, q) => Math.max(m, q.percent ?? 0), 0);
      const hits = f.quizzes.filter((q) => (q.percent ?? 0) >= 80).map((q) => q.createdAt);
      return { current: Math.min(Math.round(best), 80), target: 80, earned: hits.length > 0, earnedAt: nthDate(hits, 1) };
    },
  },
  {
    id: "quest-all-tracks", tier: "gold", category: "quests", link: "/quests",
    title: "All-rounder", description: "You attempted all four quest tracks.",
    howToEarn: `Attempt a quest in each of the ${QUEST_TRACK_COUNT} tracks.`,
    evaluate: (f) => (f.quizzes ? count(firstTrackDates(f.quizzes), QUEST_TRACK_COUNT) : unavailable(QUEST_TRACK_COUNT)),
  },
  /* Code */
  {
    id: "first-solve", tier: "bronze", category: "code", link: "/code",
    title: "Hello, world", description: "You solved your first coding problem.",
    howToEarn: "Get one coding problem accepted.",
    evaluate: (f) => (f.codeSubmissions ? count(solvedProblems(f.codeSubmissions), 1) : unavailable(1)),
  },
  {
    id: "solved-10", tier: "silver", category: "code", link: "/code",
    title: "Problem solver", description: "Ten different coding problems solved.",
    howToEarn: "Solve 10 different coding problems.",
    evaluate: (f) => (f.codeSubmissions ? count(solvedProblems(f.codeSubmissions), 10) : unavailable(10)),
  },
  {
    id: "code-streak-3", tier: "silver", category: "code", link: "/code",
    title: "Three-day coder", description: "You solved problems three days in a row.",
    howToEarn: "Get a problem accepted on 3 consecutive days (UTC).",
    evaluate: (f) => {
      if (!f.codeSubmissions) return unavailable(3);
      const solvedAt = f.codeSubmissions.filter((s) => s.solved).map((s) => s.createdAt);
      const at = firstStreakDate(solvedAt, 3);
      const longest = runs(solvedAt.map(dayNumber)).longest;
      return { current: Math.min(longest, 3), target: 3, earned: at !== null, earnedAt: at };
    },
  },
  /* Community */
  {
    id: "first-post", tier: "bronze", category: "community", link: "/community",
    title: "Said hello", description: "You wrote your first community post.",
    howToEarn: "Publish a post in the community.",
    evaluate: (f) => (f.community ? count(f.community.posts.map((p) => p.createdAt), 1) : unavailable(1)),
  },
  {
    id: "helpful-answer", tier: "silver", category: "community", link: "/community",
    title: "Helpful answer", description: "One of your answers got 3 or more upvotes.",
    howToEarn: "Write a comment that gets at least 3 upvotes.",
    evaluate: (f) => {
      if (!f.community) return unavailable(3);
      const best = f.community.comments.reduce((m, c) => Math.max(m, c.upvotes), 0);
      const hits = f.community.comments.filter((c) => c.upvotes >= 3).map((c) => c.createdAt);
      return { current: Math.min(best, 3), target: 3, earned: hits.length > 0, earnedAt: nthDate(hits, 1) };
    },
  },
  /* Extras */
  {
    id: "mentor-session", tier: "silver", category: "extras", link: "/mentors",
    title: "Mentored", description: "You completed a session with a mentor.",
    howToEarn: "Complete one mentor session.",
    evaluate: (f) => {
      if (!f.mentorSessions) return unavailable(1);
      const done = f.mentorSessions.filter((m) => m.status === "completed");
      return { current: Math.min(done.length, 1), target: 1, earned: done.length > 0, earnedAt: nthDate(done.map((m) => m.completedAt), 1) };
    },
  },
  {
    id: "video-resume", tier: "bronze", category: "extras", link: "/video-resume",
    title: "On camera", description: "You recorded a video resume.",
    howToEarn: "Record a video resume.",
    evaluate: (f) => (f.videoResumes ? count(f.videoResumes.map((v) => v.createdAt), 1) : unavailable(1)),
  },
  {
    id: "documents-5", tier: "bronze", category: "extras", link: "/documents",
    title: "Organised", description: "Five documents uploaded to your vault.",
    howToEarn: "Upload 5 documents.",
    evaluate: (f) => (f.documents ? count(f.documents.map((d) => d.createdAt), 5) : unavailable(5)),
  },
];

/** Every timestamp that counts as "active" for the streak. */
export function activityTimestamps(f: MilestoneFacts): Date[] {
  return [
    ...f.analyses.map((a) => a.createdAt),
    ...f.applications.map((a) => a.createdAt),
    ...f.applications.map((a) => a.stageChangedAt),
    ...f.interviews.map((i) => i.lastActivityAt),
    ...(f.quizzes ?? []).map((q) => q.createdAt),
    ...(f.codeSubmissions ?? []).map((s) => s.createdAt),
    ...(f.community?.posts ?? []).map((p) => p.createdAt),
    ...(f.community?.comments ?? []).map((c) => c.createdAt),
    ...(f.videoResumes ?? []).map((v) => v.createdAt),
    ...(f.documents ?? []).map((d) => d.createdAt),
  ].filter((d): d is Date => d instanceof Date);
}

export const EMPTY_FACTS: MilestoneFacts = {
  analyses: [],
  profileCompleteness: null,
  applications: [],
  interviews: [],
  roadmapSkills: [],
  quizzes: null,
  codeSubmissions: null,
  community: null,
  mentorSessions: null,
  videoResumes: null,
  documents: null,
};

export function computeMilestones(facts: MilestoneFacts, now: Date): MilestonesReport {
  const badges: Badge[] = RULES.map(({ evaluate, ...meta }) => {
    const e = evaluate(facts);
    const earned = e.earned ?? e.current >= e.target;
    return {
      ...meta,
      earned,
      earnedAt: earned ? e.earnedAt : null,
      progress: { current: Math.max(0, Math.min(e.current, e.target)), target: e.target },
      available: e.available ?? true,
    };
  });
  return {
    badges,
    earnedCount: badges.filter((b) => b.earned).length,
    total: badges.length,
    streak: activityStreak(activityTimestamps(facts), now),
    xp: xpSummary(badges),
  };
}
