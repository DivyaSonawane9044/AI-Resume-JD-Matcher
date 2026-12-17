import multer from "multer";
import type { RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
import { DOCUMENT_LIMITS } from "../../models/career/Document.js";
import { VIDEO_LIMITS } from "../../models/career/VideoResume.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Multipart uploads for the video resume and documents vault. Files are kept in memory only
 * long enough to sniff them and write them to GridFS (never to local disk). The type is NOT
 * checked here: the services sniff the magic bytes, which is the only check that counts.
 */
const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

function single(field: string, maxBytes: number, missing: string): RequestHandler {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 6, fieldSize: 64 * 1024, parts: 8 },
  });
  return (req, res, next) => {
    uploader.single(field)(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        const tooBig = err.code === "LIMIT_FILE_SIZE";
        return next(new AppError(tooBig ? 413 : 400, tooBig ? `That file is larger than ${mb(maxBytes)}.` : err.message, err.code));
      }
      if (err) return next(err);
      if (!req.file) return next(AppError.badRequest(missing));
      next();
    });
  };
}

export const uploadVideo = single("video", VIDEO_LIMITS.maxBytes, "Please attach a video (WebM or MP4).");
export const uploadDocument = single("file", DOCUMENT_LIMITS.maxBytes, "Please attach a file (PDF, PNG, JPEG, WebP or DOCX).");

/** Uploads are heavy: a per-user cap on how many can start each minute. */
export const fileUploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 1000 : 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => req.userId ?? ipKeyGenerator(req.ip ?? ""),
  message: { error: { code: "RATE_LIMITED", message: "Too many uploads. Please wait a minute and try again." } },
});
