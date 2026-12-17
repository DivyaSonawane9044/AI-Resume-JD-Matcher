import type { MockReason } from "./api";

export const STEP_IDS = ["personal", "professional", "preferences", "education", "skills", "experience"] as const;
export type StepId = (typeof STEP_IDS)[number];

export type EmploymentStatus = "employed" | "unemployed" | "student" | "freelancing" | "career_break";
export type WorkMode = "remote" | "hybrid" | "onsite";
export type JobType = "full_time" | "part_time" | "internship" | "contract" | "freelance";
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "expert";
export type SalaryPeriod = "annual" | "monthly";
export type JobSearchStatus = "actively_looking" | "open_to_offers" | "not_looking";
export type LanguageProficiency = "basic" | "conversational" | "fluent" | "native";

export type Personal = {
  fullName: string;
  email: string;
  phone: string;
  photo: string | null;
  city: string;
  preferredLocations: string[];
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  dribbbleUrl: string;
  behanceUrl: string;
  otherUrl: string;
};

export type Professional = {
  currentTitle: string;
  employmentStatus: EmploymentStatus | null;
  industry: string;
  jobCategory: string;
  totalExperienceYears: number | null;
  currentCompany: string;
  currentSalary: number | null;
  expectedSalary: number | null;
  noticePeriod: string;
  employmentTypes: JobType[];
};

export type Preferences = {
  targetRoles: string[];
  preferredIndustries: string[];
  preferredCompanies: string[];
  workModes: WorkMode[];
  jobTypes: JobType[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod;
  willingToRelocate: boolean;
  jobSearchStatus: JobSearchStatus | null;
};

export type Education = { qualification: string; institution: string; graduationYear: number | null; grade: string };
export type Certification = { name: string; issuer: string; year: number | null; url: string };
export type Skill = { name: string; level: SkillLevel | null };
export type Entry = {
  title: string;
  company: string;
  location: string;
  /** "YYYY" or "YYYY-MM" */
  startDate: string;
  endDate: string | null;
  current: boolean;
  bullets: string[];
};
export type Project = { name: string; description: string; tech: string[]; url: string };
/** Position of responsibility (club, society, volunteering…). Dates are "YYYY" or "YYYY-MM". */
export type Position = { title: string; organisation: string; startDate: string; endDate: string | null; description: string };
export type Award = { title: string; issuer: string; year: number | null; description: string };
export type Language = { name: string; proficiency: LanguageProficiency | null };

/** Everything the user edits. */
export type ProfileDraft = {
  personal: Personal;
  professional: Professional;
  preferences: Preferences;
  education: Education[];
  certifications: Certification[];
  skills: Skill[];
  experience: Entry[];
  internships: Entry[];
  projects: Project[];
  positions: Position[];
  awards: Award[];
  languages: Language[];
  achievements: string[];
};

export type Onboarding = { completedSteps: StepId[]; currentStep: StepId; completedAt: string | null };

export type Profile = ProfileDraft & { id: string; onboarding: Onboarding; createdAt: string; updatedAt: string };

/** `weight`: percentage points the score rises by once this item is done. */
export type MissingItem = { field: string; label: string; step: StepId; weight: number };
export type Completeness = { score: number; missing: MissingItem[] };

export type ProfileResponse = { profile: Profile; completeness: Completeness };

/** PATCH /api/profile body: any subset; sub-objects merge, lists replace. */
export type ProfileUpdate = {
  personal?: Partial<Omit<Personal, "photo">>;
  professional?: Partial<Professional>;
  preferences?: Partial<Preferences>;
  education?: Education[];
  certifications?: Certification[];
  skills?: Skill[];
  experience?: Entry[];
  internships?: Entry[];
  projects?: Project[];
  positions?: Position[];
  awards?: Award[];
  languages?: Language[];
  achievements?: string[];
  onboarding?: { currentStep?: StepId; completedStep?: StepId; completed?: boolean };
};

/** POST /api/profile/import: suggestions only; nothing is saved until the user accepts them. */
export type ProfileSuggestions = {
  personal: Pick<
    Personal,
    "fullName" | "email" | "phone" | "city" | "linkedinUrl" | "githubUrl" | "portfolioUrl" | "dribbbleUrl" | "behanceUrl"
  >;
  professional: Pick<Professional, "currentTitle" | "currentCompany" | "totalExperienceYears">;
  skills: string[];
  /** endDate is "" (not null) from the API when unknown or current. */
  experience: Entry[];
  internships: Entry[];
  education: Education[];
  projects: Project[];
  certifications: Certification[];
  /** endDate is "" (not null) from the API when unknown or current. */
  positions: Position[];
  awards: Award[];
  languages: Language[];
  achievements: string[];
};

export type ImportResult = {
  suggestions: ProfileSuggestions;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  model: string | null;
};

/** What the Resumes tab needs from GET /api/resumes (owned by the resume builder). */
export type ProfileResumeItem = { id: string; title: string; targetRole?: string; templateId?: string; updatedAt?: string; atsScore?: number };
