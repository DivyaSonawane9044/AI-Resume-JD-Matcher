import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api, API_BASE, ApiError } from "../../lib/api";
import { ME_KEY } from "../useAuth";
import type { PrivacySummary } from "../../types/career/privacy";

export const PRIVACY_SUMMARY_KEY = ["privacy", "summary"] as const;

export function usePrivacySummary() {
  return useQuery({
    queryKey: PRIVACY_SUMMARY_KEY,
    queryFn: () => api<PrivacySummary>("/privacy/summary"),
  });
}

/** Downloads GET /api/privacy/export as a file, keeping the server's filename. */
export function useDownloadMyData() {
  return useMutation({
    mutationFn: async () => {
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/privacy/export`, { credentials: "include" });
      } catch {
        throw new ApiError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new ApiError(res.status, body?.error?.code ?? "HTTP_ERROR", body?.error?.message ?? "Couldn't prepare your download.");
      }
      const name =
        res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ??
        `resumematch-export-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return name;
    },
  });
}

/**
 * Permanently deletes the account. On success: leave the protected page first (so the route guard
 * doesn't bounce to /login), then drop every cached query and mark the user as logged out.
 */
export function useDeleteAccount({ onDeleted }: { onDeleted?: () => void } = {}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (body: { confirm: "DELETE"; password: string }) => api<void>("/privacy/account", { method: "DELETE", body }),
    onSuccess: () => {
      navigate("/", { replace: true });
      qc.clear();
      qc.setQueryData(ME_KEY, null);
      onDeleted?.();
    },
  });
}
