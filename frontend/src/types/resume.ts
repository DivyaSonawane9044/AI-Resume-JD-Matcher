import type { MockReason } from "./api";

/** Mirrors backend/src/schemas/resume.schema.ts. */
export const SECTION_TYPES = [
  "header",
  "headline",
  "summary",
  "experience",
  "internships",
  "skills",
  "education",
  "projects",
  "certifications",
  "achievements",
  "languages",
  "publications",
  "volunteer",
  "awards",
  "custom",
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export type EntryType = Exclude<SectionType, "header" | "headline" | "summary" | "skills">;

export const FONT_FAMILIES = ["inter", "helvetica", "calibri", "georgia", "garamond", "times", "verdana", "trebuchet"] as const;
export type FontFamily = (typeof FONT_FAMILIES)[number];
export type Spacing = "compact" | "normal" | "relaxed";
export type PageMode = "one" | "multi";
export type PaperSize = "a4" | "letter";
export type PhotoShape = "circle" | "square";
export type CreatedFrom = "blank" | "profile" | "upload" | "ai" | "copy" | "tailored";

export type HeaderItem = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
};
export type TextItem = { id: string; text: string };
export type SkillGroup = { id: string; label: string; skills: string[] };
export type EntryItem = {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  /** "YYYY" or "YYYY-MM" */
  startDate: string;
  endDate: string;
  current: boolean;
  url: string;
  description: string;
  bullets: string[];
  tags: string[];
};

type Base = { id: string; title: string; visible: boolean };
export type HeaderSection = Base & { type: "header"; items: HeaderItem[] };
export type TextSection = Base & { type: "headline" | "summary"; items: TextItem[] };
export type SkillsSection = Base & { type: "skills"; items: SkillGroup[] };
export type EntrySection = Base & { type: EntryType; items: EntryItem[] };
export type ResumeSection = HeaderSection | TextSection | SkillsSection | EntrySection;

export type ResumeTheme = {
  accent: string;
  font: FontFamily;
  /** 0.85 – 1.15 */
  fontScale: number;
  spacing: Spacing;
  pageMode: PageMode;
  paperSize: PaperSize;
};
export type ResumePhoto = { show: boolean; shape: PhotoShape };

export type Resume = {
  id: string;
  title: string;
  targetRole: string;
  templateId: string;
  theme: ResumeTheme;
  photo: ResumePhoto;
  sections: ResumeSection[];
  parentId: string | null;
  rootId: string | null;
  versionLabel: string;
  jobId: string | null;
  jobTitle: string | null;
  createdFrom: CreatedFrom;
  analysisIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type ResumeAnalysisRun = { id: string; jobTitle: string; company: string; score: number; createdAt: string };
export type ResumeListItem = Resume & { atsScore: number; analyses: ResumeAnalysisRun[] };

/** The editable part of a resume (what autosave PATCHes). */
export type ResumeDraft = Pick<Resume, "title" | "targetRole" | "versionLabel" | "templateId" | "theme" | "photo" | "sections">;

export type CreateMode = "blank" | "profile" | "upload";

export type SuggestTarget = "summary" | "experience" | "project" | "achievement" | "skills";
export type SuggestRequest = { section: SuggestTarget; sectionId?: string; itemIndex?: number };

export type Suggestion = {
  id: string;
  text: string;
  original: string;
  group?: "technical" | "soft";
  needsReview: boolean;
  reviewNotes: string[];
};

export type SuggestResponse = {
  target: SuggestTarget;
  sectionId: string;
  itemIndex: number | null;
  suggestions: Suggestion[];
  source: "gemini" | "mock";
  mockReason?: MockReason;
  model?: string;
};

/* ─── Tailor to a job ─────────────────────────────────────────────────────── */

export type TailorJobInput = { jobId?: string; jobDescription?: string; jobTitle?: string; company?: string };
export type TailorTerm = { term: string; importance: "required" | "preferred" };
export type TailorChangeKind = "summary" | "bullet" | "description" | "skills";
export type TailorChange = {
  id: string;
  kind: TailorChangeKind;
  sectionId: string;
  itemIndex: number | null;
  bulletIndex: number | null;
  original: string;
  improved: string;
  reason: string;
  needsReview: boolean;
  reviewNotes: string[];
  skillGroups?: SkillGroup[];
};
export type TailorRelevantItem = { sectionId: string; sectionType: string; itemIndex: number; title: string; score: number; matchedTerms: string[] };
export type TailorScores = { ats: number; keywordCoverage: number };
export type TailorResumeData = Pick<Resume, "title" | "targetRole" | "templateId" | "theme" | "photo" | "sections">;

export type TailorPreview = {
  resumeId: string;
  jobId: string | null;
  job: { title: string; company: string };
  original: TailorResumeData;
  tailored: TailorResumeData;
  changes: TailorChange[];
  skills: { matched: TailorTerm[]; addedFromProfile: TailorTerm[]; missing: TailorTerm[] };
  relevantItems: TailorRelevantItem[];
  scores: { before: TailorScores; after: TailorScores };
} & ({ source: "gemini"; model: string; cached: boolean } | { source: "mock"; mockReason: MockReason });

export type TailorApplyRequest = TailorJobInput & { acceptedChangeIds: string[]; edits: Record<string, string> };
export type TailorApplyResult = {
  resume: Resume;
  appliedChangeIds: string[];
  before: { analysisId: string; score: number };
  after: { analysisId: string; score: number };
  scores: { before: TailorScores; after: TailorScores };
};

/** A saved job from the application tracker (GET /applications?stage=saved). */
export type SavedJob = { id: string; jobId: string | null; title: string; company: string };
