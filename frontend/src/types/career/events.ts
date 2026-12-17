export const EVENT_TYPES = ["interview", "deadline", "networking", "hackathon", "webinar", "study", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  interview: "Interview",
  deadline: "Deadline",
  networking: "Networking",
  hackathon: "Hackathon",
  webinar: "Webinar",
  study: "Study",
  other: "Other",
};

export type EventSource = "own" | "tracker" | "roadmap";

export type CalendarEvent = {
  id: string;
  title: string;
  type: EventType;
  startsAt: string;
  endsAt: string | null;
  location: string;
  url: string;
  notes: string;
  remindAt: string | null;
  source: EventSource;
  readOnly: boolean;
  link: string | null;
};

export type EventInput = {
  title: string;
  type: EventType;
  startsAt: string;
  endsAt: string | null;
  location: string;
  url: string;
  notes: string;
  remindAt: string | null;
};

export type EventPlatform = {
  id: string;
  name: string;
  url: string;
  description: string;
  kinds: ("hackathon" | "webinar" | "networking" | "competition")[];
  region: "India" | "Global";
};
