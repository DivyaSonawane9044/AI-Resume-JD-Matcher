import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * An opt-in peer mentor: a user of this app who chose to offer time slots. Never seeded.
 * `meetingLink` is private: it is only shown to a mentee after the mentor accepts their booking.
 */
export const SLOT_DURATIONS = [15, 30, 45, 60] as const;
export type SlotDuration = (typeof SLOT_DURATIONS)[number];

export const MENTOR_LIMITS = {
  displayName: 80,
  headline: 140,
  expertise: 8,
  expertiseTag: 40,
  bio: 1500,
  languages: 6,
  language: 40,
  slots: 40,
  meetingLink: 500,
  topic: 140,
  message: 1000,
  mentorNote: 1000,
} as const;

const slotSchema = new Schema(
  {
    start: { type: Date, required: true },
    durationMin: { type: Number, enum: SLOT_DURATIONS, required: true },
  },
  { _id: false },
);

const mentorProfileSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    displayName: { type: String, required: true, trim: true, maxlength: MENTOR_LIMITS.displayName },
    headline: { type: String, required: true, trim: true, maxlength: MENTOR_LIMITS.headline },
    expertise: { type: [String], default: [] },
    yearsExperience: { type: Number, min: 0, max: 60, default: 0 },
    bio: { type: String, default: "", trim: true, maxlength: MENTOR_LIMITS.bio },
    languages: { type: [String], default: [] },
    /** IANA zone the mentor works in (informational; slots are stored in UTC). */
    timezone: { type: String, default: "UTC", maxlength: 64 },
    slots: { type: [slotSchema], default: [] },
    meetingLink: { type: String, required: true, trim: true, maxlength: MENTOR_LIMITS.meetingLink },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

mentorProfileSchema.index({ active: 1, "slots.start": 1 });

export type MentorProfile = InferSchemaType<typeof mentorProfileSchema>;
export type MentorProfileDoc = HydratedDocument<MentorProfile>;
export const MentorProfileModel = model("MentorProfile", mentorProfileSchema);
