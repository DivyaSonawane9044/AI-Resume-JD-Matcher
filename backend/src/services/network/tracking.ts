/**
 * Pure helpers for outreach tracking: status changes (with history), follow-up suggestions,
 * reminders and stats. No I/O, so the rules are unit-testable.
 */
import type { OutreachChannel, OutreachKind, OutreachStatus } from "../../models/Outreach.js";

export const DAY_MS = 86_400_000;

/** Minimum sent messages before a reply rate is shown as a number. */
export const MIN_SAMPLE = 5;

/**
 * Days to wait before following up, by kind. null = no follow-up expected (a thank-you note).
 * Common recruiter guidance is roughly one working week; referral asks get a little less.
 */
export const FOLLOW_UP_DAYS: Record<OutreachKind, number | null> = {
  connection_request: 7,
  application_follow_up: 7,
  referral_request: 5,
  hiring_manager_intro: 7,
  thank_you: null,
  interview_follow_up: 5,
};

export function suggestFollowUp(kind: OutreachKind, sentAt: Date): Date | null {
  const days = FOLLOW_UP_DAYS[kind];
  return days == null ? null : new Date(sentAt.getTime() + days * DAY_MS);
}

export type StatusState = {
  kind: OutreachKind;
  status: OutreachStatus;
  sentAt: Date | null;
  followUpAt: Date | null;
  history: { status: OutreachStatus; at: Date; note: string }[];
};

export type StatusChange = { status: OutreachStatus; note?: string; sentAt?: Date; followUpAt?: Date | null };

/**
 * Applies a status change and appends it to the history.
 *  - sent: sentAt = given or now; followUpAt = given, else the suggestion for the kind
 *  - replied / no_response: also sets sentAt if it was never set (it was obviously sent)
 *  - replied / no_response / closed: clears the follow-up unless one is given
 *  - draft: clears sentAt and the follow-up (the user is un-sending a mistake)
 * Re-sending the same status with no note and no dates is a no-op (no duplicate history entry).
 */
export function applyStatusChange<T extends StatusState>(state: T, change: StatusChange, now = new Date()): { next: T; changed: boolean } {
  const same = change.status === state.status && !change.note && change.sentAt === undefined && change.followUpAt === undefined;
  if (same) return { next: state, changed: false };

  const next = { ...state, status: change.status, history: [...state.history] };
  switch (change.status) {
    case "sent": {
      const sentAt = change.sentAt ?? now;
      next.sentAt = sentAt;
      next.followUpAt = change.followUpAt !== undefined ? change.followUpAt : suggestFollowUp(state.kind, sentAt);
      break;
    }
    case "replied":
    case "no_response":
      next.sentAt = state.sentAt ?? change.sentAt ?? now;
      next.followUpAt = change.followUpAt ?? null;
      break;
    case "closed":
      next.followUpAt = change.followUpAt ?? null;
      break;
    case "draft":
      next.sentAt = null;
      next.followUpAt = change.followUpAt ?? null;
      break;
  }
  next.history.push({ status: change.status, at: now, note: change.note ?? "" });
  return { next, changed: true };
}

/* ─── Reminders ────────────────────────────────────────────────────────────────── */

/** Statuses that still want a follow-up. */
export const OPEN_STATUSES: OutreachStatus[] = ["draft", "sent", "no_response"];

/** Start/end of the user's "today" in UTC, from their getTimezoneOffset() (minutes, UTC − local). */
export function dayBounds(now: Date, tzOffsetMinutes = 0) {
  const offsetMs = tzOffsetMinutes * 60_000;
  const localMs = now.getTime() - offsetMs;
  const start = Math.floor(localMs / DAY_MS) * DAY_MS + offsetMs;
  return { start: new Date(start), end: new Date(start + DAY_MS) };
}

export type ReminderState = "overdue" | "due" | "upcoming";

export function reminderState(followUpAt: Date, bounds: { start: Date; end: Date }): { state: ReminderState; daysOverdue: number } {
  const f = followUpAt.getTime();
  if (f < bounds.start.getTime()) return { state: "overdue", daysOverdue: Math.ceil((bounds.start.getTime() - f) / DAY_MS) };
  if (f < bounds.end.getTime()) return { state: "due", daysOverdue: 0 };
  return { state: "upcoming", daysOverdue: 0 };
}

/* ─── Stats ────────────────────────────────────────────────────────────────────── */

export type StatsOutreach = {
  kind: OutreachKind;
  channel: OutreachChannel;
  status: OutreachStatus;
  sentAt: Date | null;
  followUpAt: Date | null;
  history: { status: OutreachStatus }[];
};

export type RateBucket = { sent: number; replied: number; replyRate: number | null; sampleSize: number; enoughData: boolean };

const everReplied = (o: StatsOutreach) => o.status === "replied" || o.history.some((h) => h.status === "replied");
/** Closing a draft without sending it doesn't count as sent. */
const wasSent = (o: StatsOutreach) => o.sentAt != null || o.status === "sent" || o.status === "replied" || o.status === "no_response";

function bucket(items: StatsOutreach[]): RateBucket {
  const sent = items.filter(wasSent);
  const replied = sent.filter(everReplied).length;
  const enoughData = sent.length >= MIN_SAMPLE;
  return {
    sent: sent.length,
    replied,
    replyRate: enoughData ? Math.round((replied / sent.length) * 1000) / 10 : null,
    sampleSize: sent.length,
    enoughData,
  };
}

/** Totals and reply rates from the user's real data. Rates are null until MIN_SAMPLE messages were sent. */
export function computeNetworkStats(contacts: { verified: boolean }[], outreach: StatsOutreach[], now = new Date()) {
  const group = <K extends string>(key: (o: StatsOutreach) => K, keys: readonly K[]) =>
    keys.map((k) => {
      const items = outreach.filter((o) => key(o) === k);
      return { key: k, total: items.length, ...bucket(items) };
    });

  const kinds = [...new Set(outreach.map((o) => o.kind))].sort();
  const channels = [...new Set(outreach.map((o) => o.channel))].sort();

  return {
    totals: {
      contacts: contacts.length,
      confirmedContacts: contacts.filter((c) => c.verified).length,
      outreach: outreach.length,
      drafts: outreach.filter((o) => o.status === "draft").length,
      sent: outreach.filter(wasSent).length,
      replied: outreach.filter(everReplied).length,
      awaitingReply: outreach.filter((o) => o.status === "sent").length,
      overdueFollowUps: outreach.filter((o) => o.followUpAt && OPEN_STATUSES.includes(o.status) && o.followUpAt.getTime() < now.getTime()).length,
    },
    overall: bucket(outreach),
    byKind: group((o) => o.kind, kinds),
    byChannel: group((o) => o.channel, channels),
    minSample: MIN_SAMPLE,
  };
}
export type NetworkStats = ReturnType<typeof computeNetworkStats>;
