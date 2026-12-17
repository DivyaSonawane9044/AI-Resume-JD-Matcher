import type { BookingStatus, MentorSlot } from "../../types/career/mentors";

/** The viewer's IANA time zone, e.g. "Asia/Kolkata". */
export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Short zone label for a date in the viewer's zone, e.g. "IST" or "GMT+5:30". */
export function zoneLabel(date = new Date(), timeZone = viewerTimeZone()): string {
  try {
    const part = new Intl.DateTimeFormat(undefined, { timeZone, timeZoneName: "short" }).formatToParts(date).find((p) => p.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function formatTime(iso: string, timeZone = viewerTimeZone()) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZone });
}

export function formatDay(iso: string, timeZone = viewerTimeZone()) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone });
}

/** "Thu, 18 Dec · 3:30 pm (IST)" */
export function formatSlot(iso: string, timeZone = viewerTimeZone()) {
  return `${formatDay(iso, timeZone)} · ${formatTime(iso, timeZone)} (${zoneLabel(new Date(iso), timeZone)})`;
}

/** Calendar day key (YYYY-MM-DD) of an instant in a given zone. */
export function dayKey(iso: string, timeZone = viewerTimeZone()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Slots grouped by the viewer's local day, in order. */
export function groupSlotsByDay<T extends MentorSlot>(slots: T[], timeZone = viewerTimeZone()): { key: string; label: string; slots: T[] }[] {
  const groups = new Map<string, { key: string; label: string; slots: T[] }>();
  for (const s of [...slots].sort((a, b) => a.start.localeCompare(b.start))) {
    const key = dayKey(s.start, timeZone);
    if (!groups.has(key)) groups.set(key, { key, label: formatDay(s.start, timeZone), slots: [] });
    groups.get(key)!.slots.push(s);
  }
  return [...groups.values()];
}

/** Value for <input type="datetime-local"> in the viewer's zone. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value (viewer's zone) → ISO, or null when empty/invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  requested: "Requested",
  accepted: "Accepted",
  declined: "Declined",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const STATUS_TONES: Record<BookingStatus, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  requested: "warning",
  accepted: "success",
  declined: "danger",
  cancelled: "neutral",
  completed: "accent",
};

/** A few common zones for the profile form; the viewer's own zone is always offered first. */
export const COMMON_TIME_ZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

export function isFuture(iso: string, now = Date.now()) {
  return new Date(iso).getTime() > now;
}
