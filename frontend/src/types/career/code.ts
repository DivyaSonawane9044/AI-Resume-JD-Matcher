/** Mirrors backend data/career/codingProblems.ts and services/career/code.service.ts. */
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

export const PROBLEM_TAGS = ["arrays", "strings", "hashing", "two-pointers", "stack", "recursion", "dp", "sorting", "binary-search"] as const;
export type ProblemTag = (typeof PROBLEM_TAGS)[number];

export const TAG_LABELS: Record<ProblemTag, string> = {
  arrays: "Arrays",
  strings: "Strings",
  hashing: "Hashing",
  "two-pointers": "Two pointers",
  stack: "Stack",
  recursion: "Recursion",
  dp: "Dynamic programming",
  sorting: "Sorting",
  "binary-search": "Binary search",
};

export const CODE_LIMITS = { code: 20_000, snippets: 50, snippetTitle: 80 } as const;

export type ProblemSummary = {
  id: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: ProblemTag[];
  testCount: number;
  solved: boolean;
  attempted: boolean;
};

export type CodeExample = { args: unknown[]; expected: unknown; explanation?: string };

export type ProblemDetail = ProblemSummary & {
  functionName: string;
  signature: string;
  statement: string;
  starterCode: string;
  hint: string;
  examples: CodeExample[];
  hiddenTestCount: number;
};

export type ProblemTests = { slug: string; functionName: string; tests: { args: unknown[]; expected: unknown }[] };

export type SubmissionInput = { slug: string; code: string; passed: number; total: number };
export type SubmissionResponse = {
  submission: { id: string; slug: string; passed: number; total: number; accepted: boolean; createdAt: string };
  accepted: boolean;
  firstSolve: boolean;
};

type PerDifficulty = Record<Difficulty, number> & { total: number };
export type CodeStats = {
  solved: PerDifficulty;
  totals: PerDifficulty;
  attempted: number;
  submissions: number;
  streakDays: number;
  recent: { id: string; slug: string; title: string; difficulty: Difficulty | null; passed: number; total: number; accepted: boolean; createdAt: string }[];
};

export type CodeSnippet = { id: string; title: string; code: string; createdAt: string; updatedAt: string };

export type CodeFeedbackMode = "explain" | "review";
export type CodeFeedback = { summary: string; timeComplexity: string; spaceComplexity: string; tips: string[] };
