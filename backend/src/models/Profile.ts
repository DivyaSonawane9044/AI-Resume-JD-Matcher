import { Schema, Types, model, type HydratedDocument } from "mongoose";
import {
  EMPLOYMENT_STATUSES,
  JOB_SEARCH_STATUSES,
  JOB_TYPES,
  LANGUAGE_PROFICIENCIES,
  SALARY_PERIODS,
  SKILL_LEVELS,
  STEP_IDS,
  WORK_MODES,
  type StepId,
} from "../schemas/profile.schema.js";

/*
 * One persistent profile per user. Input is validated by Zod (schemas/profile.schema.ts)
 * before it reaches Mongoose; the enums/limits here are a second line of defence.
 */

const str = (maxlength = 2000) => ({ type: String, default: "", trim: true, maxlength });
const strList = { type: [String], default: [] };
const num = { type: Number, default: null };

const entrySchema = new Schema(
  {
    title: str(120),
    company: str(120),
    location: str(120),
    startDate: str(7),
    endDate: { type: String, default: null },
    current: { type: Boolean, default: false },
    bullets: strList,
  },
  { _id: false },
);

const profileSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, unique: true },
    personal: {
      fullName: str(80),
      email: str(160),
      phone: str(25),
      // data:image/...;base64 URL, ≤ 1 MB of image bytes (checked by magic bytes in profilePhoto.service.ts)
      photo: { type: String, default: null },
      city: str(120),
      preferredLocations: strList,
      linkedinUrl: str(300),
      githubUrl: str(300),
      portfolioUrl: str(300),
      dribbbleUrl: str(300),
      behanceUrl: str(300),
      otherUrl: str(300),
    },
    professional: {
      currentTitle: str(120),
      employmentStatus: { type: String, enum: [...EMPLOYMENT_STATUSES, null], default: null },
      industry: str(120),
      jobCategory: str(120),
      totalExperienceYears: num,
      currentCompany: str(120),
      currentSalary: num,
      expectedSalary: num,
      noticePeriod: str(60),
      employmentTypes: { type: [String], enum: JOB_TYPES, default: [] },
    },
    preferences: {
      targetRoles: strList,
      preferredIndustries: strList,
      preferredCompanies: strList,
      workModes: { type: [String], enum: WORK_MODES, default: [] },
      jobTypes: { type: [String], enum: JOB_TYPES, default: [] },
      salaryMin: num,
      salaryMax: num,
      salaryCurrency: { type: String, default: "INR", maxlength: 3 },
      salaryPeriod: { type: String, enum: SALARY_PERIODS, default: "annual" },
      willingToRelocate: { type: Boolean, default: false },
      jobSearchStatus: { type: String, enum: [...JOB_SEARCH_STATUSES, null], default: null },
    },
    education: {
      type: [
        new Schema(
          { qualification: str(120), institution: str(160), graduationYear: num, grade: str(40) },
          { _id: false },
        ),
      ],
      default: [],
    },
    certifications: {
      type: [new Schema({ name: str(160), issuer: str(120), year: num, url: str(300) }, { _id: false })],
      default: [],
    },
    skills: {
      type: [new Schema({ name: str(60), level: { type: String, enum: [...SKILL_LEVELS, null], default: null } }, { _id: false })],
      default: [],
    },
    experience: { type: [entrySchema], default: [] },
    internships: { type: [entrySchema], default: [] },
    projects: {
      type: [new Schema({ name: str(120), description: str(2000), tech: strList, url: str(300) }, { _id: false })],
      default: [],
    },
    positions: {
      type: [
        new Schema(
          { title: str(120), organisation: str(160), startDate: str(7), endDate: { type: String, default: null }, description: str(2000) },
          { _id: false },
        ),
      ],
      default: [],
    },
    awards: {
      type: [new Schema({ title: str(160), issuer: str(120), year: num, description: str(2000) }, { _id: false })],
      default: [],
    },
    languages: {
      type: [
        new Schema({ name: str(60), proficiency: { type: String, enum: [...LANGUAGE_PROFICIENCIES, null], default: null } }, { _id: false }),
      ],
      default: [],
    },
    achievements: strList,
    onboarding: {
      completedSteps: { type: [String], enum: STEP_IDS, default: [] },
      currentStep: { type: String, enum: STEP_IDS, default: "personal" },
      completedAt: { type: Date, default: null },
    },
  },
  { timestamps: true, minimize: false },
);

/* ─── Plain types (what the API sends) ──────────────────────────────────────── */

export type Entry = {
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  bullets: string[];
};

export type ProfileData = {
  personal: {
    fullName: string;
    email: string;
    phone: string;
    photo: string | null;
    city: string;
    preferredLocations: string[];
    linkedinUrl: string;
    githubUrl: string;
    portfolioUrl: string;
    // Added after launch: optional in the type so older callers/fixtures still compile; the DTO always fills them.
    dribbbleUrl?: string;
    behanceUrl?: string;
    otherUrl?: string;
  };
  professional: {
    currentTitle: string;
    employmentStatus: (typeof EMPLOYMENT_STATUSES)[number] | null;
    industry: string;
    jobCategory: string;
    totalExperienceYears: number | null;
    currentCompany: string;
    currentSalary: number | null;
    expectedSalary: number | null;
    noticePeriod: string;
    employmentTypes: (typeof JOB_TYPES)[number][];
  };
  preferences: {
    targetRoles: string[];
    preferredIndustries: string[];
    preferredCompanies: string[];
    workModes: (typeof WORK_MODES)[number][];
    jobTypes: (typeof JOB_TYPES)[number][];
    salaryMin: number | null;
    salaryMax: number | null;
    salaryCurrency: string;
    salaryPeriod: (typeof SALARY_PERIODS)[number];
    willingToRelocate: boolean;
    jobSearchStatus?: (typeof JOB_SEARCH_STATUSES)[number] | null;
  };
  education: { qualification: string; institution: string; graduationYear: number | null; grade: string }[];
  certifications: { name: string; issuer: string; year: number | null; url: string }[];
  skills: { name: string; level: (typeof SKILL_LEVELS)[number] | null }[];
  experience: Entry[];
  internships: Entry[];
  projects: { name: string; description: string; tech: string[]; url: string }[];
  positions?: { title: string; organisation: string; startDate: string; endDate: string | null; description: string }[];
  awards?: { title: string; issuer: string; year: number | null; description: string }[];
  languages?: { name: string; proficiency: (typeof LANGUAGE_PROFICIENCIES)[number] | null }[];
  achievements: string[];
  onboarding: { completedSteps: StepId[]; currentStep: StepId; completedAt: Date | null };
};

export type Profile = ProfileData & { userId: Types.ObjectId; createdAt: Date; updatedAt: Date };
export type ProfileDoc = HydratedDocument<Profile>;
export const ProfileModel = model<Profile>("Profile", profileSchema);

/** The only profile shape ever sent to the client. */
export function toProfileDTO(p: ProfileDoc) {
  const o = p.toObject() as Profile & { _id: Types.ObjectId };
  return {
    id: String(o._id),
    personal: { ...o.personal, dribbbleUrl: o.personal.dribbbleUrl ?? "", behanceUrl: o.personal.behanceUrl ?? "", otherUrl: o.personal.otherUrl ?? "" },
    professional: o.professional,
    preferences: { ...o.preferences, jobSearchStatus: o.preferences.jobSearchStatus ?? null },
    education: o.education,
    certifications: o.certifications,
    skills: o.skills,
    experience: o.experience,
    internships: o.internships,
    projects: o.projects,
    positions: o.positions ?? [],
    awards: o.awards ?? [],
    languages: o.languages ?? [],
    achievements: o.achievements,
    onboarding: o.onboarding,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  } satisfies ProfileData & Record<string, unknown>;
}
export type ProfileDTO = ReturnType<typeof toProfileDTO>;
