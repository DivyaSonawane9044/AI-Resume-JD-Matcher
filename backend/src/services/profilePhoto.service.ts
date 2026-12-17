import multer from "multer";
import type { RequestHandler } from "express";
import { AppError } from "../utils/AppError.js";

export const MAX_PHOTO_BYTES = 1024 * 1024; // 1 MB

export type ImageKind = "png" | "jpeg" | "webp";
const MIME: Record<ImageKind, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

/**
 * Detects the real image type from its first bytes (like sniffFileKind for resumes).
 * The browser's mimetype and file name are only hints: an SVG (scriptable) or an .exe
 * renamed to .png must never be stored and served back as an image.
 */
export function sniffImageKind(buf: Buffer): ImageKind | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/** Validates the bytes and returns a data URL to store on the profile. */
export function photoToDataUrl(buf: Buffer): string {
  if (buf.length > MAX_PHOTO_BYTES) throw new AppError(413, "That photo is larger than 1 MB. Please choose a smaller one.", "LIMIT_FILE_SIZE");
  const kind = sniffImageKind(buf);
  if (!kind) throw AppError.badRequest("Please upload a PNG, JPEG or WebP image.");
  return `data:${MIME[kind]};base64,${buf.toString("base64")}`;
}

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 },
});

/** Single "photo" file field (multipart), with friendly errors. Type is checked by sniffing, not here. */
export const uploadPhoto: RequestHandler = (req, res, next) => {
  uploader.single("photo")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return next(new AppError(tooBig ? 413 : 400, tooBig ? "That photo is larger than 1 MB. Please choose a smaller one." : err.message, err.code));
    }
    if (err) return next(err);
    if (!req.file) return next(AppError.badRequest("Please attach a photo (PNG, JPEG or WebP)."));
    next();
  });
};
