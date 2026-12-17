import { isValidObjectId } from "mongoose";
import { AnalysisModel } from "../../models/Analysis.js";
import { ProfileModel } from "../../models/Profile.js";
import { findTerms } from "../keywords.service.js";
import { EMPTY_PROFILE, type MatchProfile } from "./match.js";

/**
 * The candidate side of matching, from real data only.
 *
 * The user's professional profile comes first (skills, target roles, experience, locations,
 * work modes, job types and minimum salary are all things they entered or confirmed).
 * Anything the profile leaves empty falls back to the latest resume analysis: skills found in
 * its resume text, and its job title as the target role. Whatever neither source tells us
 * stays empty, so that dimension is left out of the score rather than guessed.
 */
export type MatchProfileSource = "profile" | "analysis" | "none";

export async function getMatchProfile(userId: string): Promise<MatchProfile> {
  return (await getMatchProfileWithSource(userId)).profile;
}

/** Same as getMatchProfile, plus where the data came from (shown to the user next to scores). */
export async function getMatchProfileWithSource(userId: string): Promise<{ profile: MatchProfile; source: MatchProfileSource }> {
  if (!isValidObjectId(userId)) return { profile: EMPTY_PROFILE, source: "none" };

  const [profile, latest] = await Promise.all([
    ProfileModel.findOne({ userId })
      .select("personal.city personal.preferredLocations professional.currentTitle professional.totalExperienceYears preferences skills")
      .lean(),
    AnalysisModel.findOne({ userId }).sort({ createdAt: -1 }).select("resumeText jobTitle").lean(),
  ]);

  const fromAnalysis = {
    skills: latest ? findTerms(latest.resumeText ?? "") : [],
    roles: latest?.jobTitle?.trim() ? [latest.jobTitle.trim()] : [],
  };
  const analysisOnly = { ...EMPTY_PROFILE, skills: fromAnalysis.skills, targetRoles: fromAnalysis.roles };
  const fallback = { profile: analysisOnly, source: (latest ? "analysis" : "none") as MatchProfileSource };
  if (!profile) return fallback;

  const prefs = profile.preferences;
  const profileSkills = (profile.skills ?? []).map((s) => s.name).filter(Boolean);
  const profileRoles = prefs?.targetRoles?.length ? prefs.targetRoles : profile.professional?.currentTitle ? [profile.professional.currentTitle] : [];
  const locations = [...(profile.personal?.preferredLocations ?? []), ...(profile.personal?.city ? [profile.personal.city] : [])];
  // Matching compares yearly pay; a monthly preference is scaled up. Currencies are never converted.
  const salaryMin = prefs?.salaryMin != null ? prefs.salaryMin * (prefs.salaryPeriod === "monthly" ? 12 : 1) : null;

  const result: MatchProfile = {
    skills: profileSkills.length ? profileSkills : fromAnalysis.skills,
    targetRoles: profileRoles.length ? profileRoles : fromAnalysis.roles,
    totalExperienceYears: profile.professional?.totalExperienceYears ?? null,
    preferredLocations: [...new Set(locations.map((l) => l.trim()).filter(Boolean))],
    workModes: prefs?.workModes ?? [],
    jobTypes: prefs?.jobTypes ?? [],
    salaryMin,
    salaryCurrency: salaryMin != null ? (prefs?.salaryCurrency ?? null) : null,
  };
  // An empty, never-filled profile adds nothing: report the analysis as the source.
  const usedProfile =
    profileSkills.length > 0 || profileRoles.length > 0 || result.totalExperienceYears !== null || result.preferredLocations.length > 0 ||
    result.workModes.length > 0 || result.jobTypes.length > 0 || salaryMin !== null;
  return usedProfile ? { profile: result, source: "profile" } : fallback;
}

/** True when the profile has anything to match on. */
export const hasProfileData = (p: MatchProfile) =>
  p.skills.length > 0 || p.targetRoles.length > 0 || p.totalExperienceYears !== null || p.preferredLocations.length > 0 || p.workModes.length > 0 || p.jobTypes.length > 0 || p.salaryMin !== null;
