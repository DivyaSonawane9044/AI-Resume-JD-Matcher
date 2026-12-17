import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { Completeness, ImportResult, ProfileResponse, ProfileResumeItem, ProfileUpdate } from "../types/profile";

export const profileKeys = {
  all: ["profile"] as const,
  detail: () => [...profileKeys.all, "detail"] as const,
  skills: (q: string) => [...profileKeys.all, "skill-suggestions", q] as const,
  resumes: () => [...profileKeys.all, "resumes"] as const,
};

/** The user's profile plus its completeness. Created on the server on first request. */
export function useProfile() {
  return useQuery({ queryKey: profileKeys.detail(), queryFn: () => api<ProfileResponse>("/profile") });
}

function useProfileMutation<TVars>(mutationFn: (vars: TVars) => Promise<ProfileResponse>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => qc.setQueryData(profileKeys.detail(), data),
  });
}

export const useUpdateProfile = () =>
  useProfileMutation((update: ProfileUpdate) => api<ProfileResponse>("/profile", { method: "PATCH", body: update }));

export const useUploadPhoto = () =>
  useProfileMutation((photo: Blob) => {
    const form = new FormData();
    form.append("photo", photo, "photo.jpg");
    return api<ProfileResponse>("/profile/photo", { method: "POST", body: form });
  });

export const useDeletePhoto = () => useProfileMutation(() => api<ProfileResponse>("/profile/photo", { method: "DELETE" }));

/** Uploads a resume and returns suggestions. Saves nothing: the review screen decides what to keep. */
export function useImportResume() {
  return useMutation({
    mutationFn: (resume: File) => {
      const form = new FormData();
      form.append("resume", resume);
      return api<ImportResult>("/profile/import", { method: "POST", body: form });
    },
  });
}

export function useCompleteness() {
  return useQuery({
    queryKey: [...profileKeys.all, "completeness"],
    queryFn: async () => (await api<{ completeness: Completeness }>("/profile/completeness")).completeness,
  });
}

/** Known skills matching `query` (debounced 200ms). Keeps the last list while the next one loads. */
export function useSkillSuggestions(query: string) {
  const [debounced, setDebounced] = useState(query.trim());
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 200);
    return () => window.clearTimeout(t);
  }, [query]);

  return useQuery({
    queryKey: profileKeys.skills(debounced.toLowerCase()),
    queryFn: async () =>
      (await api<{ suggestions: string[] }>(`/profile/skill-suggestions?q=${encodeURIComponent(debounced)}`)).suggestions,
    staleTime: Infinity, // the skill list only changes with a deploy
    placeholderData: keepPreviousData,
  });
}

type RawResume = { id?: string; _id?: string; title?: string; name?: string; targetRole?: string; templateId?: string; updatedAt?: string; atsScore?: number };

/**
 * The user's resumes for the profile's Resumes tab. Resolves to `null` when the resumes API
 * isn't available (404), so the tab can offer "Create your first resume" instead of an error.
 */
export function useProfileResumes(enabled = true) {
  return useQuery({
    queryKey: profileKeys.resumes(),
    enabled,
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
    queryFn: async (): Promise<ProfileResumeItem[] | null> => {
      try {
        const data = await api<{ resumes?: RawResume[] } | RawResume[]>("/resumes");
        const list = Array.isArray(data) ? data : (data.resumes ?? []);
        return list
          .map((r) => ({
            id: String(r.id ?? r._id ?? ""),
            title: r.title || r.name || "Untitled resume",
            targetRole: r.targetRole,
            templateId: r.templateId,
            updatedAt: r.updatedAt,
            atsScore: typeof r.atsScore === "number" ? r.atsScore : undefined,
          }))
          .filter((r) => r.id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });
}
