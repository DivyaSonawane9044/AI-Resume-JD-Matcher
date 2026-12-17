import { Router } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { publicStream } from "../../controllers/career/videoResume.controller.js";
import { env } from "../../config/env.js";

/** Range requests make a single playback many requests, so the limit is generous but per IP. */
const publicVideoLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 1000 : 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a minute and try again." } },
});

/** Shared video resumes, no login. Mounted at /api/public/video. */
export const publicVideoRouter = Router();

publicVideoRouter.get("/:shareToken/stream", publicVideoLimiter, publicStream);
