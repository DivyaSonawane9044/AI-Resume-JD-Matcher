import type { RequestHandler } from "express";
import type { ZodType } from "zod";

/** Validates and replaces req.body. Errors go to the central handler as a 400. */
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
