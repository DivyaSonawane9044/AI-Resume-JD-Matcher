import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { CalendarEvent, EventInput, EventPlatform } from "../../types/career/events";

export const eventKeys = {
  all: ["events"] as const,
  range: (from: string, to: string) => [...eventKeys.all, "range", from, to] as const,
  discover: () => [...eventKeys.all, "discover"] as const,
};

/** Own + derived (tracker, roadmap) events overlapping [from, to] (ISO strings). */
export function useEvents(from: string, to: string) {
  return useQuery({
    queryKey: eventKeys.range(from, to),
    queryFn: async () => (await api<{ events: CalendarEvent[] }>(`/events?${new URLSearchParams({ from, to })}`)).events,
    placeholderData: (prev) => prev,
  });
}

export function useEventPlatforms() {
  return useQuery({
    queryKey: eventKeys.discover(),
    queryFn: async () => (await api<{ platforms: EventPlatform[] }>("/events/discover")).platforms,
    staleTime: Infinity,
  });
}

export function useSaveEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: EventInput }) =>
      id
        ? api<{ event: CalendarEvent }>(`/events/${id}`, { method: "PATCH", body: input })
        : api<{ event: CalendarEvent }>("/events", { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...eventKeys.all, "range"] }),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/events/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...eventKeys.all, "range"] }),
  });
}
