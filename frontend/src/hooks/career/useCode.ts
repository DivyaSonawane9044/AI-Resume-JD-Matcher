import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { AiResponse } from "../../types/career/writing";
import type {
  CodeFeedback,
  CodeFeedbackMode,
  CodeSnippet,
  CodeStats,
  ProblemDetail,
  ProblemSummary,
  ProblemTests,
  SubmissionInput,
  SubmissionResponse,
} from "../../types/career/code";

export const codeKeys = {
  all: ["code"] as const,
  problems: ["code", "problems"] as const,
  problem: (slug: string) => ["code", "problem", slug] as const,
  stats: ["code", "stats"] as const,
  snippets: ["code", "snippets"] as const,
};

export function useProblems() {
  return useQuery({ queryKey: codeKeys.problems, queryFn: async () => (await api<{ problems: ProblemSummary[] }>("/code/problems")).problems });
}

export function useProblem(slug: string) {
  return useQuery({
    queryKey: codeKeys.problem(slug),
    queryFn: async () => (await api<{ problem: ProblemDetail }>(`/code/problems/${encodeURIComponent(slug)}`)).problem,
    retry: false,
  });
}

/** Every test (examples + hidden), fetched fresh on each Submit. */
export const fetchProblemTests = (slug: string) => api<ProblemTests>(`/code/problems/${encodeURIComponent(slug)}/tests`);

export function useCodeStats() {
  return useQuery({
    queryKey: codeKeys.stats,
    queryFn: () => api<CodeStats>(`/code/stats?tzOffset=${new Date().getTimezoneOffset()}`),
  });
}

export function useRecordSubmission() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmissionInput) => api<SubmissionResponse>("/code/submissions", { method: "POST", body }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: codeKeys.problems });
      void qc.invalidateQueries({ queryKey: codeKeys.problem(vars.slug) });
      void qc.invalidateQueries({ queryKey: codeKeys.stats });
    },
  });
}

export function useCodeFeedback() {
  return useMutation({
    mutationFn: (body: { mode: CodeFeedbackMode; code: string; slug?: string }) => api<AiResponse<CodeFeedback>>("/code/explain", { method: "POST", body }),
  });
}

// ------------------------------------------------------------------ Code Lab snippets

export function useSnippets() {
  return useQuery({ queryKey: codeKeys.snippets, queryFn: () => api<{ snippets: CodeSnippet[]; limit: number }>("/code/snippets") });
}

export function useCreateSnippet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { title: string; code: string }) => (await api<{ snippet: CodeSnippet }>("/code/snippets", { method: "POST", body })).snippet,
    onSuccess: () => void qc.invalidateQueries({ queryKey: codeKeys.snippets }),
  });
}

export function useUpdateSnippet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; title?: string; code?: string }) =>
      (await api<{ snippet: CodeSnippet }>(`/code/snippets/${encodeURIComponent(id)}`, { method: "PATCH", body })).snippet,
    onSuccess: () => void qc.invalidateQueries({ queryKey: codeKeys.snippets }),
  });
}

export function useDeleteSnippet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/code/snippets/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: codeKeys.snippets }),
  });
}
