import type { Request, Response } from "express";
import { toDocumentDTO } from "../../models/career/Document.js";
import { documentUploadFieldsSchema, listDocumentsQuerySchema, updateDocumentSchema } from "../../schemas/career/document.schema.js";
import { contentDisposition, isInlineSafe, setSafeFileHeaders, streamFile } from "../../services/career/fileStore.service.js";
import {
  createDocument,
  deleteDocument,
  getOwnedDocument,
  listDocuments,
  storageUsage,
  updateDocument,
} from "../../services/career/document.service.js";
import { AppError } from "../../utils/AppError.js";

const idParam = (req: Request) => String(req.params.id ?? "");

/** GET /api/documents?category=&q= */
export async function list(req: Request, res: Response) {
  const filter = listDocumentsQuerySchema.parse(req.query ?? {});
  const docs = await listDocuments(req.userId!, filter);
  res.json({ documents: docs.map(toDocumentDTO) });
}

/** GET /api/documents/usage */
export async function usage(req: Request, res: Response) {
  res.json(await storageUsage(req.userId!));
}

/** POST /api/documents (multipart: file, name?, category?, notes?, expiresAt?) */
export async function create(req: Request, res: Response) {
  const fields = documentUploadFieldsSchema.parse(req.body ?? {});
  const doc = await createDocument(req.userId!, req.file!, fields);
  res.status(201).json({ document: toDocumentDTO(doc), usage: await storageUsage(req.userId!) });
}

/** PATCH /api/documents/:id */
export async function update(req: Request, res: Response) {
  const input = updateDocumentSchema.parse(req.body ?? {});
  res.json({ document: toDocumentDTO(await updateDocument(req.userId!, idParam(req), input)) });
}

/** DELETE /api/documents/:id (also deletes the stored file) */
export async function remove(req: Request, res: Response) {
  await deleteDocument(req.userId!, idParam(req));
  res.status(204).end();
}

/** GET /api/documents/:id/download: always an attachment. */
export async function download(req: Request, res: Response) {
  const doc = await getOwnedDocument(req.userId!, idParam(req));
  setSafeFileHeaders(res, doc.mimeType);
  res.setHeader("Content-Disposition", contentDisposition("attachment", doc.name));
  await streamFile(res, doc, undefined);
}

/** GET /api/documents/:id/preview: inline only for PDF and raster images, sandboxed. */
export async function preview(req: Request, res: Response) {
  const doc = await getOwnedDocument(req.userId!, idParam(req));
  if (!isInlineSafe(doc.mimeType)) throw new AppError(415, "This file type can't be previewed. Download it instead.", "PREVIEW_UNSUPPORTED");
  setSafeFileHeaders(res, doc.mimeType);
  res.setHeader("Content-Disposition", contentDisposition("inline", doc.name));
  // Allow our own page to frame the preview (helmet's default is SAMEORIGIN already).
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  await streamFile(res, doc, undefined);
}
