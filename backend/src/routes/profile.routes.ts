import { Router } from "express";
import {
  deletePhoto,
  getCompleteness,
  getProfile,
  importResume,
  patchProfile,
  skillSuggestions,
  uploadPhoto,
} from "../controllers/profile.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { uploadResume } from "../middleware/upload.js";
import { uploadPhoto as uploadPhotoFile } from "../services/profilePhoto.service.js";

/** Mounted at /api/profile. Every route works on the logged-in user's own profile only. */
export const profileRouter = Router();

profileRouter.use(requireAuth);
profileRouter.get("/", getProfile);
profileRouter.patch("/", patchProfile);
profileRouter.get("/completeness", getCompleteness);
profileRouter.get("/skill-suggestions", skillSuggestions);
profileRouter.post("/photo", uploadPhotoFile, uploadPhoto);
profileRouter.delete("/photo", deletePhoto);
profileRouter.post("/import", aiLimiter, uploadResume, importResume);
