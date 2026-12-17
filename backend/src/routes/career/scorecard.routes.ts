import { Router } from "express";
import { scorecard } from "../../controllers/career/scorecard.controller.js";
import { requireAuth } from "../../middleware/auth.js";

/** One summary of the user's own quests, personality, resume, interview and profile data. Mount at /api/scorecard. */
export const scorecardRouter = Router();

scorecardRouter.use(requireAuth);
scorecardRouter.get("/", scorecard);
