import { Router } from "express";
import { create, download, list, preview, remove, update, usage } from "../../controllers/career/document.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { fileUploadLimiter, uploadDocument } from "../../middleware/career/upload.js";

/** The documents vault. Mounted at /api/documents. */
export const documentRouter = Router();

documentRouter.use(requireAuth);
documentRouter.get("/", list);
documentRouter.get("/usage", usage);
documentRouter.post("/", fileUploadLimiter, uploadDocument, create);
documentRouter.get("/:id/download", download);
documentRouter.get("/:id/preview", preview);
documentRouter.patch("/:id", update);
documentRouter.delete("/:id", remove);
