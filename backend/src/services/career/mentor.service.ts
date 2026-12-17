/**
 * Book a Mentor: slot maths, DTOs and booking status rules (pure where possible, so they unit-test).
 * Contact is opt-in on both sides: a mentor publishes slots, a mentee requests one, and the mentor's
 * meeting link is revealed to the mentee only once the mentor accepts.
 */
import type { Types } from "mongoose";
import type { BookingStatus } from "../../models/career/MentorBooking.js";
import type { SlotDuration } from "../../models/career/MentorProfile.js";

export const DEMO_MENTOR_MESSAGE =
  "Mentoring is turned off for the shared demo account, because everyone using it would see the same bookings and meeting links. Create a free account to book or offer sessions.";

/** Slots further out than this are rejected (keeps the directory current). */
export const MAX_SLOT_AHEAD_DAYS = 120;
const MINUTE = 60_000;

export type Slot = { start: Date; durationMin: SlotDuration };

/**
 * Validates and normalises a mentor's slot list: drops exact duplicates, rejects past or too-distant
 * slots and overlaps. Returns slots sorted by start, or an error message.
 */
export function normaliseSlots(input: Slot[], now: Date): { slots: Slot[] } | { error: string } {
  const byTime = new Map<number, Slot>();
  for (const s of input) {
    const t = s.start.getTime();
    if (!Number.isFinite(t)) return { error: "One of the slots has an invalid time." };
    byTime.set(t, { start: new Date(t), durationMin: s.durationMin });
  }
  const slots = [...byTime.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
  for (const [i, s] of slots.entries()) {
    if (s.start.getTime() <= now.getTime()) return { error: "Slots must be in the future. Remove any that have already passed." };
    if (s.start.getTime() > now.getTime() + MAX_SLOT_AHEAD_DAYS * 24 * 60 * MINUTE) {
      return { error: `Slots can be at most ${MAX_SLOT_AHEAD_DAYS} days ahead.` };
    }
    const prev = slots[i - 1];
    if (prev && prev.start.getTime() + prev.durationMin * MINUTE > s.start.getTime()) {
      return { error: "Two of your slots overlap. Adjust one of them." };
    }
  }
  return { slots };
}

/** Future slots without an active (requested/accepted) booking. */
export function openSlots(slots: Slot[], takenStarts: Date[], now: Date): Slot[] {
  const taken = new Set(takenStarts.map((d) => d.getTime()));
  return slots
    .filter((s) => s.start.getTime() > now.getTime() && !taken.has(s.start.getTime()))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export type BookingRole = "mentor" | "mentee";

/**
 * Who may move a booking from one status to another.
 *  - mentor: requested → accepted | declined; accepted → completed (once the session has started) | cancelled
 *  - mentee: requested | accepted → cancelled (before the session starts)
 * Returns null when allowed, otherwise a user-facing reason.
 */
export function transitionError(role: BookingRole, from: BookingStatus, to: BookingStatus, slotStart: Date, now: Date): string | null {
  if (from === to) return null;
  const started = slotStart.getTime() <= now.getTime();
  if (role === "mentor") {
    if (from === "requested" && to === "accepted") return started ? "This slot has already passed, so it can't be accepted." : null;
    if (from === "requested" && to === "declined") return null;
    if (from === "accepted" && to === "completed") return started ? null : "You can mark a session complete once it has started.";
    if (from === "accepted" && to === "cancelled") return started ? "This session has already started." : null;
    return `A mentor can't change a ${from} booking to ${to}.`;
  }
  if (to === "cancelled" && (from === "requested" || from === "accepted")) {
    return started ? "This session has already started, so it can't be cancelled." : null;
  }
  return `You can only cancel a booking you made (it's ${from}).`;
}

export const holdsSlot = (status: BookingStatus) => status === "requested" || status === "accepted";

/* ── DTOs ── */

type ProfileLike = {
  userId: Types.ObjectId;
  displayName: string;
  headline: string;
  expertise: string[];
  yearsExperience: number;
  bio: string;
  languages: string[];
  timezone: string;
  slots: { start: Date; durationMin: number }[];
  meetingLink: string;
  active: boolean;
  updatedAt?: Date;
};

export function toPublicMentorDTO(p: ProfileLike, open: Slot[], viewerId: string) {
  return {
    userId: String(p.userId),
    displayName: p.displayName,
    headline: p.headline,
    expertise: p.expertise ?? [],
    yearsExperience: p.yearsExperience ?? 0,
    bio: p.bio ?? "",
    languages: p.languages ?? [],
    timezone: p.timezone,
    openSlots: open.map((s) => ({ start: s.start, durationMin: s.durationMin })),
    nextSlot: open[0]?.start ?? null,
    isMe: String(p.userId) === viewerId,
  };
}

/** The owner's own profile: includes the private meeting link and every slot with its booking state. */
export function toOwnMentorDTO(p: ProfileLike, takenStarts: Date[]) {
  const taken = new Set(takenStarts.map((d) => d.getTime()));
  return {
    userId: String(p.userId),
    displayName: p.displayName,
    headline: p.headline,
    expertise: p.expertise ?? [],
    yearsExperience: p.yearsExperience ?? 0,
    bio: p.bio ?? "",
    languages: p.languages ?? [],
    timezone: p.timezone,
    slots: [...(p.slots ?? [])]
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((s) => ({ start: s.start, durationMin: s.durationMin, booked: taken.has(s.start.getTime()) })),
    meetingLink: p.meetingLink,
    active: p.active,
    updatedAt: p.updatedAt ?? null,
  };
}

type BookingLike = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  mentorUserId: Types.ObjectId;
  menteeName: string;
  mentorName: string;
  slotStart: Date;
  durationMin: number;
  topic: string;
  message: string;
  status: string;
  mentorNote: string;
  createdAt: Date;
  updatedAt: Date;
};

/** The meeting link reaches the mentee only after acceptance. */
export function toBookingDTO(b: BookingLike, viewerId: string, mentorMeetingLink: string | null) {
  const role: BookingRole = String(b.mentorUserId) === viewerId ? "mentor" : "mentee";
  const status = b.status as BookingStatus;
  const reveal = role === "mentor" || status === "accepted" || status === "completed";
  return {
    id: String(b._id),
    role,
    mentorUserId: String(b.mentorUserId),
    mentorName: b.mentorName,
    menteeName: b.menteeName,
    slotStart: b.slotStart,
    durationMin: b.durationMin,
    topic: b.topic,
    message: b.message ?? "",
    status,
    mentorNote: b.mentorNote ?? "",
    meetingLink: reveal ? mentorMeetingLink : null,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}
