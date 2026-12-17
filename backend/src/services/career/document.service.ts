/**
 * Documents vault: PDFs, images and DOCX files stored in GridFS. 10 MB per file, 100 MB per user.
 * Every lookup is scoped by userId, so another user's id answers 404.
 */
import { Types } from "mongoose";
import { DOCUMENT_LIMITS, DocumentModel, type DocumentCategory, type VaultDocumentDoc } from "../../models/career/Document.js";
import type { DocumentUploadFields, UpdateDocumentInput } from "../../schemas/career/document.schema.js";
import { AppError } from "../../utils/AppError.js";
import { DOC_EXT, DOC_MIME, deleteFile, deleteUserFiles, putFile, sanitiseFilename, sniffDocumentKind, withExtension } from "./fileStore.service.js";

export { deleteUserFiles };

const notFound = () => AppError.notFound("Document not found.");
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(b >= 10 * 1024 * 1024 ? 0 : 1)} MB`;

export async function storageUsage(userId: string) {
  const [row] = await DocumentModel.aggregate<{ used: number; count: number }>([
    { $match: { userId: new Types.ObjectId(userId) } },
    { $group: { _id: null, used: { $sum: "$size" }, count: { $sum: 1 } } },
  ]);
  return {
    usedBytes: row?.used ?? 0,
    limitBytes: DOCUMENT_LIMITS.maxTotalBytes,
    maxFileBytes: DOCUMENT_LIMITS.maxBytes,
    count: row?.count ?? 0,
  };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listDocuments(userId: string, filter: { category?: DocumentCategory; q?: string } = {}) {
  const query: Record<string, unknown> = { userId };
  if (filter.category) query.category = filter.category;
  if (filter.q) query.name = { $regex: escapeRegex(filter.q), $options: "i" };
  return DocumentModel.find(query).sort({ createdAt: -1 }).limit(DOCUMENT_LIMITS.maxCount);
}

export async function getOwnedDocument(userId: string, id: string): Promise<VaultDocumentDoc> {
  if (!Types.ObjectId.isValid(id)) throw notFound();
  const d = await DocumentModel.findOne({ _id: id, userId });
  if (!d) throw notFound();
  return d;
}

export async function createDocument(
  userId: string,
  file: { buffer: Buffer; originalname: string },
  fields: DocumentUploadFields,
): Promise<VaultDocumentDoc> {
  const buf = file.buffer;
  if (!buf?.length) throw AppError.badRequest("That file is empty.");
  if (buf.length > DOCUMENT_LIMITS.maxBytes) throw new AppError(413, "That file is larger than 10 MB.", "LIMIT_FILE_SIZE");
  const kind = sniffDocumentKind(buf);
  if (!kind) throw AppError.badRequest("Please upload a PDF, PNG, JPEG, WebP or DOCX file.");

  const quotaError = (used: number) =>
    new AppError(413, `Your vault has ${mb(DOCUMENT_LIMITS.maxTotalBytes - used)} free; this file is ${mb(buf.length)}. Delete something to make room.`, "QUOTA_EXCEEDED");
  const before = await storageUsage(userId);
  if (before.usedBytes + buf.length > DOCUMENT_LIMITS.maxTotalBytes) throw quotaError(before.usedBytes);
  if (before.count >= DOCUMENT_LIMITS.maxCount) throw AppError.conflict(`You can keep up to ${DOCUMENT_LIMITS.maxCount} documents.`);

  const mimeType = DOC_MIME[kind];
  const name = withExtension(sanitiseFilename(fields.name || file.originalname, "document"), DOC_EXT[kind]).slice(0, DOCUMENT_LIMITS.name);
  const fileId = await putFile(buf, { userId, kind: "document", filename: name, contentType: mimeType });
  let doc: VaultDocumentDoc;
  try {
    doc = await DocumentModel.create({
      userId: new Types.ObjectId(userId),
      fileId,
      name,
      category: fields.category ?? "other",
      mimeType,
      size: buf.length,
      notes: fields.notes ?? "",
      expiresAt: fields.expiresAt ?? null,
    });
  } catch (err) {
    await deleteFile(fileId);
    throw err;
  }

  // Concurrent uploads may both pass the first check: re-check and undo this one if over.
  const after = await storageUsage(userId);
  if (after.usedBytes > DOCUMENT_LIMITS.maxTotalBytes) {
    await DocumentModel.deleteOne({ _id: doc._id });
    await deleteFile(fileId);
    throw quotaError(after.usedBytes - buf.length);
  }
  return doc;
}

export async function updateDocument(userId: string, id: string, input: UpdateDocumentInput): Promise<VaultDocumentDoc> {
  const d = await getOwnedDocument(userId, id);
  if (input.name !== undefined) {
    // Keep the real extension: renaming "cv.pdf" to "cv.html" must not change what it is.
    const ext = Object.entries(DOC_MIME).find(([, m]) => m === d.mimeType)?.[0] as keyof typeof DOC_EXT | undefined;
    const clean = sanitiseFilename(input.name, d.name);
    d.name = (ext ? withExtension(clean, DOC_EXT[ext]) : clean).slice(0, DOCUMENT_LIMITS.name);
  }
  if (input.category !== undefined) d.category = input.category;
  if (input.notes !== undefined) d.notes = input.notes;
  if (input.expiresAt !== undefined) d.expiresAt = input.expiresAt;
  await d.save();
  return d;
}

export async function deleteDocument(userId: string, id: string): Promise<void> {
  const d = await getOwnedDocument(userId, id);
  await DocumentModel.deleteOne({ _id: d._id });
  await deleteFile(d.fileId);
}
