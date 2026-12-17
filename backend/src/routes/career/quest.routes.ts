import { Router } from "express";
import { getOne, history, start, stats, submit } from "../../controllers/career/quest.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { startQuestSchema, submitQuestSchema } from "../../schemas/career/quest.schema.js";

/** Quiz quests (aptitude, communication, management, engineering, custom). Mount at /api/quests. */
export const questRouter = Router();

questRouter.use(requireAuth);
questRouter.post("/start", validateBody(startQuestSchema), (req, res, next) =>
  // Only AI quizzes cost quota, so only they go through the AI rate limit.
  req.body.source === "ai" ? aiLimiter(req, res, next) : next(),
  start,
);
questRouter.get("/history", history);
questRouter.get("/stats", stats);
questRouter.get("/:id", getOne);
questRouter.post("/:id/submit", validateBody(submitQuestSchema), submit);
