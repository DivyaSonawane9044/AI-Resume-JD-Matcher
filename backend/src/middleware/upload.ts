import multer from "multer";
import type { RequestHandler } from "express";
import { AppError } from "../utils/AppError.js";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  // Some browsers/OSes send a generic type for .docx
  "application/octet-stream",
]);

const uploader = multer({
  storage: multer.memoryStorage(), // never touches disk; buffer is discarded after parsing
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => {
    const okExt = /\.(pdf|docx)$/i.test(file.originalname);
    if (!okExt || !ALLOWED.has(file.mimetype)) {
      return cb(AppError.badRequest("Only PDF and DOCX resumes are supported."));
    }
    cb(null, true);
  },
});

/** Single "resume" file field, with friendly errors for size/count limits. */
export const uploadResume: RequestHandler = (req, res, next) => {
  uploader.single("resume")(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === "LIMIT_FILE_SIZE" ? "That file is larger than 5 MB. Please upload a smaller resume." : err.message;
      return next(new AppError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, msg, err.code));
    }
    if (err) return next(err);
    if (!req.file) return next(AppError.badRequest("Please attach your resume (PDF or DOCX)."));
    next();
  });
};
