import { Router } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { getPublic } from "../../controllers/career/portfolio.controller.js";
import { env } from "../../config/env.js";

/** Public pages are cached for a few minutes, so a light per-IP limit is plenty. */
export const publicPortfolioLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 1000 : 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a minute and try again." } },
});

/** Published portfolios, no login. Mounted at /api/public/portfolio. */
export const publicPortfolioRouter = Router();

publicPortfolioRouter.get("/:slug", publicPortfolioLimiter, getPublic);
