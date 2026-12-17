import { Router, type RequestHandler } from "express";
import { analyze, ats, create, docx, duplicate, getOne, list, patch, remove, suggest, tailor, tailorApply, text } from "../controllers/resume.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { uploadResume } from "../middleware/upload.js";

/** Multipart create = resume upload (parsed with AI, so rate limited); JSON create goes straight through. */
const uploadIfMultipart: RequestHandler = (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();
  aiLimiter(req, res, (err?: unknown) => (err ? next(err) : uploadResume(req, res, next)));
};

/** Mounted at /api/resumes. Every route works on the logged-in user's own resumes only. */
export const resumeRouter = Router();

resumeRouter.use(requireAuth);
resumeRouter.get("/", list);
resumeRouter.post("/", uploadIfMultipart, create);
resumeRouter.get("/:id", getOne);
resumeRouter.patch("/:id", patch);
resumeRouter.delete("/:id", remove);
resumeRouter.post("/:id/duplicate", duplicate);
resumeRouter.get("/:id/text", text);
resumeRouter.get("/:id/ats", ats);
resumeRouter.get("/:id/docx", docx);
resumeRouter.post("/:id/analyze", aiLimiter, analyze);
resumeRouter.post("/:id/ai/suggest", aiLimiter, suggest);
resumeRouter.post("/:id/tailor", aiLimiter, tailor);
resumeRouter.post("/:id/tailor/apply", aiLimiter, tailorApply);
