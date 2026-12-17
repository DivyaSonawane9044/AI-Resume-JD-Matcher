import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { GapsResponse, ImprovedAnalysis, Roadmap, SkillStatus } from "../../types/career/roadmap";

export const roadmapKeys = {
  all: ["roadmap"] as const,
  latest: () => [...roadmapKeys.all, "latest"] as const,
  gaps: (jds: string[] = []) => [...roadmapKeys.all, "gaps", jds] as const,
};

/** Ranked skill gaps. Pass pasted target JDs to include their skills too (POST, no AI). */
export function useSkillGaps(jobDescriptions: string[] = []) {
  return useQuery({
    queryKey: roadmapKeys.gaps(jobDescriptions),
    queryFn: () =>
      jobDescriptions.length
        ? api<GapsResponse>("/roadmap/gaps", { method: "POST", body: { jobDescriptions } })
        : api<GapsResponse>("/roadmap/gaps"),
    placeholderData: (prev) => prev,
  });
}

export function useRoadmap() {
  return useQuery({
    queryKey: roadmapKeys.latest(),
    queryFn: async () => (await api<{ roadmap: Roadmap | null }>("/roadmap")).roadmap,
  });
}

export function useCreateRoadmap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { targetRole: string; skills: string[]; hoursPerWeek: number }) =>
      api<{ roadmap: Roadmap }>("/roadmap", { method: "POST", body: input }),
    onSuccess: ({ roadmap }) => qc.setQueryData(roadmapKeys.latest(), roadmap),
  });
}

export function useUpdateSkillStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name, status }: { name: string; status: SkillStatus }) =>
      api<{ roadmap: Roadmap; wouldImprove: ImprovedAnalysis[] }>(`/roadmap/skills/${encodeURIComponent(name)}`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: ({ roadmap }) => {
      qc.setQueryData(roadmapKeys.latest(), roadmap);
      void qc.invalidateQueries({ queryKey: [...roadmapKeys.all, "gaps"] });
    },
  });
}
