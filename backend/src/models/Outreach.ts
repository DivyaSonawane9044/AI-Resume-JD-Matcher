import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * One message to one of the user's contacts. Nothing is ever sent by the app: "sent" means the
 * user copied the message or opened mailto:/the profile and then marked it as sent themselves.
 */
export const OUTREACH_KINDS = [
  "connection_request",
  "application_follow_up",
  "referral_request",
  "hiring_manager_intro",
  "thank_you",
  "interview_follow_up",
] as const;
export type OutreachKind = (typeof OUTREACH_KINDS)[number];

export const OUTREACH_CHANNELS = ["email", "linkedin", "other"] as const;
export type OutreachChannel = (typeof OUTREACH_CHANNELS)[number];

export const OUTREACH_STATUSES = ["draft", "sent", "replied", "no_response", "closed"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

const historySchema = new Schema(
  {
    status: { type: String, enum: OUTREACH_STATUSES, required: true },
    at: { type: Date, required: true },
    note: { type: String, default: "", maxlength: 300 },
  },
  { _id: false },
);

const outreachSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    contactId: { type: Types.ObjectId, ref: "Contact", required: true, index: true },
    /** The user's own tracked application (models/career/Application.ts), ownership-checked. */
    applicationId: { type: Types.ObjectId, ref: "Application", default: null },
    /** A JobListing id from Explore Jobs. */
    jobId: { type: String, default: null },
    kind: { type: String, enum: OUTREACH_KINDS, required: true },
    channel: { type: String, enum: OUTREACH_CHANNELS, default: "linkedin" },
    subject: { type: String, default: "", trim: true, maxlength: 200 },
    message: { type: String, default: "", maxlength: 5000 },
    status: { type: String, enum: OUTREACH_STATUSES, default: "draft", index: true },
    sentAt: { type: Date, default: null },
    followUpAt: { type: Date, default: null },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true },
);

outreachSchema.index({ userId: 1, updatedAt: -1 });
outreachSchema.index({ userId: 1, followUpAt: 1 });

export type Outreach = InferSchemaType<typeof outreachSchema>;
export type OutreachDoc = HydratedDocument<Outreach>;
export const OutreachModel = model("Outreach", outreachSchema);

export function toOutreachDTO(o: OutreachDoc) {
  return {
    id: o.id as string,
    contactId: String(o.contactId),
    applicationId: o.applicationId ? String(o.applicationId) : null,
    jobId: o.jobId ?? null,
    kind: o.kind as OutreachKind,
    channel: o.channel as OutreachChannel,
    subject: o.subject,
    message: o.message,
    status: o.status as OutreachStatus,
    sentAt: o.sentAt ?? null,
    followUpAt: o.followUpAt ?? null,
    history: o.history.map((h) => ({ status: h.status as OutreachStatus, at: h.at, note: h.note })),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}
export type OutreachDTO = ReturnType<typeof toOutreachDTO>;
