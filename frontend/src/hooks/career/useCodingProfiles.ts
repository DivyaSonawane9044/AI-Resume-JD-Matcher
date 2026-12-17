import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { CodingHandles, CodingProfileResponse, CodingStatsResponse } from "../../types/career/codingProfiles";

export const codingProfileKeys = {
  handles: ["coding-profiles", "handles"] as const,
  stats: ["coding-profiles", "stats"] as const,
};

export function useCodingProfile() {
  return useQuery({ queryKey: codingProfileKeys.handles, queryFn: () => api<CodingProfileResponse>("/coding-profiles") });
}

/** Public stats, cached for 6 hours on the server, so a long staleTime here too. */
export function useCodingStats(enabled = true) {
  return useQuery({
    queryKey: codingProfileKeys.stats,
    queryFn: () => api<CodingStatsResponse>("/coding-profiles/stats"),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useSaveCodingProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (handles: Partial<CodingHandles>) => api<CodingProfileResponse>("/coding-profiles", { method: "PUT", body: handles }),
    onSuccess: (data) => {
      qc.setQueryData(codingProfileKeys.handles, data);
      void qc.invalidateQueries({ queryKey: codingProfileKeys.stats });
    },
  });
}
