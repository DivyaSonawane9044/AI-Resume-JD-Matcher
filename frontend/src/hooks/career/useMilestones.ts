import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { MilestonesReport } from "../../types/career/milestones";

export const milestoneKeys = { all: ["milestones"] as const };

export function useMilestones() {
  return useQuery({ queryKey: milestoneKeys.all, queryFn: () => api<MilestonesReport>("/milestones") });
}
