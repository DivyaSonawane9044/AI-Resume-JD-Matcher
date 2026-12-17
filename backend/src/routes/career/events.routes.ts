import { Router } from "express";
import { create, discover, ics, list, remove, update } from "../../controllers/career/events.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { createEventSchema, updateEventSchema } from "../../schemas/career/events.schema.js";

/** Career calendar (own events + read-only tracker/roadmap dates), .ics export, discover links. Mount at /api/events. */
export const eventsRouter = Router();

eventsRouter.use(requireAuth);
eventsRouter.get("/", list);
eventsRouter.get("/ics", ics);
eventsRouter.get("/discover", discover);
eventsRouter.post("/", validateBody(createEventSchema), create);
eventsRouter.patch("/:id", validateBody(updateEventSchema), update);
eventsRouter.delete("/:id", remove);
