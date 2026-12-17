import { Router } from "express";
import { create, list, remove, stats, update, weeklyReport } from "../../controllers/career/application.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { createApplicationSchema, updateApplicationSchema } from "../../schemas/career/application.schema.js";

/** Job application tracker (Kanban), its analytics and the weekly report. Mounted at /api/applications. */
export const applicationRouter = Router();

applicationRouter.use(requireAuth);
applicationRouter.get("/", list);
applicationRouter.post("/", validateBody(createApplicationSchema), create);
applicationRouter.get("/stats", stats);
applicationRouter.get("/report/weekly", weeklyReport);
applicationRouter.patch("/:id", validateBody(updateApplicationSchema), update);
applicationRouter.delete("/:id", remove);
