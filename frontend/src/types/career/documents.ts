/** Mirrors backend models/career/Document.ts (toDocumentDTO) and document.service.ts. */
export const DOCUMENT_CATEGORIES = ["resume", "certificate", "marksheet", "id-proof", "offer-letter", "experience-letter", "other"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_LIMITS = { maxBytes: 10 * 1024 * 1024, maxTotalBytes: 100 * 1024 * 1024, name: 120, notes: 1000 } as const;

export type VaultDocument = {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  size: number;
  notes: string;
  expiresAt: string | null;
  downloadPath: string;
  previewPath: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StorageUsage = { usedBytes: number; limitBytes: number; maxFileBytes: number; count: number };

export type DocumentPatch = Partial<Pick<VaultDocument, "name" | "category" | "notes">> & { expiresAt?: string | null };

export type DocumentUpload = { file: File; name?: string; category: DocumentCategory; notes?: string; expiresAt?: string };
