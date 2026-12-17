import { Types } from "mongoose";
import { ProfileModel, type ProfileData, type ProfileDoc } from "../models/Profile.js";
import { UserModel } from "../models/User.js";
import { SALARY_RANGE_MESSAGE, STEP_IDS, type ProfileUpdate, type StepId } from "../schemas/profile.schema.js";
import { AppError } from "../utils/AppError.js";

/* ─── Completeness ─────────────────────────────────────────────────────────── */

/** `weight`: percentage points the score goes up by once this item is done (weights sum to 100). */
export type MissingItem = { field: string; label: string; step: StepId; weight: number };
export type Completeness = { score: number; missing: MissingItem[] };

type Rule = {
  field: string;
  label: string;
  step: StepId;
  weight: number;
  /** 0..1: how much of this item is done (most are 0 or 1). */
  done: (p: CompletenessInput) => number;
};

/** Only the parts of a profile the score reads, so callers (and tests) can pass plain objects. */
export type CompletenessInput = Pick<
  ProfileData,
  | "personal"
  | "professional"
  | "preferences"
  | "education"
  | "certifications"
  | "skills"
  | "languages"
  | "experience"
  | "internships"
  | "projects"
  | "positions"
  | "awards"
  | "achievements"
>;

const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim().length > 0 : v != null);
const yes = (b: boolean) => (b ? 1 : 0);
const list = <T>(v: T[] | undefined) => v ?? [];
const isEarlyCareer = (p: CompletenessInput) =>
  p.professional.employmentStatus === "student" || (p.professional.totalExperienceYears ?? 0) < 1;

/**
 * Weights sum to 100, so a weight is directly the "+X%" an item adds. They follow what the
 * profile is used for:
 *  - Job matching needs to know who you are, what you do and what you want, so the role/target
 *    fields (current title 6, target roles 6) and skills (14) weigh the most.
 *  - Skills give partial credit up to 5 skills: five is enough for useful matching, and partial
 *    credit rewards each one added.
 *  - Work history (10) counts experience OR internships; early-career users (students or < 1 year)
 *    can satisfy it with internships or projects, so they aren't penalised for not having a job yet.
 *  - Languages (4) matter for many roles and locations; job-search status (2) tells recruiters
 *    whether to reach out.
 *  - Nice-to-haves (photo 2, certifications 2, positions/awards/achievements 1 each) weigh the
 *    least: they strengthen a resume but no feature depends on them.
 * Per step: personal 22, professional 16, preferences 16, education 12, skills 18, experience 16.
 */
const RULES: Rule[] = [
  { field: "personal.fullName", label: "Full name", step: "personal", weight: 6, done: (p) => yes(has(p.personal.fullName)) },
  { field: "personal.phone", label: "Phone number", step: "personal", weight: 4, done: (p) => yes(has(p.personal.phone)) },
  { field: "personal.city", label: "Current city", step: "personal", weight: 4, done: (p) => yes(has(p.personal.city)) },
  { field: "personal.linkedinUrl", label: "LinkedIn profile", step: "personal", weight: 3, done: (p) => yes(has(p.personal.linkedinUrl)) },
  {
    field: "personal.preferredLocations",
    label: "Preferred job locations",
    step: "personal",
    weight: 3,
    done: (p) => yes(has(p.personal.preferredLocations)),
  },
  { field: "personal.photo", label: "Profile photo", step: "personal", weight: 2, done: (p) => yes(has(p.personal.photo)) },

  { field: "professional.currentTitle", label: "Current or most recent title", step: "professional", weight: 6, done: (p) => yes(has(p.professional.currentTitle)) },
  { field: "professional.employmentStatus", label: "Employment status", step: "professional", weight: 4, done: (p) => yes(has(p.professional.employmentStatus)) },
  { field: "professional.industry", label: "Industry", step: "professional", weight: 3, done: (p) => yes(has(p.professional.industry)) },
  {
    field: "professional.totalExperienceYears",
    label: "Years of experience",
    step: "professional",
    weight: 3,
    done: (p) => yes(p.professional.totalExperienceYears != null),
  },

  { field: "preferences.targetRoles", label: "Target roles", step: "preferences", weight: 6, done: (p) => yes(has(p.preferences.targetRoles)) },
  { field: "preferences.workModes", label: "Preferred work mode", step: "preferences", weight: 3, done: (p) => yes(has(p.preferences.workModes)) },
  {
    field: "preferences.salary",
    label: "Expected salary range",
    step: "preferences",
    weight: 3,
    done: (p) => yes(p.preferences.salaryMin != null || p.preferences.salaryMax != null),
  },
  { field: "preferences.jobTypes", label: "Job types", step: "preferences", weight: 2, done: (p) => yes(has(p.preferences.jobTypes)) },
  {
    field: "preferences.jobSearchStatus",
    label: "Job search status",
    step: "preferences",
    weight: 2,
    done: (p) => yes(has(p.preferences.jobSearchStatus)),
  },

  { field: "education", label: "Education", step: "education", weight: 10, done: (p) => yes(has(p.education)) },
  { field: "certifications", label: "Certifications", step: "education", weight: 2, done: (p) => yes(has(p.certifications)) },

  { field: "skills", label: "At least 5 skills", step: "skills", weight: 14, done: (p) => Math.min(p.skills.length, 5) / 5 },
  { field: "languages", label: "Languages you speak", step: "skills", weight: 4, done: (p) => yes(has(list(p.languages))) },

  {
    field: "experience",
    label: "Work experience or internships",
    step: "experience",
    weight: 10,
    done: (p) => yes(has(p.experience) || has(p.internships) || (isEarlyCareer(p) && has(p.projects))),
  },
  { field: "projects", label: "Projects", step: "experience", weight: 3, done: (p) => yes(has(p.projects)) },
  { field: "positions", label: "Positions of responsibility", step: "experience", weight: 1, done: (p) => yes(has(list(p.positions))) },
  { field: "awards", label: "Awards", step: "experience", weight: 1, done: (p) => yes(has(list(p.awards))) },
  { field: "achievements", label: "Achievements", step: "experience", weight: 1, done: (p) => yes(has(p.achievements)) },
];

export const COMPLETENESS_TOTAL_WEIGHT = RULES.reduce((s, r) => s + r.weight, 0); // 100

/** Every field the score looks at, with its weight (for UIs that explain the score). */
export const COMPLETENESS_WEIGHTS = RULES.map(({ field, label, step, weight }) => ({ field, label, step, weight }));

/**
 * Pure: same input, same output. Missing items are listed in wizard order, biggest gain first within
 * a step. An item with partial credit (skills) reports the points still left to gain.
 */
export function computeCompleteness(profile: CompletenessInput): Completeness {
  let earned = 0;
  const missing: MissingItem[] = [];
  for (const rule of RULES) {
    const done = Math.max(0, Math.min(1, rule.done(profile)));
    earned += rule.weight * done;
    if (done < 1) {
      missing.push({ field: rule.field, label: rule.label, step: rule.step, weight: Math.max(1, Math.round(rule.weight * (1 - done))) });
    }
  }
  missing.sort((a, b) => STEP_IDS.indexOf(a.step) - STEP_IDS.indexOf(b.step) || b.weight - a.weight);
  return { score: Math.round((earned / COMPLETENESS_TOTAL_WEIGHT) * 100), missing };
}

/* ─── Persistence ──────────────────────────────────────────────────────────── */

/** Returns the user's profile, creating an empty one (name + email from the account) on first use. */
export async function getOrCreateProfile(userId: string): Promise<ProfileDoc> {
  const existing = await ProfileModel.findOne({ userId });
  if (existing) return existing;

  const user = await UserModel.findById(userId);
  if (!user) throw AppError.unauthorized();
  try {
    return await ProfileModel.create({ userId: new Types.ObjectId(userId), personal: { fullName: user.name, email: user.email } });
  } catch (err) {
    // Two first requests at once: the unique index lets one win; return that one.
    if ((err as { code?: number }).code === 11000) {
      const winner = await ProfileModel.findOne({ userId });
      if (winner) return winner;
    }
    throw err;
  }
}

const OBJECT_SECTIONS = ["personal", "professional", "preferences"] as const;
const ARRAY_SECTIONS = [
  "education",
  "certifications",
  "skills",
  "languages",
  "experience",
  "internships",
  "projects",
  "positions",
  "awards",
  "achievements",
] as const;

/** Applies a validated partial update. Sub-objects merge field by field; lists replace wholesale. */
export async function updateProfile(userId: string, update: ProfileUpdate): Promise<ProfileDoc> {
  const profile = await getOrCreateProfile(userId);

  for (const section of OBJECT_SECTIONS) {
    const patch = update[section];
    if (!patch) continue;
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) profile.set(`${section}.${key}`, value);
    }
  }
  for (const section of ARRAY_SECTIONS) {
    if (update[section] !== undefined) profile.set(section, update[section]);
  }

  // salaryMin ≤ salaryMax must also hold when only one of them is sent.
  const { salaryMin, salaryMax } = profile.preferences;
  if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
    throw new AppError(400, "Some fields are invalid.", "VALIDATION_ERROR", [{ path: "preferences.salaryMin", message: SALARY_RANGE_MESSAGE }]);
  }

  const ob = update.onboarding;
  if (ob) {
    if (ob.completedStep && !profile.onboarding.completedSteps.includes(ob.completedStep)) {
      profile.onboarding.completedSteps.push(ob.completedStep);
    }
    if (ob.currentStep) profile.onboarding.currentStep = ob.currentStep;
    if (ob.completed === true && !profile.onboarding.completedAt) profile.onboarding.completedAt = new Date();
    if (ob.completed === false) profile.onboarding.completedAt = null;
  }

  await profile.save();
  return profile;
}
