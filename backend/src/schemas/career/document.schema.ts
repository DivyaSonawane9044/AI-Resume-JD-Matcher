import { z } from "zod";
import { DOCUMENT_CATEGORIES, DOCUMENT_LIMITS } from "../../models/career/Document.js";

/** "" or a missing value → null; otherwise a YYYY-MM-DD or ISO date. */
const optionalDate = z
  .union([z.literal(""), z.null(), z.iso.date(), z.iso.datetime({ offset: true })])
  .optional()
  .transform((v) => (v ? new Date(v) : v === undefined ? undefined : null));

const name = z.string().trim().min(1, "Give the document a name.").max(DOCUMENT_LIMITS.name, `Keep the name under ${DOCUMENT_LIMITS.name} characters.`);
const notes = z.string().trim().max(DOCUMENT_LIMITS.notes, `Keep notes under ${DOCUMENT_LIMITS.notes} characters.`);

/** Text fields sent with the multipart upload. */
export const documentUploadFieldsSchema = z.object({
  name: z.union([z.literal(""), name]).optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional().default("other"),
  notes: notes.optional().default(""),
  expiresAt: optionalDate,
});
export type DocumentUploadFields = z.infer<typeof documentUploadFieldsSchema>;

export const updateDocumentSchema = z
  .object({
    name: name.optional(),
    category: z.enum(DOCUMENT_CATEGORIES).optional(),
    notes: notes.optional(),
    expiresAt: optionalDate,
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Nothing to update." });
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;

export const listDocumentsQuerySchema = z.object({
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  q: z.string().trim().max(100).optional(),
});
