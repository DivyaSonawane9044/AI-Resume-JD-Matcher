import { Router } from "express";
import { deleteAccount, exportData, summary } from "../../controllers/career/privacy.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { authLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { deleteAccountSchema } from "../../schemas/career/privacy.schema.js";

/** Mounted at /api/privacy. */
export const privacyRouter = Router();

privacyRouter.use(requireAuth);
privacyRouter.get("/summary", summary);
privacyRouter.get("/export", exportData);
// authLimiter: the password check must not become a brute-force endpoint.
privacyRouter.delete("/account", authLimiter, validateBody(deleteAccountSchema), deleteAccount);
