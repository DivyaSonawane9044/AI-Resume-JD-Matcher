import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from "mongoose";

/**
 * A person the USER added to their own network (Recruiter Connect). We never scrape or suggest
 * people: every field here was typed or pasted by the user. `verified` is the user's own
 * confirmation ("Confirmed by you"), not a claim made by the app.
 */
const contactSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    /** Role / designation, e.g. "Technical Recruiter". */
    role: { type: String, default: "", trim: true, maxlength: 120 },
    company: { type: String, default: "", trim: true, maxlength: 120 },
    /** What they hire for, e.g. "Frontend and mobile engineers". */
    specialisation: { type: String, default: "", trim: true, maxlength: 160 },
    /** Public profile URL the user pasted (https only), e.g. https://www.linkedin.com/in/… */
    profileUrl: { type: String, default: "", trim: true, maxlength: 500 },
    email: { type: String, default: "", trim: true, lowercase: true, maxlength: 254 },
    /** How the user knows them: "met at event", "LinkedIn", "referral", … */
    source: { type: String, default: "", trim: true, maxlength: 120 },
    verified: { type: Boolean, default: false },
    verifiedAt: { type: Date, default: null },
    tags: { type: [String], default: [] },
    notes: { type: String, default: "", maxlength: 4000 },
  },
  { timestamps: true },
);

contactSchema.index({ userId: 1, updatedAt: -1 });

export type Contact = InferSchemaType<typeof contactSchema>;
export type ContactDoc = HydratedDocument<Contact>;
export const ContactModel = model("Contact", contactSchema);

export function toContactDTO(c: ContactDoc) {
  return {
    id: c.id as string,
    name: c.name,
    role: c.role,
    company: c.company,
    specialisation: c.specialisation,
    profileUrl: c.profileUrl,
    email: c.email,
    source: c.source,
    verified: c.verified,
    verifiedAt: c.verifiedAt ?? null,
    tags: c.tags,
    notes: c.notes,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}
export type ContactDTO = ReturnType<typeof toContactDTO>;
