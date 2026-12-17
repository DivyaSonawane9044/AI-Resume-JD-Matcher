/**
 * Career calendar: the user's own events merged with read-only dates derived from other features
 * (tracker reminders and interview-stage dates, roadmap weeks), plus an iCalendar (RFC 5545) export.
 * Everything here is pure so it can be tested without a database.
 */
import type { EventType } from "../../models/career/CareerEvent.js";
import { DAY_MS } from "./applicationStats.js";

export type EventSource = "own" | "tracker" | "roadmap";

export type CalendarEvent = {
  id: string;
  title: string;
  type: EventType;
  startsAt: Date;
  endsAt: Date | null;
  location: string;
  url: string;
  notes: string;
  remindAt: Date | null;
  source: EventSource;
  /** Derived events are edited where they come from (the tracker or the roadmap). */
  readOnly: boolean;
  /** In-app page for derived events. */
  link: string | null;
};

export type OwnEventInput = {
  _id: unknown;
  title: string;
  type: string;
  startsAt: Date;
  endsAt?: Date | null;
  location?: string | null;
  url?: string | null;
  notes?: string | null;
  remindAt?: Date | null;
};

export type DerivedApplication = {
  id: string;
  title: string;
  company: string;
  stage: string;
  stageChangedAt: Date | null;
  reminderAt: Date | null;
  jobUrl?: string;
  archived?: boolean;
};

export type DerivedRoadmap = {
  id: string;
  targetRole: string;
  createdAt: Date;
  skills: { name: string; status: string; weekPlan: { week: number; focus: string; tasks: string[] }[] }[];
};

export function ownEvent(e: OwnEventInput): CalendarEvent {
  return {
    id: String(e._id),
    title: e.title,
    type: e.type as EventType,
    startsAt: e.startsAt,
    endsAt: e.endsAt ?? null,
    location: e.location ?? "",
    url: e.url ?? "",
    notes: e.notes ?? "",
    remindAt: e.remindAt ?? null,
    source: "own",
    readOnly: false,
    link: null,
  };
}

const httpsOnly = (u: string | undefined) => (u && /^https:\/\//i.test(u) ? u : "");

/** Tracker reminders and the date each application reached the interview stage. */
export function applicationEvents(apps: DerivedApplication[]): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const a of apps) {
    if (a.archived) continue;
    const role = `${a.title} at ${a.company}`;
    if (a.reminderAt) {
      out.push({
        id: `app-${a.id}-reminder`,
        title: `Follow up: ${role}`,
        type: "deadline",
        startsAt: a.reminderAt,
        endsAt: null,
        location: "",
        url: httpsOnly(a.jobUrl),
        notes: "Reminder set in your application tracker.",
        remindAt: null,
        source: "tracker",
        readOnly: true,
        link: "/tracker",
      });
    }
    if (a.stage === "interview" && a.stageChangedAt) {
      out.push({
        id: `app-${a.id}-interview`,
        title: `Interview stage: ${role}`,
        type: "interview",
        startsAt: a.stageChangedAt,
        endsAt: null,
        location: "",
        url: httpsOnly(a.jobUrl),
        notes: "The day this application moved to the interview stage in your tracker.",
        remindAt: null,
        source: "tracker",
        readOnly: true,
        link: "/tracker",
      });
    }
  }
  return out;
}

/** One week-long study block per roadmap week, starting on the day the roadmap was made. */
export function roadmapEvents(roadmap: DerivedRoadmap | null): CalendarEvent[] {
  if (!roadmap) return [];
  const start = roadmap.createdAt.getTime();
  return roadmap.skills.flatMap((s) =>
    s.weekPlan.map((w) => ({
      id: `roadmap-${roadmap.id}-w${w.week}`,
      title: `Week ${w.week}: ${w.focus}`,
      type: "study" as const,
      startsAt: new Date(start + (w.week - 1) * 7 * DAY_MS),
      endsAt: new Date(start + w.week * 7 * DAY_MS),
      location: "",
      url: "",
      notes: [`${s.name} (${s.status}) · ${roadmap.targetRole} roadmap`, ...w.tasks.map((t) => `- ${t}`)].join("\n"),
      remindAt: null,
      source: "roadmap" as const,
      readOnly: true,
      link: "/roadmap",
    })),
  );
}

/** True when the event overlaps [from, to]. */
export function inRange(e: Pick<CalendarEvent, "startsAt" | "endsAt">, from: Date, to: Date): boolean {
  const end = e.endsAt ?? e.startsAt;
  return e.startsAt.getTime() <= to.getTime() && end.getTime() >= from.getTime();
}

export function mergeEvents(groups: CalendarEvent[][], from: Date, to: Date): CalendarEvent[] {
  const seen = new Set<string>();
  return groups
    .flat()
    .filter((e) => inRange(e, from, to) && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.title.localeCompare(b.title));
}

/* ─── iCalendar ─────────────────────────────────────────────────────────────── */

/** RFC 5545 §3.3.11 TEXT escaping. */
export function escapeIcsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

/** UTC date-time, e.g. 20261217T093000Z. */
export function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Folds a content line to 75 octets (continuation lines start with one space), never splitting a UTF-8 character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  let curBytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines lose one octet to the leading space
    if (curBytes + b > limit) {
      parts.push(cur);
      cur = "";
      curBytes = 0;
    }
    cur += ch;
    curBytes += b;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

export const ICS_DOMAIN = "resumematch.dev";

export function toIcs(events: CalendarEvent[], now: Date, calName = "ResumeMatch career calendar"): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ResumeMatch AI//Career calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];
  const stamp = icsDate(now);
  for (const e of events) {
    const end = e.endsAt && e.endsAt.getTime() > e.startsAt.getTime() ? e.endsAt : new Date(e.startsAt.getTime() + 60 * 60 * 1000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id.replace(/[^A-Za-z0-9-]/g, "")}@${ICS_DOMAIN}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDate(e.startsAt)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${escapeIcsText(e.title)}`,
      `CATEGORIES:${escapeIcsText(e.type.toUpperCase())}`,
    );
    if (e.notes) lines.push(`DESCRIPTION:${escapeIcsText(e.notes)}`);
    if (e.location) lines.push(`LOCATION:${escapeIcsText(e.location)}`);
    if (e.url && /^https:\/\//i.test(e.url)) lines.push(`URL:${e.url.replace(/[\r\n]/g, "")}`);
    if (e.remindAt && e.remindAt.getTime() <= e.startsAt.getTime()) {
      lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeIcsText(e.title)}`, `TRIGGER;VALUE=DATE-TIME:${icsDate(e.remindAt)}`, "END:VALARM");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
