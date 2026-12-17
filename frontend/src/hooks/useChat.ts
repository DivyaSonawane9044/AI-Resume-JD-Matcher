import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, API_BASE, ApiError } from "../lib/api";
import { createSseParser } from "../lib/sse";
import type { ChatMessage, MockReason } from "../types/api";
import type { ChatLanguage } from "../lib/career/chatLanguage";

export const chatKey = (analysisId: string) => ["chat", analysisId] as const;

/**
 * Chat for one analysis. History comes from the server; while a reply streams in,
 * the assistant message is updated in the query cache chunk by chunk.
 */
export function useChat(analysisId: string | undefined, language: ChatLanguage = "en") {
  const qc = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<"idle" | "waiting" | "streaming">("idle");
  const [error, setError] = useState<string | null>(null);
  const [mockReason, setMockReason] = useState<MockReason | null>(null);

  const history = useQuery({
    queryKey: chatKey(analysisId ?? ""),
    queryFn: async () => (await api<{ messages: ChatMessage[] }>(`/chat/${analysisId}`)).messages,
    enabled: !!analysisId,
    staleTime: Infinity,
  });

  // Stop any in-flight stream when the analysis changes or the component unmounts.
  useEffect(() => () => abortRef.current?.abort(), [analysisId]);

  const update = useCallback(
    (fn: (msgs: ChatMessage[]) => ChatMessage[]) => qc.setQueryData<ChatMessage[]>(chatKey(analysisId ?? ""), (old) => fn(old ?? [])),
    [qc, analysisId],
  );

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!analysisId || !message || status !== "idle") return;
      setError(null);
      const now = new Date().toISOString();
      const replyId = `pending-${Date.now()}`;
      update((m) => [
        ...m,
        { id: `local-${Date.now()}`, role: "user", content: message, source: null, createdAt: now },
        { id: replyId, role: "assistant", content: "", source: null, createdAt: now, streaming: true },
      ]);
      setStatus("waiting");

      const controller = new AbortController();
      abortRef.current = controller;
      const setReply = (patch: Partial<ChatMessage>) => update((m) => m.map((x) => (x.id === replyId ? { ...x, ...patch } : x)));
      let content = "";

      try {
        const res = await fetch(`${API_BASE}/chat`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ analysisId, message, language }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => null);
          throw new ApiError(res.status, body?.error?.code ?? "HTTP_ERROR", body?.error?.message ?? "Divya couldn't reply. Please try again.");
        }

        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        const parse = createSseParser();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          for (const { event, data } of parse(value)) {
            const d = data as { text?: string; source?: "gemini" | "mock"; mockReason?: MockReason; id?: string; message?: string };
            if (event === "meta") {
              setReply({ source: d.source ?? null });
              setMockReason(d.mockReason ?? null);
            } else if (event === "delta" && d.text) {
              content += d.text;
              setStatus("streaming");
              setReply({ content });
            } else if (event === "done") {
              setReply({ streaming: false, ...(d.id ? { id: d.id } : {}) });
            } else if (event === "error") {
              setError(d.message ?? "The reply was interrupted.");
            }
          }
        }
        setReply({ streaming: false });
      } catch (err) {
        if (controller.signal.aborted) {
          setReply({ streaming: false });
        } else {
          setError(err instanceof ApiError ? err.message : "Divya couldn't reply. Check your connection and try again.");
          // Drop the empty placeholder so the user can retry cleanly.
          update((m) => m.filter((x) => !(x.id === replyId && !content)));
          if (content) setReply({ streaming: false });
        }
      } finally {
        setStatus("idle");
        abortRef.current = null;
      }
    },
    [analysisId, language, status, update],
  );

  const clear = useMutation({
    mutationFn: () => api<void>(`/chat/${analysisId}`, { method: "DELETE" }),
    onSuccess: () => update(() => []),
  });

  return {
    messages: history.data ?? [],
    isLoading: history.isPending && !!analysisId,
    status,
    error,
    mockReason,
    send,
    stop: () => abortRef.current?.abort(),
    clear,
  };
}
