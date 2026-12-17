import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { Application, ApplicationInput, ApplicationPatch, ApplicationStats, WeeklyReport } from "../../types/career/application";

export const applicationKeys = {
  all: ["applications"] as const,
  list: () => [...applicationKeys.all, "list"] as const,
  stats: () => [...applicationKeys.all, "stats"] as const,
  weekly: () => [...applicationKeys.all, "weekly"] as const,
};

/** Every non-archived application. Search and stage filtering happen on the client so drags stay instant. */
export function useApplications() {
  return useQuery({
    queryKey: applicationKeys.list(),
    queryFn: async () => (await api<{ applications: Application[] }>("/applications")).applications,
  });
}

export function useApplicationStats(enabled = true) {
  return useQuery({ queryKey: applicationKeys.stats(), queryFn: () => api<ApplicationStats>("/applications/stats"), enabled });
}

export function useWeeklyReport() {
  return useQuery({
    queryKey: applicationKeys.weekly(),
    queryFn: async () => (await api<{ report: WeeklyReport }>("/applications/report/weekly")).report,
  });
}

/** Stats and the weekly report are derived from the list, so they refresh whenever it changes. */
function useInvalidateDerived() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: applicationKeys.stats() });
    void qc.invalidateQueries({ queryKey: applicationKeys.weekly() });
  };
}

export function useCreateApplication() {
  const qc = useQueryClient();
  const invalidateDerived = useInvalidateDerived();
  return useMutation({
    mutationFn: (input: ApplicationInput) => api<{ application: Application }>("/applications", { method: "POST", body: input }),
    onSuccess: ({ application }) => {
      qc.setQueryData<Application[]>(applicationKeys.list(), (old) =>
        old ? [application, ...old.filter((a) => a.id !== application.id)] : old,
      );
      void qc.invalidateQueries({ queryKey: applicationKeys.list() });
      invalidateDerived();
    },
  });
}

/** PATCH with an optimistic update, so a card lands in its new column before the server answers. */
export function useUpdateApplication() {
  const qc = useQueryClient();
  const invalidateDerived = useInvalidateDerived();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ApplicationPatch }) =>
      api<{ application: Application }>(`/applications/${id}`, { method: "PATCH", body: patch }),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: applicationKeys.list() });
      const previous = qc.getQueryData<Application[]>(applicationKeys.list());
      if (previous) {
        const now = new Date().toISOString();
        qc.setQueryData<Application[]>(
          applicationKeys.list(),
          previous.map((a) => {
            if (a.id !== id) return a;
            const next = { ...a, ...patch, salary: { ...a.salary, ...patch.salary } } as Application;
            if (patch.stage && patch.stage !== a.stage) next.stageChangedAt = now;
            return next;
          }),
        );
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(applicationKeys.list(), ctx.previous);
    },
    onSuccess: ({ application }) => {
      qc.setQueryData<Application[]>(applicationKeys.list(), (old) => old?.map((a) => (a.id === application.id ? application : a)));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: applicationKeys.list() });
      invalidateDerived();
    },
  });
}

export function useDeleteApplication() {
  const qc = useQueryClient();
  const invalidateDerived = useInvalidateDerived();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/applications/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.setQueryData<Application[]>(applicationKeys.list(), (old) => old?.filter((a) => a.id !== id));
      void qc.invalidateQueries({ queryKey: applicationKeys.list() });
      invalidateDerived();
    },
  });
}
