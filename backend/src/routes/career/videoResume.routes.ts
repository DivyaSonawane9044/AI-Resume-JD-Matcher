import { Router } from "express";
import { create, feedback, list, remove, stream, update } from "../../controllers/career/videoResume.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { fileUploadLimiter, uploadVideo } from "../../middleware/career/upload.js";

/** The owner's video resumes. Mounted at /api/video-resumes. */
export const videoResumeRouter = Router();

videoResumeRouter.use(requireAuth);
videoResumeRouter.get("/", list);
videoResumeRouter.post("/", fileUploadLimiter, uploadVideo, create);
videoResumeRouter.get("/:id/stream", stream);
videoResumeRouter.patch("/:id", update);
videoResumeRouter.delete("/:id", remove);
videoResumeRouter.post("/:id/feedback", aiLimiter, feedback);
