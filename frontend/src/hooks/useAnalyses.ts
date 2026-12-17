import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Analysis, AnalysisStats, AnalysisSummary, AtsReport } from "../types/api";

export const analysisKeys = {
  all: ["analyses"] as const,
  list: () => [...analysisKeys.all, "list"] as const,
  stats: () => [...analysisKeys.all, "stats"] as const,
  detail: (id: string) => [...analysisKeys.all, "detail", id] as const,
  ats: (id: string) => [...analysisKeys.all, "ats", id] as const,
};

export function useAnalyses() {
  return useQuery({
    queryKey: analysisKeys.list(),
    queryFn: async () => (await api<{ analyses: AnalysisSummary[] }>("/analyses")).analyses,
  });
}

export function useAnalysisStats() {
  return useQuery({ queryKey: analysisKeys.stats(), queryFn: () => api<AnalysisStats>("/analyses/stats") });
}

export function useAnalysis(id: string | undefined) {
  return useQuery({
    queryKey: analysisKeys.detail(id ?? ""),
    queryFn: async () => (await api<{ analysis: Analysis }>(`/analyses/${id}`)).analysis,
    enabled: !!id,
  });
}

/** Deterministic ATS format check. The resume never changes for an analysis, so it never goes stale. */
export function useAtsReport(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: analysisKeys.ats(id ?? ""),
    queryFn: async () => (await api<{ report: AtsReport }>(`/analyses/${id}/ats`)).report,
    enabled: !!id && enabled,
    staleTime: Infinity,
  });
}

export function useCreateAnalysis() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { resume: File; jobDescription: string; jobTitle?: string }) => {
      const form = new FormData();
      form.append("resume", input.resume);
      form.append("jobDescription", input.jobDescription);
      if (input.jobTitle) form.append("jobTitle", input.jobTitle);
      return api<{ analysis: Analysis }>("/analyses", { method: "POST", body: form });
    },
    onSuccess: ({ analysis }) => {
      qc.setQueryData(analysisKeys.detail(analysis.id), analysis);
      void qc.invalidateQueries({ queryKey: analysisKeys.list() });
      void qc.invalidateQueries({ queryKey: analysisKeys.stats() });
    },
  });
}

export function useDeleteAnalysis() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/analyses/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: analysisKeys.detail(id) });
      qc.removeQueries({ queryKey: analysisKeys.ats(id) });
      void qc.invalidateQueries({ queryKey: analysisKeys.list() });
      void qc.invalidateQueries({ queryKey: analysisKeys.stats() });
    },
  });
}
