import { Router } from "express";
import { createSearch, deleteSearch, facets, getOne, list, listSearches, refresh, sources } from "../controllers/jobs.controller.js";
import { requireAuth } from "../middleware/auth.js";

/** Mounted at /api/jobs. Fixed paths come before /:id. */
export const jobsRouter = Router();

jobsRouter.use(requireAuth);
jobsRouter.get("/", list);
jobsRouter.get("/facets", facets);
jobsRouter.get("/sources", sources);
jobsRouter.get("/searches", listSearches);
jobsRouter.post("/searches", createSearch);
jobsRouter.delete("/searches/:id", deleteSearch);
jobsRouter.post("/refresh", refresh); // development only: 404 in production
jobsRouter.get("/:id", getOne);
