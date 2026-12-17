/**
 * Tracker analytics and the weekly career report. Pure functions over plain arrays (no Mongo),
 * so every rule here is unit-tested without a database. `now` is always passed in.
 */
import { APPLICATION_STAGES, type ApplicationStage } from "../../models/career/Application.js";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Stages that count as "the company replied" (first response of any kind). */
export const REPLY_STAGES: readonly ApplicationStage[] = ["test", "interview", "offer", "rejected"];
/** Stages that mean the user has applied. */
export const APPLIED_STAGES: readonly ApplicationStage[] = ["applied", ...REPLY_STAGES];

/** The fields these computations need. Lean Mongo docs and DTOs both fit. */
export type StatsApplication = {
  id: string;
  title: string;
  company: string;
  stage: ApplicationStage;
  platform?: string | null;
  appliedAt?: Date | null;
  repliedAt?: Date | null;
  reminderAt?: Date | null;
  stageChangedAt?: Date | null;
  createdAt: Date;
  archived?: boolean | null;
};

export type StatsAnalysis = { score: number; createdAt: Date };

const time = (d: Date | null | undefined) => (d ? new Date(d).getTime() : null);
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;
const platformName = (p: string | null | undefined) => p?.trim() || "Not set";

/** Has the user applied? An explicit appliedAt, or a stage that implies it. */
export const hasApplied = (a: StatsApplication) => a.appliedAt != null || APPLIED_STAGES.includes(a.stage);
/** Did the company reply? An explicit repliedAt, or a reply stage. */
export const hasReplied = (a: StatsApplication) => a.repliedAt != null || REPLY_STAGES.includes(a.stage);

/**
 * Auto-dates for a stage change (mutates and returns `target`):
 * appliedAt is set when moving to applied or later; repliedAt when moving to a reply stage.
 * Existing dates are never overwritten.
 */
export function applyStageDates<T extends { appliedAt?: Date | null; repliedAt?: Date | null }>(target: T, stage: ApplicationStage, now: Date): T {
  if (APPLIED_STAGES.includes(stage) && target.appliedAt == null) target.appliedAt = now;
  if (REPLY_STAGES.includes(stage) && target.repliedAt == null) target.repliedAt = now;
  return target;
}

export type PlatformStat = { platform: string; applied: number; replied: number; replyRate: number };
export type ReminderItem = { id: string; title: string; company: string; stage: ApplicationStage; reminderAt: Date };

export type ApplicationStats = {
  total: number;
  funnel: { stage: ApplicationStage; count: number }[];
  applied: number;
  replied: number;
  /** Percent (0–100) of applied applications that got any reply. */
  responseRate: number;
  platforms: PlatformStat[];
  /** Mean days from appliedAt to repliedAt; null when there's no pair yet. */
  avgDaysToReply: number | null;
  upcomingReminders: ReminderItem[];
};

export function platformStats(apps: StatsApplication[]): PlatformStat[] {
  const map = new Map<string, { applied: number; replied: number }>();
  for (const a of apps) {
    if (!hasApplied(a)) continue;
    const key = platformName(a.platform);
    const row = map.get(key) ?? { applied: 0, replied: 0 };
    row.applied++;
    if (hasReplied(a)) row.replied++;
    map.set(key, row);
  }
  return [...map.entries()]
    .map(([platform, r]) => ({ platform, ...r, replyRate: pct(r.replied, r.applied) }))
    .sort((a, b) => b.applied - a.applied || a.platform.localeCompare(b.platform));
}

export function avgDaysToReply(apps: StatsApplication[]): number | null {
  const gaps = apps
    .map((a) => {
      const applied = time(a.appliedAt);
      const replied = time(a.repliedAt);
      return applied != null && replied != null && replied >= applied ? (replied - applied) / DAY_MS : null;
    })
    .filter((g): g is number => g != null);
  return gaps.length ? round1(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null;
}

export function upcomingReminders(apps: StatsApplication[], now: Date, days = 7): ReminderItem[] {
  const from = now.getTime();
  const to = from + days * DAY_MS;
  return apps
    .filter((a) => !a.archived && a.reminderAt && time(a.reminderAt)! >= from && time(a.reminderAt)! <= to)
    .sort((a, b) => time(a.reminderAt)! - time(b.reminderAt)!)
    .map((a) => ({ id: a.id, title: a.title, company: a.company, stage: a.stage, reminderAt: new Date(a.reminderAt!) }));
}

export function computeApplicationStats(apps: StatsApplication[], now: Date): ApplicationStats {
  const active = apps.filter((a) => !a.archived);
  const applied = apps.filter(hasApplied);
  const replied = applied.filter(hasReplied);
  return {
    total: active.length,
    funnel: APPLICATION_STAGES.map((stage) => ({ stage, count: active.filter((a) => a.stage === stage).length })),
    applied: applied.length,
    replied: replied.length,
    responseRate: pct(replied.length, applied.length),
    platforms: platformStats(apps),
    avgDaysToReply: avgDaysToReply(apps),
    upcomingReminders: upcomingReminders(apps, now),
  };
}

/* ───────────────────────────── Weekly report ───────────────────────────── */

export type WeekNumbers = {
  applicationsSent: number;
  replies: number;
  stageMoves: number;
  analysesRun: number;
  /** Mean analysis score in the window, null when none were run. */
  avgScore: number | null;
};

export type NextActionKind = "reminder" | "follow_up" | "platform" | "apply" | "analyse" | "save";
export type NextAction = { kind: NextActionKind; title: string; detail: string; applicationId?: string };

export type WeeklyReport = {
  range: { from: Date; to: Date; previousFrom: Date };
  current: WeekNumbers;
  previous: WeekNumbers;
  nextActions: NextAction[];
};

const inWindow = (d: Date | null | undefined, from: number, to: number) => {
  const t = time(d);
  return t != null && t >= from && t < to;
};

/** A stage move = the stage changed inside the window, and not just at creation time. */
const movedIn = (a: StatsApplication, from: number, to: number) =>
  inWindow(a.stageChangedAt, from, to) && time(a.stageChangedAt)! - a.createdAt.getTime() > 1000;

function weekNumbers(apps: StatsApplication[], analyses: StatsAnalysis[], from: number, to: number): WeekNumbers {
  const scores = analyses.filter((x) => inWindow(x.createdAt, from, to)).map((x) => x.score);
  return {
    applicationsSent: apps.filter((a) => inWindow(a.appliedAt, from, to)).length,
    replies: apps.filter((a) => inWindow(a.repliedAt, from, to)).length,
    stageMoves: apps.filter((a) => movedIn(a, from, to)).length,
    analysesRun: scores.length,
    avgScore: scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : null,
  };
}

const daysAgo = (d: Date, now: Date) => Math.floor((now.getTime() - new Date(d).getTime()) / DAY_MS);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Rule-based suggestions, most urgent first. Always returns up to `limit` (3) actions. */
export function nextActions(apps: StatsApplication[], current: WeekNumbers, now: Date, limit = 3): NextAction[] {
  const live = apps.filter((a) => !a.archived && a.stage !== "offer" && a.stage !== "rejected");
  const out: NextAction[] = [];

  // 1. Reminders due within a day (including overdue ones).
  const due = live
    .filter((a) => a.reminderAt && time(a.reminderAt)! <= now.getTime() + DAY_MS)
    .sort((a, b) => time(a.reminderAt)! - time(b.reminderAt)!);
  if (due.length === 1) {
    out.push({ kind: "reminder", title: `Reminder: ${due[0]!.title} at ${due[0]!.company}`, detail: "Your reminder for this application is due.", applicationId: due[0]!.id });
  } else if (due.length > 1) {
    out.push({ kind: "reminder", title: `${plural(due.length, "reminder")} due`, detail: `Starting with ${due[0]!.title} at ${due[0]!.company}.`, applicationId: due[0]!.id });
  }

  // 2. Applied more than 7 days ago with no reply: follow up.
  const stale = live
    .filter((a) => a.stage === "applied" && a.appliedAt && !a.repliedAt && daysAgo(a.appliedAt, now) > 7)
    .sort((a, b) => time(a.appliedAt)! - time(b.appliedAt)!);
  if (stale.length) {
    const oldest = stale[0]!;
    out.push({
      kind: "follow_up",
      title: stale.length === 1 ? `Follow up with ${oldest.company}` : `Follow up on ${plural(stale.length, "application")}`,
      detail: `${oldest.title} at ${oldest.company} was sent ${daysAgo(oldest.appliedAt!, now)} days ago with no reply.`,
      applicationId: oldest.id,
    });
  }

  // 3. A platform with enough data and a poor reply rate.
  const weak = platformStats(apps)
    .filter((p) => p.platform !== "Not set" && p.applied >= 3 && p.replyRate < 20)
    .sort((a, b) => a.replyRate - b.replyRate || b.applied - a.applied)[0];
  if (weak) {
    out.push({
      kind: "platform",
      title: `Rethink ${weak.platform}`,
      detail: `Only ${weak.replyRate}% of your ${weak.applied} ${weak.platform} applications got a reply. Try a referral or another platform.`,
    });
  }

  // Fallbacks keep the list useful for new users.
  const saved = live.filter((a) => a.stage === "saved");
  if (out.length < limit && current.applicationsSent === 0 && saved.length) {
    out.push({ kind: "apply", title: `Apply to ${Math.min(3, saved.length)} saved ${saved.length === 1 ? "job" : "jobs"}`, detail: "You haven't sent an application this week.", applicationId: saved[0]!.id });
  }
  if (out.length < limit && current.analysesRun === 0) {
    out.push({ kind: "analyse", title: "Check your fit for your next job", detail: "Run an analysis before you apply, so you know which keywords to add." });
  }
  if (out.length < limit && !saved.length) {
    out.push({ kind: "save", title: "Save a few jobs to track", detail: "Add jobs you're interested in so you can track them from saved to offer." });
  }
  return out.slice(0, limit);
}

export function computeWeeklyReport(apps: StatsApplication[], analyses: StatsAnalysis[], now: Date): WeeklyReport {
  const to = now.getTime();
  const from = to - 7 * DAY_MS;
  const previousFrom = from - 7 * DAY_MS;
  const current = weekNumbers(apps, analyses, from, to);
  return {
    range: { from: new Date(from), to: new Date(to), previousFrom: new Date(previousFrom) },
    current,
    previous: weekNumbers(apps, analyses, previousFrom, from),
    nextActions: nextActions(apps, current, now),
  };
}
