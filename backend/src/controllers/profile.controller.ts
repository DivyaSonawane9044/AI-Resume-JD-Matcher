import type { Request, Response } from "express";
import { toProfileDTO, type ProfileDoc } from "../models/Profile.js";
import { profileUpdateSchema, skillSuggestionQuerySchema } from "../schemas/profile.schema.js";
import { computeCompleteness, getOrCreateProfile, updateProfile } from "../services/profile.service.js";
import { photoToDataUrl } from "../services/profilePhoto.service.js";
import { extractResume } from "../services/extract.service.js";
import { parseResumeToProfile } from "../services/ai.js";
import { SKILL_TERMS } from "../services/keywords.service.js";

const body = (p: ProfileDoc) => ({ profile: toProfileDTO(p), completeness: computeCompleteness(p) });

/** GET /api/profile: the user's profile, created (prefilled from the account) on first request. */
export async function getProfile(req: Request, res: Response) {
  res.json(body(await getOrCreateProfile(req.userId!)));
}

/** PATCH /api/profile: validated partial update. Also saves onboarding progress per step. */
export async function patchProfile(req: Request, res: Response) {
  const update = profileUpdateSchema.parse(req.body ?? {});
  res.json(body(await updateProfile(req.userId!, update)));
}

export async function uploadPhoto(req: Request, res: Response) {
  const photo = photoToDataUrl(req.file!.buffer); // file guaranteed by uploadPhoto middleware
  const profile = await getOrCreateProfile(req.userId!);
  profile.set("personal.photo", photo);
  await profile.save();
  res.json(body(profile));
}

export async function deletePhoto(req: Request, res: Response) {
  const profile = await getOrCreateProfile(req.userId!);
  profile.set("personal.photo", null);
  await profile.save();
  res.json(body(profile));
}

/** POST /api/profile/import: resume → suggestions. Nothing is saved; the user reviews them first. */
export async function importResume(req: Request, res: Response) {
  const { text } = await extractResume(req.file!.buffer);
  const result = await parseResumeToProfile(text);
  res.json({
    suggestions: result.profile,
    source: result.source,
    mockReason: result.source === "mock" ? result.mockReason : null,
    model: result.source === "gemini" ? result.model : null,
  });
}

export async function getCompleteness(req: Request, res: Response) {
  res.json({ completeness: computeCompleteness(await getOrCreateProfile(req.userId!)) });
}

/** GET /api/profile/skill-suggestions?q=: known skills whose name or alias matches, prefix matches first. */
export function skillSuggestions(req: Request, res: Response) {
  const { q } = skillSuggestionQuerySchema.parse(req.query);
  const query = q.toLowerCase();
  const scored = SKILL_TERMS.map((t) => {
    const names = t.aliases.map((a) => a.toLowerCase());
    const rank = !query ? 2 : names.some((n) => n.startsWith(query)) ? 0 : names.some((n) => n.includes(query)) ? 1 : -1;
    return { label: t.label, rank };
  }).filter((s) => s.rank >= 0);
  scored.sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label));
  res.json({ suggestions: scored.slice(0, 12).map((s) => s.label) });
}
