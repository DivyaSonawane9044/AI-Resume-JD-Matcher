import type { RequestHandler } from "express";
import { AUTH_COOKIE, verifyToken } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const userId = verifyToken(req.cookies?.[AUTH_COOKIE]);
  if (!userId) return next(AppError.unauthorized());
  req.userId = userId;
  next();
};
