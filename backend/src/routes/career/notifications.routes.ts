import { Router } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { getPrefs, patchPrefs, testWeekly } from "../../controllers/career/notifications.controller.js";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { updateNotificationPrefsSchema } from "../../schemas/career/notifications.schema.js";

/** "Send me a test" sends a real email: a few per hour per user is enough. */
export const testEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => req.userId ?? ipKeyGenerator(req.ip ?? ""),
  message: { error: { code: "RATE_LIMITED", message: "You've sent a few test emails already. Please try again in an hour." } },
});

/** Email notification preferences. Mounted at /api/notifications. */
export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);
notificationsRouter.get("/", getPrefs);
notificationsRouter.patch("/", validateBody(updateNotificationPrefsSchema), patchPrefs);
notificationsRouter.post("/test-weekly", testEmailLimiter, testWeekly);
