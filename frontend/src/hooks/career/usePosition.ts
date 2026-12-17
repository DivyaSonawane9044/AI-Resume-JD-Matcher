import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { PositionReport, RoleOption } from "../../types/career/position";

export const positionKeys = {
  all: ["position"] as const,
  latest: () => [...positionKeys.all, "latest"] as const,
  roles: () => [...positionKeys.all, "roles"] as const,
};

export function useLatestPosition() {
  return useQuery({
    queryKey: positionKeys.latest(),
    queryFn: async () => (await api<{ report: PositionReport | null }>("/position/latest")).report,
  });
}

export function useRoleOptions() {
  return useQuery({
    queryKey: positionKeys.roles(),
    queryFn: async () => (await api<{ roles: RoleOption[] }>("/position/roles")).roles,
    staleTime: Infinity,
  });
}

export function useRunPosition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (targetRoles: string[]) =>
      api<{ report: PositionReport }>("/position", { method: "POST", body: targetRoles.length ? { targetRoles } : {} }),
    onSuccess: ({ report }) => qc.setQueryData(positionKeys.latest(), report),
  });
}
