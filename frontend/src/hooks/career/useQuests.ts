import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type {
  PersonalityItem,
  PersonalityResult,
  QuestStats,
  QuizAttempt,
  QuizHistoryItem,
  Scorecard,
  StartQuestInput,
} from "../../types/career/quests";

export const questKeys = {
  all: ["quests"] as const,
  stats: () => [...questKeys.all, "stats"] as const,
  history: () => [...questKeys.all, "history"] as const,
  attempt: (id: string) => [...questKeys.all, "attempt", id] as const,
};
export const personalityKeys = {
  items: ["personality", "items"] as const,
  latest: ["personality", "latest"] as const,
};
export const scorecardKey = ["scorecard"] as const;

export function useQuestStats() {
  return useQuery({ queryKey: questKeys.stats(), queryFn: () => api<QuestStats>("/quests/stats") });
}

export function useQuestHistory() {
  return useQuery({
    queryKey: questKeys.history(),
    queryFn: async () => (await api<{ attempts: QuizHistoryItem[] }>("/quests/history")).attempts,
  });
}

export function useQuizAttempt(id: string | undefined) {
  return useQuery({
    queryKey: questKeys.attempt(id ?? ""),
    queryFn: async () => (await api<{ attempt: QuizAttempt }>(`/quests/${id}`)).attempt,
    enabled: !!id,
    // The timer is driven locally from remainingSec at load; refetching would reset it mid-quiz.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

export function useStartQuest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: StartQuestInput) =>
      api<{ attempt: QuizAttempt; attemptId: string; timeLimitSec: number }>("/quests/start", { method: "POST", body: input }),
    onSuccess: ({ attempt }) => {
      qc.setQueryData(questKeys.attempt(attempt.id), attempt);
      void qc.invalidateQueries({ queryKey: questKeys.history() });
    },
  });
}

export function useSubmitQuest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { responses: { questionId: string; choiceIndex: number | null }[]; durationSec: number }) =>
      api<{ attempt: QuizAttempt }>(`/quests/${id}/submit`, { method: "POST", body: input }),
    onSuccess: ({ attempt }) => {
      qc.setQueryData(questKeys.attempt(attempt.id), attempt);
      void qc.invalidateQueries({ queryKey: questKeys.history() });
      void qc.invalidateQueries({ queryKey: questKeys.stats() });
      void qc.invalidateQueries({ queryKey: scorecardKey });
    },
  });
}

export function usePersonalityItems() {
  return useQuery({
    queryKey: personalityKeys.items,
    queryFn: async () => (await api<{ items: PersonalityItem[] }>("/personality/items")).items,
    staleTime: Infinity,
  });
}

export function usePersonalityLatest() {
  return useQuery({
    queryKey: personalityKeys.latest,
    queryFn: async () => (await api<{ result: PersonalityResult | null }>("/personality/latest")).result,
  });
}

export function useSubmitPersonality() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answers: { itemId: string; value: number }[]) =>
      api<{ result: PersonalityResult }>("/personality/submit", { method: "POST", body: { answers } }),
    onSuccess: ({ result }) => {
      qc.setQueryData(personalityKeys.latest, result);
      void qc.invalidateQueries({ queryKey: scorecardKey });
    },
  });
}

export function useScorecard() {
  return useQuery({
    queryKey: scorecardKey,
    queryFn: async () => (await api<{ scorecard: Scorecard }>("/scorecard")).scorecard,
  });
}
