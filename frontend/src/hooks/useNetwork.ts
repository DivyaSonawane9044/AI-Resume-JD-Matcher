import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type {
  Contact,
  ContactInput,
  DraftRequest,
  DraftResponse,
  NetworkStats,
  Outreach,
  OutreachInput,
  OutreachPatch,
  RemindersResponse,
  StatusChange,
} from "../types/network";

export const networkKeys = {
  all: ["network"] as const,
  contacts: () => [...networkKeys.all, "contacts"] as const,
  contact: (id: string) => [...networkKeys.all, "contact", id] as const,
  outreach: () => [...networkKeys.all, "outreach"] as const,
  reminders: (days: number) => [...networkKeys.all, "reminders", days] as const,
  stats: () => [...networkKeys.all, "stats"] as const,
};

/** Anything that changes contacts or outreach can change reminders, stats and timelines. */
function useInvalidateNetwork() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: networkKeys.all });
}

export function useContacts() {
  return useQuery({ queryKey: networkKeys.contacts(), queryFn: async () => (await api<{ contacts: Contact[] }>("/network/contacts")).contacts });
}

/** One contact plus their outreach (the timeline). */
export function useContactTimeline(id: string | null) {
  return useQuery({
    queryKey: networkKeys.contact(id ?? ""),
    queryFn: () => api<{ contact: Contact; outreach: Outreach[] }>(`/network/contacts/${id}`),
    enabled: !!id,
  });
}

export function useSaveContact() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ContactInput }) =>
      id
        ? api<{ contact: Contact }>(`/network/contacts/${id}`, { method: "PATCH", body: input })
        : api<{ contact: Contact }>("/network/contacts", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
}

export function useDeleteContact() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/network/contacts/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

export function useOutreach() {
  return useQuery({ queryKey: networkKeys.outreach(), queryFn: async () => (await api<{ outreach: Outreach[] }>("/network/outreach")).outreach });
}

export function useCreateOutreach() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: (input: OutreachInput) => api<{ outreach: Outreach }>("/network/outreach", { method: "POST", body: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateOutreach() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OutreachPatch }) =>
      api<{ outreach: Outreach }>(`/network/outreach/${id}`, { method: "PATCH", body: patch }),
    onSuccess: invalidate,
  });
}

export function useDeleteOutreach() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/network/outreach/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}

export function useSetOutreachStatus() {
  const invalidate = useInvalidateNetwork();
  return useMutation({
    mutationFn: ({ id, change }: { id: string; change: StatusChange }) =>
      api<{ outreach: Outreach }>(`/network/outreach/${id}/status`, { method: "POST", body: change }),
    onSuccess: invalidate,
  });
}

/** Follow-ups due today or overdue, plus the next `days` days. "Today" is the user's local day. */
export function useReminders(days = 0) {
  return useQuery({
    queryKey: networkKeys.reminders(days),
    queryFn: () => api<RemindersResponse>(`/network/reminders?days=${days}&tz=${new Date().getTimezoneOffset()}`),
  });
}

export function useNetworkStats() {
  return useQuery({ queryKey: networkKeys.stats(), queryFn: () => api<NetworkStats>("/network/stats") });
}

export function useDraftMessage() {
  return useMutation({ mutationFn: (req: DraftRequest) => api<DraftResponse>("/network/draft", { method: "POST", body: req }) });
}

/** The user's tracked applications, to link a message to one (read from the Application tracker). */
export function useApplicationOptions() {
  return useQuery({
    queryKey: ["applications", "list"],
    queryFn: async () =>
      (await api<{ applications: { id: string; title: string; company: string; stage: string }[] }>("/applications")).applications,
    staleTime: 60_000,
  });
}
