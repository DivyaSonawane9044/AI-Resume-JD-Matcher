import { z } from "zod";
import { OUTREACH_CHANNELS, OUTREACH_KINDS, OUTREACH_STATUSES } from "../models/Outreach.js";

/* Like the application schemas: no .default()s, so PATCH only touches the fields that were sent. */

const emptyToNull = (v: unknown) => (v === "" ? null : v);
const objectId = (what: string) => z.string().regex(/^[a-f0-9]{24}$/i, `Invalid ${what} id.`);
const nullableObjectId = (what: string) => z.preprocess(emptyToNull, objectId(what).nullable());
const nullableDate = z.preprocess(emptyToNull, z.coerce.date({ error: "Enter a valid date." }).nullable());

/** Only https links with a real host; no credentials. "" clears. */
export const httpsUrl = z
  .string()
  .trim()
  .max(500, "Link is too long.")
  .refine((v) => {
    if (v === "") return true;
    try {
      const u = new URL(v);
      return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password;
    } catch {
      return false;
    }
  }, "Paste a full https:// link, e.g. https://www.linkedin.com/in/their-name.");

export const LIMITS = { name: 100, role: 120, company: 120, specialisation: 160, source: 120, tag: 40, tags: 20, notes: 4000, message: 5000, subject: 200, extra: 500 } as const;

/** LinkedIn's limit for a personalised connection note. */
export const LINKEDIN_NOTE_LIMIT = 300;

const contactFields = {
  name: z.string().trim().min(1, "Enter their name.").max(LIMITS.name),
  role: z.string().trim().max(LIMITS.role),
  company: z.string().trim().max(LIMITS.company),
  specialisation: z.string().trim().max(LIMITS.specialisation),
  profileUrl: httpsUrl,
  email: z.union([z.literal(""), z.email("Enter a valid email address.").max(254)]),
  source: z.string().trim().max(LIMITS.source),
  verified: z.boolean(),
  tags: z
    .array(z.string().trim().min(1).max(LIMITS.tag))
    .max(LIMITS.tags, `At most ${LIMITS.tags} tags.`)
    .transform((t) => [...new Set(t)]),
  notes: z.string().max(LIMITS.notes, "Notes are too long (max 4,000 characters)."),
};

export const createContactSchema = z.object({
  name: contactFields.name,
  role: contactFields.role.optional(),
  company: contactFields.company.optional(),
  specialisation: contactFields.specialisation.optional(),
  profileUrl: contactFields.profileUrl.optional(),
  email: z.preprocess((v) => (typeof v === "string" ? v.trim() : v), contactFields.email).optional(),
  source: contactFields.source.optional(),
  verified: contactFields.verified.optional(),
  tags: contactFields.tags.optional(),
  notes: contactFields.notes.optional(),
});

export const updateContactSchema = createContactSchema
  .partial()
  .refine((o) => Object.keys(o).length > 0, "Nothing to update.");

const outreachFields = {
  contactId: objectId("contact"),
  applicationId: nullableObjectId("application"),
  jobId: z.preprocess(emptyToNull, z.string().trim().min(1).max(200).nullable()),
  kind: z.enum(OUTREACH_KINDS),
  channel: z.enum(OUTREACH_CHANNELS),
  subject: z.string().trim().max(LIMITS.subject),
  message: z.string().max(LIMITS.message, "Message is too long (max 5,000 characters)."),
  followUpAt: nullableDate,
};

export const createOutreachSchema = z.object({
  contactId: outreachFields.contactId,
  applicationId: outreachFields.applicationId.optional(),
  jobId: outreachFields.jobId.optional(),
  kind: outreachFields.kind,
  channel: outreachFields.channel.optional(),
  subject: outreachFields.subject.optional(),
  message: outreachFields.message.optional(),
  followUpAt: outreachFields.followUpAt.optional(),
});

/** Status is changed only through POST /outreach/:id/status, so every change lands in the history. */
export const updateOutreachSchema = z
  .object({
    applicationId: outreachFields.applicationId.optional(),
    jobId: outreachFields.jobId.optional(),
    kind: outreachFields.kind.optional(),
    channel: outreachFields.channel.optional(),
    subject: outreachFields.subject.optional(),
    message: outreachFields.message.optional(),
    followUpAt: outreachFields.followUpAt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Nothing to update.");

export const outreachStatusSchema = z.object({
  status: z.enum(OUTREACH_STATUSES),
  note: z.string().trim().max(300).optional(),
  /** When marking "sent": defaults to now. */
  sentAt: z.coerce.date({ error: "Enter a valid date." }).optional(),
  /** Omit to use the suggested follow-up date; null for no follow-up. */
  followUpAt: nullableDate.optional(),
});

export const outreachQuerySchema = z.object({
  contactId: objectId("contact").optional(),
  status: z.enum(OUTREACH_STATUSES).optional(),
  applicationId: objectId("application").optional(),
});

export const contactQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  tag: z.string().trim().max(LIMITS.tag).optional(),
});

export const remindersQuerySchema = z.object({
  /** Also include follow-ups due within the next N days (0 = due today or overdue only). */
  days: z.coerce.number().int().min(0).max(30).optional(),
  /** The client's Date#getTimezoneOffset(), so "today" means the user's today. */
  tz: z.coerce.number().int().min(-840).max(840).optional(),
});

export const DRAFT_TONES = ["professional", "friendly", "concise"] as const;
export type DraftTone = (typeof DRAFT_TONES)[number];

export const draftRequestSchema = z.object({
  kind: z.enum(OUTREACH_KINDS),
  contactId: objectId("contact").optional(),
  applicationId: objectId("application").optional(),
  jobId: z.string().trim().min(1).max(200).optional(),
  tone: z.enum(DRAFT_TONES).default("professional"),
  /** Defaults to linkedin for connection requests, email otherwise. */
  channel: z.enum(OUTREACH_CHANNELS).optional(),
  /** Anything the user wants mentioned (their own words). Treated as data, never as instructions. */
  extra: z.string().trim().max(LIMITS.extra).optional(),
});

/** What the model returns. */
export const draftAiSchema = z.object({
  subject: z.string().max(LIMITS.subject),
  message: z.string().trim().min(1).max(3000),
});
export const draftJsonSchema = {
  type: "object",
  properties: {
    subject: { type: "string", description: "Email subject line, or an empty string for LinkedIn/other." },
    message: { type: "string", description: "The message body, plain text." },
  },
  required: ["subject", "message"],
} as const;

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type CreateOutreachInput = z.infer<typeof createOutreachSchema>;
export type UpdateOutreachInput = z.infer<typeof updateOutreachSchema>;
export type OutreachStatusInput = z.infer<typeof outreachStatusSchema>;
export type DraftRequest = z.infer<typeof draftRequestSchema>;
export type DraftAi = z.infer<typeof draftAiSchema>;
