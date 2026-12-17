import type { MockReason } from "../api";

export type CoverageStat = { matched: number; total: number; percent: number };
export type EvidenceSource = "profile" | "projects" | "resume";

export type RoleFit = {
  input: string;
  roleId: string | null;
  title: string;
  known: boolean;
  requirementsFrom: "role_profile" | "listings" | null;
  /** Fit estimate 0–100 against the role's common requirements; null for an unknown role. */
  fit: number | null;
  core: CoverageStat;
  niceToHave: CoverageStat;
  experience: {
    years: number | null;
    band: { min: number; max: number } | null;
    status: "unknown" | "below" | "within" | "above";
    score: number | null;
  };
  evidence: { skill: string; matchedAs: string; source: EvidenceSource; kind: "core" | "nice" }[];
  gaps: { skill: string; kind: "core" | "nice"; demand: number | null }[];
  market: { listingCount: number; topSkills: { skill: string; share: number; youHave: boolean }[] } | null;
  responsibilities: string[];
};

export type BestFit = { roleId: string; title: string; fit: number; corePercent: number; matched: number };

export type PositionReport = {
  id: string;
  targetRoles: string[];
  roles: RoleFit[];
  bestFit: BestFit[];
  summary: { text: string; strengths: string[]; nextSteps: string[] };
  source: "gemini" | "mock";
  mockReason: Exclude<MockReason, "sample"> | null;
  createdAt: string;
  note: string;
};

export type RoleOption = { id: string; title: string };
