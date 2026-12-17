import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { User } from "../types/api";

export const ME_KEY = ["me"] as const;

/** Current user, or null when logged out. Never throws for a plain 401. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return (await api<{ user: User }>("/auth/me")).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });
}

function useAuthMutation<TVars>(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TVars) => api<{ user: User }>(path, { method: "POST", body }),
    onSuccess: ({ user }) => {
      qc.clear(); // drop anything cached for a previous user
      qc.setQueryData(ME_KEY, user);
    },
  });
}

export const useLogin = () => useAuthMutation<{ email: string; password: string }>("/auth/login");
export const useSignup = () => useAuthMutation<{ name: string; email: string; password: string }>("/auth/signup");
export const useDemoLogin = () => useAuthMutation<void>("/auth/demo");

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      qc.clear();
      qc.setQueryData(ME_KEY, null);
    },
  });
}

export function useSaveThemePreference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (theme: "light" | "dark") =>
      api<{ user: User }>("/users/me/preferences", { method: "PATCH", body: { theme } }),
    onSuccess: ({ user }) => qc.setQueryData(ME_KEY, user),
  });
}
