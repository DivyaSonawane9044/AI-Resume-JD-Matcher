import { Router } from "express";
import {
  explain,
  problem,
  problems,
  problemTests,
  snippetCreate,
  snippetDelete,
  snippetGet,
  snippetsList,
  snippetUpdate,
  stats,
  submit,
} from "../../controllers/career/code.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { aiLimiter } from "../../middleware/rateLimit.js";
import { validateBody } from "../../middleware/validate.js";
import { createSnippetSchema, explainSchema, submissionSchema, updateSnippetSchema } from "../../schemas/career/code.schema.js";

/**
 * Code Quest (practice problems) and Code Lab (playground snippets). Mounted at /api/code.
 * User code never runs here: it runs in the browser's sandbox, and the API only stores it.
 */
export const codeRouter = Router();

codeRouter.use(requireAuth);
codeRouter.get("/problems", problems);
codeRouter.get("/problems/:slug", problem);
codeRouter.get("/problems/:slug/tests", problemTests);
codeRouter.post("/submissions", validateBody(submissionSchema), submit);
codeRouter.get("/stats", stats);
codeRouter.post("/explain", aiLimiter, validateBody(explainSchema), explain);

codeRouter.get("/snippets", snippetsList);
codeRouter.post("/snippets", validateBody(createSnippetSchema), snippetCreate);
codeRouter.get("/snippets/:id", snippetGet);
codeRouter.patch("/snippets/:id", validateBody(updateSnippetSchema), snippetUpdate);
codeRouter.delete("/snippets/:id", snippetDelete);
