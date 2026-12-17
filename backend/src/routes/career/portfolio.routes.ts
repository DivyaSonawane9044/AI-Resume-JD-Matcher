import { Router } from "express";
import { generateAbout, getMine, patchMine, publish, unpublish } from "../../controllers/career/portfolio.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { updatePortfolioSchema } from "../../schemas/career/portfolio.schema.js";

/** The owner's portfolio settings. Mounted at /api/portfolio. */
export const portfolioRouter = Router();

portfolioRouter.use(requireAuth);
portfolioRouter.get("/", getMine);
portfolioRouter.patch("/", validateBody(updatePortfolioSchema), patchMine);
portfolioRouter.post("/generate-about", aiLimiter, generateAbout);
portfolioRouter.post("/publish", publish);
portfolioRouter.post("/unpublish", unpublish);
