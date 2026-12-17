import { Router } from "express";
import { createKit } from "../../controllers/career/kit.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { kitRequestSchema } from "../../schemas/career/kit.schema.js";

/** One-click application kit. Mounted at /api/career/kit. */
export const kitRouter = Router();

kitRouter.post("/", requireAuth, aiLimiter, validateBody(kitRequestSchema), createKit);
