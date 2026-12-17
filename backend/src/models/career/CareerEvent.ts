import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/** A date on the user's career calendar: an interview, a deadline, a hackathon, a study block, … */
export const EVENT_TYPES = ["interview", "deadline", "networking", "hackathon", "webinar", "study", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const careerEventSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, enum: EVENT_TYPES, default: "other" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    location: { type: String, default: "", trim: true, maxlength: 200 },
    /** https only (checked by the Zod schema). */
    url: { type: String, default: "", trim: true, maxlength: 2000 },
    notes: { type: String, default: "", maxlength: 4000 },
    remindAt: { type: Date, default: null },
  },
  { timestamps: true },
);

careerEventSchema.index({ userId: 1, startsAt: 1 });

export type CareerEvent = InferSchemaType<typeof careerEventSchema>;
export type CareerEventDoc = HydratedDocument<CareerEvent>;
export const CareerEventModel = model("CareerEvent", careerEventSchema);
