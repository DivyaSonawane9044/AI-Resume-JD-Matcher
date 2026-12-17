import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { jobsApiQuery } from "../lib/jobsFilters";
import type { Job, JobDetailResponse, JobFacets, JobFilters, JobListResponse, SavedSearch } from "../types/jobs";

export const jobKeys = {
  all: ["jobs"] as const,
  list: (filters: JobFilters, page: number) => [...jobKeys.all, "list", filters, page] as const,
  facets: () => [...jobKeys.all, "facets"] as const,
  detail: (id: string) => [...jobKeys.all, "detail", id] as const,
  searches: () => [...jobKeys.all, "searches"] as const,
};

export const JOBS_PAGE_SIZE = 20;

export function useJobs(filters: JobFilters, page: number) {
  return useQuery({
    queryKey: jobKeys.list(filters, page),
    queryFn: () => api<JobListResponse>(`/jobs?${jobsApiQuery(filters, page, JOBS_PAGE_SIZE)}`),
    placeholderData: keepPreviousData, // no flash of skeletons when paging or filtering
    staleTime: 60_000,
  });
}

export function useJobFacets() {
  return useQuery({ queryKey: jobKeys.facets(), queryFn: () => api<JobFacets>("/jobs/facets"), staleTime: 5 * 60_000 });
}

export function useJob(id: string | undefined) {
  return useQuery({
    queryKey: jobKeys.detail(id ?? ""),
    queryFn: () => api<JobDetailResponse>(`/jobs/${id}`),
    enabled: !!id,
  });
}

export function useSavedSearches() {
  return useQuery({ queryKey: jobKeys.searches(), queryFn: async () => (await api<{ searches: SavedSearch[] }>("/jobs/searches")).searches });
}

export function useCreateSavedSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; filters: JobFilters }) => api<{ search: SavedSearch }>("/jobs/searches", { method: "POST", body: input }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: jobKeys.searches() }),
  });
}

export function useDeleteSavedSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/jobs/searches/${id}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: jobKeys.searches() }),
  });
}

/* ── Saving a job goes to the application tracker (POST /api/applications, owned by the career feature). ── */

type SavedApplication = { id: string; jobId: string | null };
export const savedJobsKey = ["applications", "saved-job-ids"] as const;

/** Ids of jobs already saved. If the tracker isn't available, this is just empty. */
export function useSavedJobIds() {
  return useQuery({
    queryKey: savedJobsKey,
    queryFn: async () => {
      const res = await api<{ applications?: SavedApplication[] }>("/applications?stage=saved");
      return new Set((res.applications ?? []).map((a) => a.jobId).filter((x): x is string => !!x));
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useSaveJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (job: Pick<Job, "id" | "title" | "company" | "location" | "originalUrl" | "source" | "sourceName" | "salary">) =>
      api<unknown>("/applications", {
        method: "POST",
        body: {
          jobId: job.id,
          title: job.title.slice(0, 160),
          company: job.company.name.slice(0, 120),
          location: job.location.slice(0, 120),
          jobUrl: job.originalUrl,
          source: job.source,
          platform: job.sourceName,
          // Only a stated annual salary carries over (the tracker stores yearly figures).
          ...(job.salary.disclosed && job.salary.period === "year" && job.salary.currency
            ? { salary: { min: job.salary.min, max: job.salary.max, currency: job.salary.currency } }
            : {}),
        },
      }),
    onSuccess: (_d, job) => {
      qc.setQueryData<Set<string>>(savedJobsKey, (prev) => new Set([...(prev ?? []), job.id]));
      void qc.invalidateQueries({ queryKey: ["applications"] });
    },
  });
}
