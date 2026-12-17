import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { applicationKeys } from "./useApplications";
import type { ApplicationKit, CompaniesResponse, KitInput, SalaryQuery, SalaryReport } from "../../types/career/kit";

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v?.trim()) p.set(k, v.trim());
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const insightKeys = {
  salary: (q: SalaryQuery) => ["insights", "salary", q] as const,
  companies: (q: string) => ["insights", "companies", q] as const,
};

/** Salary spread for a role/city, computed from listings that disclose pay. Runs once a role is entered. */
export function useSalaryInsights(query: SalaryQuery | null) {
  return useQuery({
    queryKey: insightKeys.salary(query ?? {}),
    queryFn: () => api<SalaryReport>(`/insights/salary${qs({ q: query?.q, city: query?.city, country: query?.country, experience: query?.experience })}`),
    enabled: query !== null,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

/** Companies hiring through their own careers boards, grouped, with openings matching `q` (or the profile). */
export function useCompanies(q: string) {
  return useQuery({
    queryKey: insightKeys.companies(q),
    queryFn: () => api<CompaniesResponse>(`/insights/companies${qs({ q })}`),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

/** One generation the user asked for: a mutation. Refreshes the tracker when the job was saved. */
export function useApplicationKit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: KitInput) => api<ApplicationKit>("/career/kit", { method: "POST", body: input }),
    onSuccess: (kit) => {
      if (kit.tracker?.created) void qc.invalidateQueries({ queryKey: applicationKeys.all });
    },
  });
}
