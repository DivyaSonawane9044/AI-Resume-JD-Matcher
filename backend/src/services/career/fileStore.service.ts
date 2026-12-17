/**
 * User file storage for the video resume and documents vault.
 *
 * Files live in MongoDB GridFS (bucket "userFiles"), never on local disk: Render has no
 * persistent disk, and keeping files next to their metadata means one backup covers both.
 * Every GridFS file carries `metadata.userId`, so deleteUserFiles() can erase one user's files
 * without touching anyone else's.
 *
 * Types are decided by magic bytes only. The browser's mimetype and the file name are hints
 * that are ignored: an SVG, HTML page or .exe renamed to .pdf is rejected here.
 */
import { Readable } from "node:stream";
import type { Response } from "express";
import mongoose, { mongo, Types } from "mongoose";
import { sniffFileKind } from "../extract.service.js";
import { sniffImageKind } from "../profilePhoto.service.js";
import { AppError } from "../../utils/AppError.js";
import { logger } from "../../utils/logger.js";

export const FILES_BUCKET = "userFiles";
export type FileKind = "video" | "document";

function bucket(): mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB is not connected");
  return new mongo.GridFSBucket(db, { bucketName: FILES_BUCKET });
}

/* ─── Sniffing ─────────────────────────────────────────────────────────────── */

export const VIDEO_MIME = { webm: "video/webm", mp4: "video/mp4" } as const;
export type VideoKind = keyof typeof VIDEO_MIME;

/** WebM = EBML header 1A 45 DF A3 with DocType "webm"; MP4 = an "ftyp" box at offset 4. */
export function sniffVideoKind(buf: Buffer): VideoKind | null {
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    // The DocType element sits inside the first few dozen bytes of the EBML header.
    return buf.subarray(0, 64).includes("webm") ? "webm" : null;
  }
  if (buf.length >= 12 && buf.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("latin1");
    // Printable 4-character major brand (isom, mp42, iso5, avc1, M4V , …).
    return /^[\x20-\x7e]{4}$/.test(brand) ? "mp4" : null;
  }
  return null;
}

export const DOC_MIME = {
  pdf: "application/pdf",
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;
export type DocKind = keyof typeof DOC_MIME;
export const DOC_EXT: Record<DocKind, string> = { pdf: "pdf", png: "png", jpeg: "jpg", webp: "webp", docx: "docx" };

/** PDF, PNG, JPEG, WebP or DOCX by their first bytes (reuses the resume and photo sniffers). */
export function sniffDocumentKind(buf: Buffer): DocKind | null {
  const file = sniffFileKind(buf);
  if (file) return file;
  return sniffImageKind(buf);
}

/** Only PDFs and raster images are ever shown inline; everything else is a download. */
export const isInlineSafe = (mime: string) => mime === DOC_MIME.pdf || mime === DOC_MIME.png || mime === DOC_MIME.jpeg || mime === DOC_MIME.webp;

/* ─── Names and headers ────────────────────────────────────────────────────── */

/** Strips paths, control and reserved characters. Never returns an empty string. */
export function sanitiseFilename(name: string, fallback = "file"): string {
  const base = String(name ?? "").split(/[\\/]/).pop() ?? "";
  const clean = base
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f"<>:|?*;,%\\`$]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 120)
    .trim();
  return clean || fallback;
}

/** Replaces (or adds) the extension so the downloaded name matches the sniffed type. */
export function withExtension(name: string, ext: string): string {
  const stem = name.replace(/\.[A-Za-z0-9]{1,5}$/, "") || "file";
  return `${stem}.${ext}`;
}

/** RFC 6266 header: ASCII fallback plus UTF-8 filename*. */
export function contentDisposition(type: "inline" | "attachment", name: string): string {
  const safe = sanitiseFilename(name);
  const ascii = safe.replace(/[^\x20-\x7e]/g, "_").replace(/['"]/g, "_");
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

/** Headers every served user file gets. The sandbox CSP keeps any active content inert. */
export function setSafeFileHeaders(res: Response, mime: string, opts: { cache?: "private" | "public" } = {}) {
  res.setHeader("Content-Type", mime);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "sandbox; frame-ancestors 'self'");
  res.setHeader("Cache-Control", opts.cache === "public" ? "public, max-age=300" : "private, no-store");
}

/* ─── HTTP Range ───────────────────────────────────────────────────────────── */

export type ByteRange = { start: number; end: number }; // inclusive

/**
 * Parses a single "bytes=" range. Returns null when there is no usable header (serve the whole
 * file), or "unsatisfiable" for a range outside the file (416). Multi-range requests are served
 * whole, which the spec allows.
 */
export function parseRange(header: string | undefined, size: number): ByteRange | null | "unsatisfiable" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  const [, a, b] = m;
  if (a === "" && b === "") return null;
  if (size === 0) return "unsatisfiable";
  let start: number;
  let end: number;
  if (a === "") {
    const suffix = Number(b);
    if (suffix === 0) return "unsatisfiable";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === "" ? size - 1 : Math.min(Number(b), size - 1);
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

/* ─── GridFS operations ────────────────────────────────────────────────────── */

export async function putFile(buf: Buffer, opts: { userId: string; kind: FileKind; filename: string; contentType: string }): Promise<Types.ObjectId> {
  const id = new Types.ObjectId();
  const upload = bucket().openUploadStreamWithId(id, sanitiseFilename(opts.filename), {
    metadata: { userId: new Types.ObjectId(opts.userId), kind: opts.kind, contentType: opts.contentType },
  });
  await new Promise<void>((resolve, reject) => {
    upload.once("finish", () => resolve());
    upload.once("error", reject);
    Readable.from([buf]).pipe(upload);
  });
  return id;
}

/** Deletes one stored file. A missing file is not an error (it may already be gone). */
export async function deleteFile(fileId: Types.ObjectId | string): Promise<void> {
  try {
    await bucket().delete(new Types.ObjectId(String(fileId)));
  } catch (err) {
    if (!/FileNotFound|File not found/i.test(String((err as Error)?.message))) logger.warn(`GridFS delete failed: ${(err as Error)?.message}`);
  }
}

/** True when the GridFS file exists (used by tests and sanity checks). */
export async function fileExists(fileId: Types.ObjectId | string): Promise<boolean> {
  const files = await bucket().find({ _id: new Types.ObjectId(String(fileId)) }).limit(1).toArray();
  return files.length > 0;
}

/**
 * Erases every stored file owned by the user (videos and documents). Call this from the privacy
 * "delete my account" flow: GridFS collections have no top-level userId, so the generic
 * deleteUserData() never sees them. Returns how many files were removed.
 */
export async function deleteUserFiles(userId: string): Promise<number> {
  if (!Types.ObjectId.isValid(userId)) return 0;
  const b = bucket();
  const files = await b.find({ "metadata.userId": new Types.ObjectId(userId) }, { projection: { _id: 1 } }).toArray();
  for (const f of files) await deleteFile(f._id);
  return files.length;
}

/**
 * Streams a stored file to the response, honouring a Range header with 206 / 416.
 * The caller has already checked ownership and set the safe headers.
 */
export async function streamFile(
  res: Response,
  file: { fileId: Types.ObjectId; size: number },
  rangeHeader: string | undefined,
  opts: { allowRange?: boolean } = {},
): Promise<void> {
  const size = file.size;
  const range = opts.allowRange ? parseRange(rangeHeader, size) : null;
  if (opts.allowRange) res.setHeader("Accept-Ranges", "bytes");

  if (range === "unsatisfiable") {
    res.setHeader("Content-Range", `bytes */${size}`);
    res.status(416).end();
    return;
  }

  let stream: mongo.GridFSBucketReadStream;
  if (range) {
    res.status(206);
    res.setHeader("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
    res.setHeader("Content-Length", String(range.end - range.start + 1));
    // GridFS `end` is exclusive.
    stream = bucket().openDownloadStream(file.fileId, { start: range.start, end: range.end + 1 });
  } else {
    res.status(200);
    res.setHeader("Content-Length", String(size));
    stream = bucket().openDownloadStream(file.fileId);
  }

  await new Promise<void>((resolve, reject) => {
    stream.once("error", (err) => {
      if (!res.headersSent) {
        res.removeHeader("Content-Range");
        res.removeHeader("Content-Length");
        reject(AppError.notFound("That file is no longer available."));
      } else {
        res.destroy(err);
        resolve();
      }
    });
    res.once("close", () => {
      stream.destroy();
      resolve();
    });
    stream.once("end", () => resolve());
    stream.pipe(res);
  });
}
