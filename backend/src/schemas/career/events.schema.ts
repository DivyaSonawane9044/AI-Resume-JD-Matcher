import { z } from "zod";
import { EVENT_TYPES } from "../../models/career/CareerEvent.js";

const emptyToNull = (v: unknown) => (v === "" ? null : v);
const nullableDate = z.preprocess(emptyToNull, z.coerce.date({ error: "Enter a valid date." }).nullable());

const httpsUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => {
    if (v === "") return true;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Links must start with https://.");

const fields = {
  title: z.string().trim().min(1, "Give the event a title.").max(160),
  type: z.enum(EVENT_TYPES),
  startsAt: z.coerce.date({ error: "Enter a valid start date." }),
  endsAt: nullableDate,
  location: z.string().trim().max(200),
  url: httpsUrl,
  notes: z.string().max(4000, "Notes are too long (max 4,000 characters)."),
  remindAt: nullableDate,
};

const endAfterStart = (o: { startsAt?: Date; endsAt?: Date | null }) => !o.startsAt || !o.endsAt || o.endsAt.getTime() >= o.startsAt.getTime();

export const createEventSchema = z
  .object({
    title: fields.title,
    type: fields.type.default("other"),
    startsAt: fields.startsAt,
    endsAt: fields.endsAt.optional(),
    location: fields.location.optional(),
    url: fields.url.optional(),
    notes: fields.notes.optional(),
    remindAt: fields.remindAt.optional(),
  })
  .refine(endAfterStart, { message: "The end can't be before the start.", path: ["endsAt"] });

export const updateEventSchema = z
  .object({
    title: fields.title.optional(),
    type: fields.type.optional(),
    startsAt: fields.startsAt.optional(),
    endsAt: fields.endsAt.optional(),
    location: fields.location.optional(),
    url: fields.url.optional(),
    notes: fields.notes.optional(),
    remindAt: fields.remindAt.optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "Nothing to update.")
  .refine(endAfterStart, { message: "The end can't be before the start.", path: ["endsAt"] });

/** Longest window one GET may ask for. */
export const MAX_RANGE_DAYS = 400;

export const eventsQuerySchema = z
  .object({
    from: z.coerce.date({ error: "Invalid 'from' date." }).optional(),
    to: z.coerce.date({ error: "Invalid 'to' date." }).optional(),
  })
  .refine((q) => !q.from || !q.to || q.to.getTime() >= q.from.getTime(), { message: "'to' must be after 'from'.", path: ["to"] })
  .refine((q) => !q.from || !q.to || q.to.getTime() - q.from.getTime() <= MAX_RANGE_DAYS * 86_400_000, {
    message: `Ask for at most ${MAX_RANGE_DAYS} days at a time.`,
    path: ["to"],
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
