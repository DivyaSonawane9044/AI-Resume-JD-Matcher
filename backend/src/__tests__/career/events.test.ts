import { describe, expect, it } from "vitest";
import {
  applicationEvents,
  escapeIcsText,
  foldLine,
  icsDate,
  inRange,
  mergeEvents,
  ownEvent,
  roadmapEvents,
  toIcs,
} from "../../services/career/events.js";

const d = (iso: string) => new Date(iso);

describe("derived events", () => {
  it("turns tracker reminders and interview-stage dates into read-only events, skipping archived ones", () => {
    const ev = applicationEvents([
      { id: "a1", title: "SDE", company: "Acme", stage: "interview", stageChangedAt: d("2026-12-10T09:00:00Z"), reminderAt: d("2026-12-20T09:00:00Z"), jobUrl: "http://insecure.example" },
      { id: "a2", title: "QA", company: "Beta", stage: "applied", stageChangedAt: d("2026-12-01T00:00:00Z"), reminderAt: null },
      { id: "a3", title: "Old", company: "Gone", stage: "interview", stageChangedAt: d("2026-12-01T00:00:00Z"), reminderAt: d("2026-12-02T00:00:00Z"), archived: true },
    ]);
    expect(ev.map((e) => e.id)).toEqual(["app-a1-reminder", "app-a1-interview"]);
    expect(ev[0]).toMatchObject({ title: "Follow up: SDE at Acme", source: "tracker", readOnly: true, link: "/tracker", url: "" });
    expect(ev[1]).toMatchObject({ type: "interview" });
  });

  it("lays roadmap weeks out from the roadmap's creation date", () => {
    const ev = roadmapEvents({
      id: "r1",
      targetRole: "Backend",
      createdAt: d("2026-12-01T00:00:00Z"),
      skills: [
        { name: "Docker", status: "todo", weekPlan: [{ week: 1, focus: "Docker foundations", tasks: ["Read docs"] }, { week: 2, focus: "Build", tasks: [] }] },
      ],
    });
    expect(ev).toHaveLength(2);
    expect(ev[1]).toMatchObject({ id: "roadmap-r1-w2", type: "study", startsAt: d("2026-12-08T00:00:00Z"), endsAt: d("2026-12-15T00:00:00Z"), readOnly: true });
    expect(roadmapEvents(null)).toEqual([]);
  });

  it("merges, filters by overlap with the range and sorts by start", () => {
    const own = ownEvent({ _id: "e1", title: "Hackathon", type: "hackathon", startsAt: d("2026-12-30T10:00:00Z"), endsAt: d("2027-01-01T10:00:00Z") });
    const early = ownEvent({ _id: "e2", title: "Webinar", type: "webinar", startsAt: d("2026-12-05T10:00:00Z") });
    const outside = ownEvent({ _id: "e3", title: "Way later", type: "other", startsAt: d("2027-03-01T10:00:00Z") });
    const merged = mergeEvents([[own, outside], [early], [early]], d("2026-12-01T00:00:00Z"), d("2026-12-31T23:59:59Z"));
    expect(merged.map((e) => e.id)).toEqual(["e2", "e1"]);
    expect(inRange(own, d("2027-01-01T00:00:00Z"), d("2027-01-31T00:00:00Z"))).toBe(true); // spans into January
  });
});

describe("iCalendar export", () => {
  it("escapes text per RFC 5545", () => {
    expect(escapeIcsText("a,b;c\\d\nnew")).toBe("a\\,b\\;c\\\\d\\nnew");
    expect(icsDate(d("2026-12-17T09:30:05.123Z"))).toBe("20261217T093005Z");
  });

  it("folds long lines at 75 octets without breaking multi-byte characters", () => {
    const line = `SUMMARY:${"é".repeat(60)}`;
    const folded = foldLine(line);
    const enc = new TextEncoder();
    for (const part of folded.split("\r\n")) expect(enc.encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.split("\r\n").map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(line);
  });

  it("builds a calendar with CRLF endings, a UID per event, alarms and https links only", () => {
    const events = [
      { ...ownEvent({ _id: "e1", title: "Interview, round 2; final", type: "interview", startsAt: d("2026-12-20T09:00:00Z"), remindAt: d("2026-12-20T08:00:00Z"), url: "https://meet.example.com/x", notes: "Bring:\nresume" }) },
      { ...ownEvent({ _id: "e2", title: "No end", type: "deadline", startsAt: d("2026-12-21T09:00:00Z"), url: "javascript:alert(1)" }) },
    ];
    const ics = toIcs(events, d("2026-12-17T00:00:00Z"));
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/); // no bare LF anywhere
    const lines = ics.split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
    expect(lines.filter((l) => l.startsWith("UID:"))).toEqual(["UID:e1@resumematch.dev", "UID:e2@resumematch.dev"]);
    expect(lines).toContain("SUMMARY:Interview\\, round 2\\; final");
    expect(lines).toContain("DESCRIPTION:Bring:\\nresume");
    expect(lines).toContain("DTSTART:20261220T090000Z");
    expect(lines).toContain("DTEND:20261221T100000Z"); // no end → one hour
    expect(lines).toContain("TRIGGER;VALUE=DATE-TIME:20261220T080000Z");
    expect(lines).toContain("URL:https://meet.example.com/x");
    expect(ics).not.toContain("javascript:");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
  });
});
