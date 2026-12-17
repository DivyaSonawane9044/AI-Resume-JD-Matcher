import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env.js";

const message = (what: string) => ({
  error: { code: "RATE_LIMITED", message: `Too many ${what}. Please wait a minute and try again.` },
});

/** Brute-force protection for login/signup. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: message("sign-in attempts"),
});

/** AI routes cost money/quota: limit per user (falls back to IP). */
export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.isTest ? 1000 : 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => req.userId ?? ipKeyGenerator(req.ip ?? ""),
  message: message("AI requests"),
});
