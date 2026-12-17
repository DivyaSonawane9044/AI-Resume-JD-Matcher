import { Router } from "express";
import { answer, complete, create, getOne, list, remove } from "../../controllers/career/interview.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { answerSchema, createInterviewSchema } from "../../schemas/career/interview.schema.js";

/** Mock interviews with Divya. Mount at /api/interviews. */
export const interviewRouter = Router();

interviewRouter.use(requireAuth);
interviewRouter.post("/", aiLimiter, validateBody(createInterviewSchema), create);
interviewRouter.get("/", list);
interviewRouter.get("/:id", getOne);
interviewRouter.post("/:id/answers", aiLimiter, validateBody(answerSchema), answer);
interviewRouter.patch("/:id/complete", complete);
interviewRouter.delete("/:id", remove);
