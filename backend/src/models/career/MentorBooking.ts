import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { MENTOR_LIMITS, SLOT_DURATIONS } from "./MentorProfile.js";

export const BOOKING_STATUSES = ["requested", "accepted", "declined", "cancelled", "completed"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
/** Statuses that keep a mentor's slot taken. */
export const SLOT_HOLDING: readonly BookingStatus[] = ["requested", "accepted"];

/**
 * A mentee's request for one of a mentor's slots. `userId` is the mentee (covered by privacy
 * export/delete); `mentorUserId` is the mentor.
 */
const mentorBookingSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    mentorUserId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    /** Snapshots so either side can see who they're meeting even if a profile changes. */
    menteeName: { type: String, required: true, trim: true, maxlength: 80 },
    mentorName: { type: String, required: true, trim: true, maxlength: MENTOR_LIMITS.displayName },
    slotStart: { type: Date, required: true },
    durationMin: { type: Number, enum: SLOT_DURATIONS, required: true },
    topic: { type: String, required: true, trim: true, maxlength: MENTOR_LIMITS.topic },
    message: { type: String, default: "", trim: true, maxlength: MENTOR_LIMITS.message },
    status: { type: String, enum: BOOKING_STATUSES, default: "requested" },
    /**
     * true while status is requested/accepted. A unique partial index on (mentorUserId, slotStart)
     * over holdsSlot=true makes double-booking impossible, even for requests that arrive together.
     */
    holdsSlot: { type: Boolean, default: true },
    mentorNote: { type: String, default: "", trim: true, maxlength: MENTOR_LIMITS.mentorNote },
  },
  { timestamps: true },
);

mentorBookingSchema.index({ mentorUserId: 1, slotStart: 1 }, { unique: true, partialFilterExpression: { holdsSlot: true } });

export type MentorBooking = InferSchemaType<typeof mentorBookingSchema>;
export type MentorBookingDoc = HydratedDocument<MentorBooking>;
export const MentorBookingModel = model("MentorBooking", mentorBookingSchema);
