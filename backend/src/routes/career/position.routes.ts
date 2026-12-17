import { Router } from "express";
import { create, latest, roles } from "../../controllers/career/position.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { positionRequestSchema } from "../../schemas/career/position.schema.js";

/** Position AI: fit estimates against common role requirements. Mount at /api/position. */
export const positionRouter = Router();

positionRouter.use(requireAuth);
positionRouter.get("/latest", latest);
positionRouter.get("/roles", roles);
positionRouter.post("/", aiLimiter, validateBody(positionRequestSchema), create);
