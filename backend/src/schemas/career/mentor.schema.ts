import { z } from "zod";
import { BOOKING_STATUSES } from "../../models/career/MentorBooking.js";
import { MENTOR_LIMITS as L, SLOT_DURATIONS } from "../../models/career/MentorProfile.js";

export const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const shortList = (max: number, itemMax: number, label: string) =>
  z
    .array(z.string().trim().min(1).max(itemMax))
    .max(max, `Add up to ${max} ${label}.`)
    .transform((list) => {
      const seen = new Set<string>();
      return list.filter((s) => (seen.has(s.toLowerCase()) ? false : (seen.add(s.toLowerCase()), true)));
    });

export const slotInputSchema = z.object({
  start: z.coerce.date({ error: "Enter a valid date and time." }),
  durationMin: z.union(SLOT_DURATIONS.map((d) => z.literal(d)) as [z.ZodLiteral<15>, z.ZodLiteral<30>, z.ZodLiteral<45>, z.ZodLiteral<60>], {
    error: "Slots are 15, 30, 45 or 60 minutes.",
  }),
});

/** PUT /api/mentors/me/profile. Past-slot checks need "now", so they live in the controller. */
export const upsertMentorProfileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter the name mentees will see.").max(L.displayName),
  headline: z.string().trim().min(5, "Add a short headline, e.g. \"Backend engineer, 4 yrs at a fintech\".").max(L.headline),
  expertise: shortList(L.expertise, L.expertiseTag, "expertise tags").refine((l) => l.length > 0, "Add at least one area you can help with."),
  yearsExperience: z.coerce.number().int().min(0).max(60),
  bio: z.string().trim().max(L.bio).default(""),
  languages: shortList(L.languages, L.language, "languages").refine((l) => l.length > 0, "Add at least one language."),
  timezone: z.string().trim().max(64).refine(isValidTimeZone, "Pick a valid time zone."),
  slots: z.array(slotInputSchema).max(L.slots, `You can offer up to ${L.slots} upcoming slots.`),
  meetingLink: z
    .string()
    .trim()
    .max(L.meetingLink)
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && !!u.hostname && !/\s/.test(v);
      } catch {
        return false;
      }
    }, "Use a full https:// meeting link (Google Meet, Zoom, Jitsi, …)."),
  active: z.boolean().default(true),
});

export const bookSlotSchema = z.object({
  slotStart: z.coerce.date({ error: "Pick a slot." }),
  topic: z.string().trim().min(3, "Say briefly what you'd like to talk about.").max(L.topic),
  message: z.string().trim().max(L.message).default(""),
});

export const updateBookingSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  mentorNote: z.string().trim().max(L.mentorNote).optional(),
}).refine((o) => o.status !== undefined || o.mentorNote !== undefined, "Nothing to update.");

export const listMentorsQuerySchema = z.object({
  expertise: z.string().trim().max(L.expertiseTag).optional(),
  language: z.string().trim().max(L.language).optional(),
  q: z.string().trim().max(100).optional(),
});

export type UpsertMentorProfileInput = z.infer<typeof upsertMentorProfileSchema>;
export type BookSlotInput = z.infer<typeof bookSlotSchema>;
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>;
