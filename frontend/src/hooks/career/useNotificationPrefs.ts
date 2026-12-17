import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { NotificationPrefsResponse, TestEmailResult } from "../../types/career/notifications";

export const NOTIFICATION_PREFS_KEY = ["notifications", "prefs"] as const;

export function useNotificationPrefs() {
  return useQuery({ queryKey: NOTIFICATION_PREFS_KEY, queryFn: () => api<NotificationPrefsResponse>("/notifications") });
}

/** Optimistic: the switch flips at once and rolls back if the server refuses. */
export function useSetWeeklyEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (weeklyReportEmail: boolean) => api<NotificationPrefsResponse>("/notifications", { method: "PATCH", body: { weeklyReportEmail } }),
    onMutate: async (weeklyReportEmail) => {
      await qc.cancelQueries({ queryKey: NOTIFICATION_PREFS_KEY });
      const previous = qc.getQueryData<NotificationPrefsResponse>(NOTIFICATION_PREFS_KEY);
      if (previous) qc.setQueryData(NOTIFICATION_PREFS_KEY, { ...previous, prefs: { ...previous.prefs, weeklyReportEmail } });
      return { previous };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(NOTIFICATION_PREFS_KEY, ctx.previous);
    },
    onSuccess: (data) => qc.setQueryData(NOTIFICATION_PREFS_KEY, data),
  });
}

export function useSendTestWeeklyEmail() {
  return useMutation({ mutationFn: () => api<TestEmailResult>("/notifications/test-weekly", { method: "POST" }) });
}
