import type { Request, Response } from "express";
import { z } from "zod";
import {
  APPLY_PLATFORMS,
  CATEGORY_LABELS,
  EXPERIENCE_LABELS,
  EXPERIENCE_LEVELS,
  PLATFORM_CATEGORIES,
  PLATFORM_REGIONS,
  REGION_LABELS,
  buildSearchLink,
  companyCareerPlatforms,
  filterPlatforms,
  type ApplyPlatform,
} from "../data/applyPlatforms.js";
import { ProfileModel } from "../models/Profile.js";
import { configuredBoards } from "../services/jobs/sources/index.js";
import { logoUrlFor } from "../services/jobs/normalize.js";

/** "a,b" or repeated ?x=a&x=b → ["a","b"], validated against the enum. */
const list = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(",")).map((s) => s.trim()).filter(Boolean)))
    .pipe(z.array(z.enum(values)));

export const platformsQuerySchema = z.object({
  /** Present (even empty) → overrides the profile value. */
  role: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  category: list(PLATFORM_CATEGORIES),
  experience: list(EXPERIENCE_LEVELS),
  region: list(PLATFORM_REGIONS),
});

type ValueSource = "query" | "profile" | "none";

/** Prefill from the profile: first target role (else current title), first preferred location (else city). */
async function profileDefaults(userId: string) {
  const p = await ProfileModel.findOne({ userId }, { "preferences.targetRoles": 1, "professional.currentTitle": 1, "personal.preferredLocations": 1, "personal.city": 1 }).lean();
  const role = p?.preferences?.targetRoles?.find((r) => r.trim()) ?? p?.professional?.currentTitle ?? "";
  const location = p?.personal?.preferredLocations?.find((l) => l.trim()) ?? p?.personal?.city ?? "";
  return { role: role.trim(), location: location.trim() };
}

function toDTO(p: ApplyPlatform, role: string, location: string) {
  const link = buildSearchLink(p.search, role, location);
  return {
    id: p.id,
    name: p.name,
    domain: p.domain,
    logoUrl: logoUrlFor(p.domain),
    categories: p.categories,
    experienceLevels: p.experienceLevels,
    regions: p.regions,
    locations: p.locations,
    description: p.description,
    howToApply: p.howToApply,
    searchUrl: link.url,
    usesRole: link.usesRole,
    usesLocation: link.usesLocation,
    /** Raw templates, so the client can rebuild links live as the user types. */
    search: p.search,
    linkCheck: p.linkCheck,
  };
}

/** GET /api/platforms */
export async function listPlatforms(req: Request, res: Response) {
  const q = platformsQuerySchema.parse(req.query);
  const defaults = await profileDefaults(req.userId!);

  const pick = (override: string | undefined, fromProfile: string): { value: string; source: ValueSource } =>
    override !== undefined ? { value: override, source: "query" } : fromProfile ? { value: fromProfile, source: "profile" } : { value: "", source: "none" };
  const role = pick(q.role, defaults.role);
  const location = pick(q.location, defaults.location);

  const all = [...APPLY_PLATFORMS, ...companyCareerPlatforms(configuredBoards())];
  const matched = filterPlatforms(all, { categories: q.category, experienceLevels: q.experience, regions: q.region });

  res.json({
    platforms: matched.map((p) => toDTO(p, role.value, location.value)),
    total: matched.length,
    query: { role: role.value, roleSource: role.source, location: location.value, locationSource: location.source, profileRole: defaults.role, profileLocation: defaults.location },
    facets: {
      categories: PLATFORM_CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id] })),
      experienceLevels: EXPERIENCE_LEVELS.map((id) => ({ id, label: EXPERIENCE_LABELS[id] })),
      regions: PLATFORM_REGIONS.map((id) => ({ id, label: REGION_LABELS[id] })),
    },
  });
}
