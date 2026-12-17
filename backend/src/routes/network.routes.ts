import { Router } from "express";
import {
  createContact,
  createOutreach,
  deleteContact,
  deleteOutreach,
  draft,
  getContact,
  getOutreach,
  listContacts,
  listOutreach,
  reminders,
  setOutreachStatus,
  stats,
  updateContact,
  updateOutreach,
} from "../controllers/network.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import {
  createContactSchema,
  createOutreachSchema,
  draftRequestSchema,
  outreachStatusSchema,
  updateContactSchema,
  updateOutreachSchema,
} from "../schemas/network.schema.js";

/**
 * Recruiter Connect: the user's own contacts and outreach. Mounted at /api/network.
 * Every route is owner-only; nothing is ever sent from the server.
 */
export const networkRouter = Router();

networkRouter.use(requireAuth);

networkRouter.get("/contacts", listContacts);
networkRouter.post("/contacts", validateBody(createContactSchema), createContact);
networkRouter.get("/contacts/:id", getContact);
networkRouter.patch("/contacts/:id", validateBody(updateContactSchema), updateContact);
networkRouter.delete("/contacts/:id", deleteContact);

networkRouter.get("/outreach", listOutreach);
networkRouter.post("/outreach", validateBody(createOutreachSchema), createOutreach);
networkRouter.get("/outreach/:id", getOutreach);
networkRouter.patch("/outreach/:id", validateBody(updateOutreachSchema), updateOutreach);
networkRouter.delete("/outreach/:id", deleteOutreach);
networkRouter.post("/outreach/:id/status", validateBody(outreachStatusSchema), setOutreachStatus);

networkRouter.get("/reminders", reminders);
networkRouter.get("/stats", stats);
networkRouter.post("/draft", aiLimiter, validateBody(draftRequestSchema), draft);
