import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { VideoResume, VideoResumePatch, VideoUpload } from "../../types/career/videoResume";

export const videoKeys = { all: ["video-resumes"] as const };

export function useVideoResumes() {
  return useQuery({
    queryKey: videoKeys.all,
    queryFn: async () => (await api<{ videos: VideoResume[] }>("/video-resumes")).videos,
  });
}

export function useUploadVideoResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ blob, filename, title, transcript, durationSec }: VideoUpload) => {
      const form = new FormData();
      if (title) form.append("title", title);
      if (transcript) form.append("transcript", transcript);
      if (durationSec) form.append("durationSec", String(durationSec));
      form.append("video", blob, filename);
      return (await api<{ video: VideoResume }>("/video-resumes", { method: "POST", body: form })).video;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: videoKeys.all }),
  });
}

export function useUpdateVideoResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: VideoResumePatch }) =>
      (await api<{ video: VideoResume }>(`/video-resumes/${encodeURIComponent(id)}`, { method: "PATCH", body: patch })).video,
    // isPrimary changes other rows too, so refetch the list.
    onSuccess: () => qc.invalidateQueries({ queryKey: videoKeys.all }),
  });
}

export function useDeleteVideoResume() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/video-resumes/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: videoKeys.all }),
  });
}

export function useVideoFeedback() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ video: VideoResume; source: "gemini" | "mock"; mockReason: string | null }>(`/video-resumes/${encodeURIComponent(id)}/feedback`, {
        method: "POST",
      }),
    onSuccess: ({ video }) => qc.setQueryData<VideoResume[]>(videoKeys.all, (list) => list?.map((v) => (v.id === video.id ? video : v))),
  });
}
