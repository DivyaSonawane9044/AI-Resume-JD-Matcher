import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, API_BASE, ApiError } from "../lib/api";
import { analysisKeys } from "./useAnalyses";
import type { Analysis, AtsReport } from "../types/api";
import type { CreateMode, Resume, ResumeDraft, ResumeListItem, SavedJob, SuggestRequest, SuggestResponse, TailorApplyRequest, TailorApplyResult, TailorJobInput, TailorPreview } from "../types/resume";

export const resumeKeys = {
  all: ["resumes"] as const,
  list: () => [...resumeKeys.all, "list"] as const,
  detail: (id: string) => [...resumeKeys.all, "detail", id] as const,
  ats: (id: string) => [...resumeKeys.all, "ats", id] as const,
};

export function useResumes() {
  return useQuery({
    queryKey: resumeKeys.list(),
    queryFn: async () => (await api<{ resumes: ResumeListItem[] }>("/resumes")).resumes,
  });
}

export function useResume(id: string | undefined) {
  return useQuery({
    queryKey: resumeKeys.detail(id ?? ""),
    queryFn: async () => (await api<{ resume: Resume }>(`/resumes/${id}`)).resume,
    enabled: !!id,
    // The builder owns the draft once loaded; background refetches would fight with typing.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export type CreateResumeInput = { mode: CreateMode; templateId?: string; title?: string; targetRole?: string; file?: File };

export function useCreateResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, ...input }: CreateResumeInput) => {
      if (input.mode === "upload") {
        if (!file) throw new ApiError(400, "BAD_REQUEST", "Choose a PDF or DOCX resume first.");
        const form = new FormData();
        form.append("mode", "upload");
        if (input.templateId) form.append("templateId", input.templateId);
        form.append("resume", file);
        return api<{ resume: Resume }>("/resumes", { method: "POST", body: form });
      }
      return api<{ resume: Resume }>("/resumes", { method: "POST", body: input });
    },
    onSuccess: ({ resume }) => {
      qc.setQueryData(resumeKeys.detail(resume.id), resume);
      void qc.invalidateQueries({ queryKey: resumeKeys.list() });
    },
  });
}

/** PATCH used by autosave. Updates the detail cache without triggering a refetch. */
export function useSaveResume(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (draft: Partial<ResumeDraft>) => api<{ resume: Resume }>(`/resumes/${id}`, { method: "PATCH", body: draft }),
    onSuccess: ({ resume }) => {
      qc.setQueryData(resumeKeys.detail(id), resume);
      void qc.invalidateQueries({ queryKey: resumeKeys.list(), refetchType: "none" });
      qc.removeQueries({ queryKey: resumeKeys.ats(id) });
    },
  });
}

export function useDeleteResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/resumes/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.setQueryData<ResumeListItem[]>(resumeKeys.list(), (list) => list?.filter((r) => r.id !== id));
      qc.removeQueries({ queryKey: resumeKeys.detail(id) });
    },
  });
}

export function useDuplicateResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ resume: Resume }>(`/resumes/${id}/duplicate`, { method: "POST" }),
    onSuccess: ({ resume }) => {
      qc.setQueryData(resumeKeys.detail(resume.id), resume);
      void qc.invalidateQueries({ queryKey: resumeKeys.list() });
    },
  });
}

/** ATS checklist for the saved resume. Disabled until asked for. */
export function useResumeAts(id: string, enabled: boolean) {
  return useQuery({
    queryKey: resumeKeys.ats(id),
    queryFn: () => api<{ report: AtsReport; words: number }>(`/resumes/${id}/ats`),
    enabled,
    staleTime: Infinity,
  });
}

export function useAnalyzeResume(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { jobDescription: string; jobTitle?: string }) => api<{ analysis: Analysis }>(`/resumes/${id}/analyze`, { method: "POST", body: input }),
    onSuccess: ({ analysis }) => {
      qc.setQueryData(analysisKeys.detail(analysis.id), analysis);
      void qc.invalidateQueries({ queryKey: analysisKeys.all });
      void qc.invalidateQueries({ queryKey: resumeKeys.list() });
    },
  });
}

export function useResumeSuggest(id: string) {
  return useMutation({
    mutationFn: (req: SuggestRequest) => api<SuggestResponse>(`/resumes/${id}/ai/suggest`, { method: "POST", body: req }),
  });
}

/** Downloads the DOCX export through the same-origin API (the auth cookie goes along). */
export async function downloadResumeDocx(id: string, title: string) {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/resumes/${id}/docx`, { credentials: "include" });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { code: string; message: string } } | null;
    throw new ApiError(res.status, body?.error?.code ?? "HTTP_ERROR", body?.error?.message ?? `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "resume"}.docx`;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ─── Tailor to a job ─────────────────────────────────────────────────────── */

/** A preview of the resume tailored to a job. Nothing is saved. */
export function useTailorPreview(id: string) {
  return useMutation({
    mutationFn: (job: TailorJobInput) => api<TailorPreview>(`/resumes/${id}/tailor`, { method: "POST", body: job }),
  });
}

/** Saves the accepted changes as a new version and analyses before/after. */
export function useTailorApply(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: TailorApplyRequest) => api<TailorApplyResult>(`/resumes/${id}/tailor/apply`, { method: "POST", body: req }),
    onSuccess: ({ resume }) => {
      qc.setQueryData(resumeKeys.detail(resume.id), resume);
      void qc.invalidateQueries({ queryKey: resumeKeys.list() });
      void qc.invalidateQueries({ queryKey: analysisKeys.all });
    },
  });
}

/** Jobs saved in the application tracker. Empty (not an error) if the tracker isn't available. */
export function useSavedJobs() {
  return useQuery({
    queryKey: ["applications", "saved", "tailor"] as const,
    queryFn: async (): Promise<SavedJob[]> => {
      try {
        const { applications } = await api<{ applications: SavedJob[] }>("/applications?stage=saved");
        return applications.map(({ id, jobId, title, company }) => ({ id, jobId, title, company }));
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return [];
        throw err;
      }
    },
    retry: false,
  });
}
