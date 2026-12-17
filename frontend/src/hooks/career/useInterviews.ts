import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { CreateInterviewInput, InterviewAnswer, InterviewSession, InterviewSummary } from "../../types/career/interview";

export const interviewKeys = {
  all: ["interviews"] as const,
  list: () => [...interviewKeys.all, "list"] as const,
  detail: (id: string) => [...interviewKeys.all, "detail", id] as const,
};

export function useInterviews() {
  return useQuery({
    queryKey: interviewKeys.list(),
    queryFn: async () => (await api<{ sessions: InterviewSummary[] }>("/interviews")).sessions,
  });
}

export function useInterview(id: string | undefined) {
  return useQuery({
    queryKey: interviewKeys.detail(id ?? ""),
    queryFn: async () => (await api<{ session: InterviewSession }>(`/interviews/${id}`)).session,
    enabled: !!id,
  });
}

export function useCreateInterview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInterviewInput) => api<{ session: InterviewSession }>("/interviews", { method: "POST", body: input }),
    onSuccess: ({ session }) => {
      qc.setQueryData(interviewKeys.detail(session.id), session);
      void qc.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
}

export function useAnswerQuestion(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { questionId: string; answer: string }) =>
      api<{ session: InterviewSession; answer: InterviewAnswer }>(`/interviews/${sessionId}/answers`, { method: "POST", body: input }),
    onSuccess: ({ session }) => {
      qc.setQueryData(interviewKeys.detail(session.id), session);
      void qc.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
}

export function useCompleteInterview(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ session: InterviewSession }>(`/interviews/${sessionId}/complete`, { method: "PATCH" }),
    onSuccess: ({ session }) => {
      qc.setQueryData(interviewKeys.detail(session.id), session);
      void qc.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
}

export function useDeleteInterview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/interviews/${id}`, { method: "DELETE" }),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: interviewKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: interviewKeys.list() });
    },
  });
}
