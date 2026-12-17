import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type {
  BookingStatus,
  MentorBooking,
  MentorDirectory,
  MentorFilters,
  MentorProfileInput,
  MyBookings,
  MyMentorProfileResponse,
  PublicMentor,
} from "../../types/career/mentors";

export const mentorKeys = {
  all: ["mentors"] as const,
  list: (f: MentorFilters) => [...mentorKeys.all, "list", f] as const,
  detail: (id: string) => [...mentorKeys.all, "detail", id] as const,
  me: () => [...mentorKeys.all, "me"] as const,
  bookings: () => [...mentorKeys.all, "bookings"] as const,
};

export function useMentorDirectory(f: MentorFilters) {
  return useQuery({
    queryKey: mentorKeys.list(f),
    queryFn: () => {
      const qs = new URLSearchParams();
      if (f.expertise) qs.set("expertise", f.expertise);
      if (f.language) qs.set("language", f.language);
      if (f.q.trim()) qs.set("q", f.q.trim());
      const s = qs.toString();
      return api<MentorDirectory>(`/mentors${s ? `?${s}` : ""}`);
    },
    placeholderData: (prev) => prev,
  });
}

export function useMentor(userId: string) {
  return useQuery({
    queryKey: mentorKeys.detail(userId),
    queryFn: async () => (await api<{ mentor: PublicMentor }>(`/mentors/${userId}`)).mentor,
  });
}

export function useMyMentorProfile() {
  return useQuery({ queryKey: mentorKeys.me(), queryFn: () => api<MyMentorProfileResponse>("/mentors/me/profile") });
}

export function useSaveMentorProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MentorProfileInput) => api<MyMentorProfileResponse>("/mentors/me/profile", { method: "PUT", body: input }),
    onSuccess: (data) => {
      qc.setQueryData(mentorKeys.me(), data);
      void qc.invalidateQueries({ queryKey: [...mentorKeys.all, "list"] });
    },
  });
}

export function useMyBookings() {
  return useQuery({ queryKey: mentorKeys.bookings(), queryFn: () => api<MyBookings>("/mentors/me/bookings") });
}

export function useBookSlot(mentorUserId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { slotStart: string; topic: string; message: string }) =>
      api<{ booking: MentorBooking }>(`/mentors/${mentorUserId}/book`, { method: "POST", body: input }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: mentorKeys.detail(mentorUserId) });
      void qc.invalidateQueries({ queryKey: mentorKeys.bookings() });
      void qc.invalidateQueries({ queryKey: [...mentorKeys.all, "list"] });
    },
  });
}

export function useUpdateBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status?: BookingStatus; mentorNote?: string }) =>
      api<{ booking: MentorBooking }>(`/mentors/bookings/${id}`, { method: "PATCH", body }),
    onSettled: () => void qc.invalidateQueries({ queryKey: mentorKeys.all }),
  });
}
