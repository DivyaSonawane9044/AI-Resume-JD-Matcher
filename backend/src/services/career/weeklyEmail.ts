/**
 * The weekly career report by email (opt-in, see NotificationPrefs).
 *
 *  - gatherWeeklyReport: loads the user's applications + recent analyses and runs the same
 *    computeWeeklyReport the Tracker's "This week" card uses.
 *  - renderWeeklyEmail: pure, returns { subject, html, text }. Inline styles and tables only, so it
 *    renders in Gmail/Outlook; every user-supplied string is HTML-escaped.
 *  - runWeeklyDigest: sends to opted-in users whose last digest is older than 6.5 days. Each user
 *    is claimed with a conditional update first, so two API instances never email anyone twice.
 *  - startWeeklyDigestScheduler: hourly timer (unref'd), never started in tests.
 */
import { Types } from "mongoose";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { AnalysisModel } from "../../models/Analysis.js";
import { UserModel } from "../../models/User.js";
import { ApplicationModel, type ApplicationStage } from "../../models/career/Application.js";
import { NotificationPrefsModel } from "../../models/career/NotificationPrefs.js";
import { computeWeeklyReport, DAY_MS, type StatsApplication, type WeeklyReport, type WeekNumbers } from "./applicationStats.js";
import { sendEmail, type SendResult } from "./email.js";

/** A digest is due once the last one is more than 6.5 days old (so a weekly send never drifts past the hourly tick). */
export const DIGEST_INTERVAL_MS = 6.5 * DAY_MS;
const TICK_MS = 60 * 60 * 1000;
const FIRST_TICK_MS = 60_000;
const BATCH = 200;

/* ─── Data ─────────────────────────────────────────────────────────────────── */

const STATS_FIELDS = "title company stage platform appliedAt repliedAt reminderAt stageChangedAt createdAt archived";

export async function gatherWeeklyReport(userId: string, now: Date): Promise<WeeklyReport> {
  const [docs, analyses] = await Promise.all([
    ApplicationModel.find({ userId }).select(STATS_FIELDS).lean(),
    AnalysisModel.find({ userId: new Types.ObjectId(userId), createdAt: { $gte: new Date(now.getTime() - 14 * DAY_MS), $lt: now } })
      .select("score createdAt")
      .lean(),
  ]);
  const apps: StatsApplication[] = docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    company: d.company,
    stage: d.stage as ApplicationStage,
    platform: d.platform,
    appliedAt: d.appliedAt ?? null,
    repliedAt: d.repliedAt ?? null,
    reminderAt: d.reminderAt ?? null,
    stageChangedAt: d.stageChangedAt ?? null,
    createdAt: d.createdAt,
    archived: d.archived,
  }));
  return computeWeeklyReport(apps, analyses.map((a) => ({ score: a.score, createdAt: a.createdAt })), now);
}

/* ─── Rendering ────────────────────────────────────────────────────────────── */

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const appUrl = () => (env.clientOrigins[0] ?? "http://localhost:5173").replace(/\/+$/, "");

const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const formatRange = (from: Date, to: Date) => `${dayFmt.format(from)} – ${dayFmt.format(new Date(to.getTime() - 1))}`;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function delta(current: number, previous: number): string {
  const d = current - previous;
  if (d === 0) return "same as last week";
  return `${d > 0 ? "+" : "−"}${Math.abs(d)} vs last week`;
}

type Metric = { key: keyof Omit<WeekNumbers, "avgScore">; label: string };
const METRICS: Metric[] = [
  { key: "applicationsSent", label: "Applications sent" },
  { key: "replies", label: "Replies" },
  { key: "stageMoves", label: "Stage moves" },
  { key: "analysesRun", label: "Analyses run" },
];

export function weeklySubject(report: WeeklyReport): string {
  const { applicationsSent, replies } = report.current;
  if (!applicationsSent && !replies) return "Your weekly career report: your next steps";
  return `Your weekly career report: ${plural(applicationsSent, "application")} sent, ${plural(replies, "reply", "replies")}`;
}

/** Pure. `user.name` is the account name; only the first word is used in the greeting. */
export function renderWeeklyEmail(report: WeeklyReport, user: { name: string }, opts: { baseUrl?: string } = {}) {
  const base = (opts.baseUrl ?? appUrl()).replace(/\/+$/, "");
  const firstName = user.name.trim().split(/\s+/)[0] || "there";
  const range = formatRange(report.range.from, report.range.to);
  const { current, previous, nextActions } = report;
  const subject = weeklySubject(report);
  const trackerUrl = `${base}/tracker`;
  const settingsUrl = `${base}/settings`;

  /* Plain text */
  const text = [
    `Hi ${firstName},`,
    "",
    `Here's your job search for ${range}.`,
    "",
    ...METRICS.map((m) => `${m.label}: ${current[m.key]} (${delta(current[m.key], previous[m.key])})`),
    current.avgScore != null ? `Average match score: ${current.avgScore}` : "",
    "",
    nextActions.length ? "Next steps:" : "",
    ...nextActions.map((a, i) => `${i + 1}. ${a.title}: ${a.detail}`),
    "",
    `Open your tracker: ${trackerUrl}`,
    "",
    `You're getting this because you turned on weekly reports. Turn them off in Settings: ${settingsUrl}`,
  ]
    .filter((l, i, all) => l !== "" || all[i - 1] !== "")
    .join("\n");

  /* HTML (inline styles; colours match the app's light theme) */
  const c = { bg: "#f7f6fe", surface: "#ffffff", border: "#e4e0f5", fg: "#17132e", muted: "#4a4566", accent: "#5b3fd6", accentText: "#4f33c4", soft: "#efebff" };
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const metricCells = METRICS.map(
    (m) => `<td style="${font}width:25%;padding:12px 8px;text-align:center;vertical-align:top;border:1px solid ${c.border};border-radius:12px;background:${c.surface};">
<div style="font-size:26px;line-height:32px;font-weight:700;color:${c.fg};">${current[m.key]}</div>
<div style="font-size:13px;line-height:18px;color:${c.muted};">${m.label}</div>
<div style="font-size:12px;line-height:16px;color:${c.accentText};margin-top:4px;">${escapeHtml(delta(current[m.key], previous[m.key]))}</div>
</td>`,
  ).join('<td style="width:8px;"></td>');

  const actions = nextActions
    .map(
      (a) => `<tr><td style="${font}padding:12px 16px;border-top:1px solid ${c.border};">
<div style="font-size:15px;line-height:21px;font-weight:600;color:${c.fg};">${escapeHtml(a.title)}</div>
<div style="font-size:14px;line-height:20px;color:${c.muted};">${escapeHtml(a.detail)}</div>
</td></tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${c.bg};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.bg};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">
<tr><td style="${font}padding:0 4px 16px;font-size:15px;font-weight:700;color:${c.accentText};">ResumeMatch AI</td></tr>
<tr><td style="${font}background:${c.surface};border:1px solid ${c.border};border-radius:16px;padding:24px;">
<h1 style="margin:0 0 8px;font-size:22px;line-height:28px;color:${c.fg};">Your week in review</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:22px;color:${c.muted};">Hi ${escapeHtml(firstName)}, here's your job search for ${escapeHtml(range)}.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;"><tr>${metricCells}</tr></table>
${current.avgScore != null ? `<p style="margin:16px 0 0;font-size:14px;line-height:20px;color:${c.muted};">Average match score this week: <strong style="color:${c.fg};">${current.avgScore}</strong>${previous.avgScore != null ? ` (last week ${previous.avgScore})` : ""}</p>` : ""}
${nextActions.length ? `<h2 style="margin:24px 0 8px;font-size:17px;line-height:24px;color:${c.fg};">Your next steps</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.soft};border-radius:12px;">${actions}</table>` : ""}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr><td style="border-radius:10px;background:${c.accent};">
<a href="${escapeHtml(trackerUrl)}" style="${font}display:inline-block;padding:12px 20px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open your tracker</a>
</td></tr></table>
</td></tr>
<tr><td style="${font}padding:16px 4px;font-size:12px;line-height:18px;color:${c.muted};">You're getting this because you turned on weekly reports. <a href="${escapeHtml(settingsUrl)}" style="color:${c.accentText};">Turn them off in Settings</a>.</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject, html, text };
}

/* ─── Sending ──────────────────────────────────────────────────────────────── */

type Sender = (msg: { to: string; subject: string; html: string; text: string }) => Promise<SendResult>;

/** Builds and sends the current report to one user's account email. */
export async function sendWeeklyReportTo(user: { id: string; name: string; email: string }, now: Date, send: Sender = sendEmail) {
  const report = await gatherWeeklyReport(user.id, now);
  const email = renderWeeklyEmail(report, user);
  return send({ to: user.email, ...email });
}

/** Pure: is this user's digest due? */
export function isDigestDue(pref: { weeklyReportEmail: boolean; lastWeeklySentAt?: Date | null }, now: Date): boolean {
  if (!pref.weeklyReportEmail) return false;
  if (!pref.lastWeeklySentAt) return true;
  return now.getTime() - new Date(pref.lastWeeklySentAt).getTime() > DIGEST_INTERVAL_MS;
}

export type DigestSummary = { due: number; sent: number; mocked: number; failed: number; skipped: number };

export async function runWeeklyDigest(now = new Date(), { send = sendEmail as Sender, batch = BATCH } = {}): Promise<DigestSummary> {
  const cutoff = new Date(now.getTime() - DIGEST_INTERVAL_MS);
  const due = await NotificationPrefsModel.find({
    weeklyReportEmail: true,
    $or: [{ lastWeeklySentAt: null }, { lastWeeklySentAt: { $lt: cutoff } }],
  })
    .sort({ lastWeeklySentAt: 1 })
    .limit(batch)
    .lean();

  const summary: DigestSummary = { due: due.length, sent: 0, mocked: 0, failed: 0, skipped: 0 };
  for (const pref of due) {
    if (!isDigestDue(pref, now)) continue;
    const previous = pref.lastWeeklySentAt ?? null;
    // Claim first: only the instance whose update matches sends this user's digest.
    const claim = await NotificationPrefsModel.updateOne(
      { _id: pref._id, weeklyReportEmail: true, lastWeeklySentAt: previous },
      { $set: { lastWeeklySentAt: now } },
    );
    if (!claim.modifiedCount) continue;

    const user = await UserModel.findById(pref.userId).select("name email isDemo").lean();
    if (!user || user.isDemo) {
      summary.skipped++;
      continue;
    }
    try {
      const result = await sendWeeklyReportTo({ id: String(user._id), name: user.name, email: user.email }, now, send);
      if (result.delivered) summary.sent++;
      else if (result.reason === "no_key") summary.mocked++;
      else throw new Error(`send failed${"status" in result && result.status ? ` (${result.status})` : ""}`);
    } catch (err) {
      summary.failed++;
      // Release the claim so the next hourly tick retries.
      await NotificationPrefsModel.updateOne({ _id: pref._id, lastWeeklySentAt: now }, { $set: { lastWeeklySentAt: previous } });
      logger.warn(`[weekly-email] digest for user ${String(pref.userId)} failed: ${(err as Error)?.message}`);
    }
  }
  return summary;
}

let timer: NodeJS.Timeout | null = null;
let running = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    const s = await runWeeklyDigest(new Date());
    if (s.due) logger.info(`[weekly-email] due ${s.due}, sent ${s.sent}, mock ${s.mocked}, failed ${s.failed}, skipped ${s.skipped}`);
  } catch (err) {
    logger.error("[weekly-email] digest run failed:", err);
  } finally {
    running = false;
  }
}

/** Starts the hourly digest check. Returns a stop function. Never runs in tests. */
export function startWeeklyDigestScheduler(): () => void {
  if (env.isTest) return () => undefined;
  if (timer) return stopWeeklyDigestScheduler;
  const first = setTimeout(() => {
    void tick();
    timer = setInterval(() => void tick(), TICK_MS);
    timer.unref();
  }, FIRST_TICK_MS);
  first.unref();
  timer = first;
  logger.info("[weekly-email] scheduler started (hourly)");
  return stopWeeklyDigestScheduler;
}

export function stopWeeklyDigestScheduler() {
  if (timer) {
    clearTimeout(timer);
    clearInterval(timer);
  }
  timer = null;
}
