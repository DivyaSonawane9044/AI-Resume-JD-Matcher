import { Router } from "express";
import { items, latest, submit } from "../../controllers/career/personality.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { submitPersonalitySchema } from "../../schemas/career/quest.schema.js";

/** Work-style self-reflection (not a clinical test). Mount at /api/personality. */
export const personalityRouter = Router();

personalityRouter.use(requireAuth);
personalityRouter.get("/items", items);
personalityRouter.get("/latest", latest);
personalityRouter.post("/submit", validateBody(submitPersonalitySchema), submit);
