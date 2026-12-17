import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { PlatformsResponse } from "../types/network";

export const platformKeys = { all: ["platforms"] as const };

/**
 * Every platform once (filters and the role/location editor work on the client, so links rebuild
 * instantly). The server's prefill comes from the profile.
 */
export function usePlatforms() {
  return useQuery({ queryKey: platformKeys.all, queryFn: () => api<PlatformsResponse>("/platforms"), staleTime: 5 * 60_000 });
}

export type LogApplicationInput = { title: string; company: string; platform: string };

/** Tracks an application the user made on another site, in the Application tracker (POST /api/applications). */
export function useLogApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LogApplicationInput) =>
      api<{ application: { id: string } }>("/applications", { method: "POST", body: { ...input, stage: "applied" } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["applications"] }),
  });
}
