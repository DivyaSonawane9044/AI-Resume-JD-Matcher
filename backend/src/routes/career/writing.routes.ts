import { Router } from "express";
import { compareOffers, coverLetter, linkedin } from "../../controllers/career/writing.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { compareOffersRequestSchema } from "../../schemas/career/offers.schema.js";
import { coverLetterRequestSchema } from "../../schemas/career/coverLetter.schema.js";
import { linkedinRequestSchema } from "../../schemas/career/linkedin.schema.js";

/** AI writing tools. Mounted at /api/career. */
export const writingRouter = Router();

writingRouter.post("/cover-letter", requireAuth, aiLimiter, validateBody(coverLetterRequestSchema), coverLetter);
writingRouter.post("/linkedin", requireAuth, aiLimiter, validateBody(linkedinRequestSchema), linkedin);
writingRouter.post("/offers/compare", requireAuth, aiLimiter, validateBody(compareOffersRequestSchema), compareOffers);
