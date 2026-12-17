import { Router } from "express";
import { getMilestones } from "../../controllers/career/milestones.controller.js";
import { requireAuth } from "../../middleware/auth.js";

/** Achievement badges, activity streak and XP. Mount at /api/milestones. */
export const milestonesRouter = Router();

milestonesRouter.use(requireAuth);
milestonesRouter.get("/", getMilestones);
