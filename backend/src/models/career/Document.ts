import { Schema, Types, model, type HydratedDocument } from "mongoose";

/**
 * One file in the user's documents vault (resume, certificates, ID proof, …). The bytes live in
 * GridFS (services/career/fileStore.service.ts); this document holds the metadata.
 * `expiresAt` is informational (e.g. an ID proof's expiry date); nothing is deleted automatically.
 */
export const DOCUMENT_CATEGORIES = ["resume", "certificate", "marksheet", "id-proof", "offer-letter", "experience-letter", "other"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_MIMES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const DOCUMENT_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
  maxCount: 200,
  name: 120,
  notes: 1000,
} as const;

const documentSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    fileId: { type: Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true, maxlength: DOCUMENT_LIMITS.name },
    category: { type: String, enum: DOCUMENT_CATEGORIES, default: "other" },
    mimeType: { type: String, enum: DOCUMENT_MIMES, required: true },
    size: { type: Number, required: true, min: 1, max: DOCUMENT_LIMITS.maxBytes },
    notes: { type: String, default: "", trim: true, maxlength: DOCUMENT_LIMITS.notes },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type VaultDocument = {
  userId: Types.ObjectId;
  fileId: Types.ObjectId;
  name: string;
  category: DocumentCategory;
  mimeType: (typeof DOCUMENT_MIMES)[number];
  size: number;
  notes: string;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type VaultDocumentDoc = HydratedDocument<VaultDocument>;
export const DocumentModel = model<VaultDocument>("Document", documentSchema);

export function toDocumentDTO(d: VaultDocumentDoc) {
  const id = d.id as string;
  return {
    id,
    name: d.name,
    category: d.category,
    mimeType: d.mimeType,
    size: d.size,
    notes: d.notes ?? "",
    expiresAt: d.expiresAt ?? null,
    downloadPath: `/api/documents/${id}/download`,
    previewPath:
      d.mimeType === "application/pdf" || d.mimeType.startsWith("image/") ? `/api/documents/${id}/preview` : null,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}
export type DocumentDTO = ReturnType<typeof toDocumentDTO>;
