import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { DocumentCategory, DocumentPatch, DocumentUpload, StorageUsage, VaultDocument } from "../../types/career/documents";

export const documentKeys = {
  all: ["documents"] as const,
  list: (category: DocumentCategory | null, q: string) => ["documents", "list", category ?? "all", q] as const,
  usage: ["documents", "usage"] as const,
};

export function useDocuments({ category = null, q = "" }: { category?: DocumentCategory | null; q?: string } = {}) {
  return useQuery({
    queryKey: documentKeys.list(category, q.trim()),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (q.trim()) params.set("q", q.trim());
      const qs = params.toString();
      return (await api<{ documents: VaultDocument[] }>(`/documents${qs ? `?${qs}` : ""}`)).documents;
    },
    placeholderData: keepPreviousData,
  });
}

export function useStorageUsage() {
  return useQuery({ queryKey: documentKeys.usage, queryFn: () => api<StorageUsage>("/documents/usage") });
}

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, name, category, notes, expiresAt }: DocumentUpload) => {
      const form = new FormData();
      if (name) form.append("name", name);
      form.append("category", category);
      if (notes) form.append("notes", notes);
      if (expiresAt) form.append("expiresAt", expiresAt);
      form.append("file", file, file.name);
      return api<{ document: VaultDocument; usage: StorageUsage }>("/documents", { method: "POST", body: form });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.all }),
  });
}

export function useUpdateDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: DocumentPatch }) =>
      (await api<{ document: VaultDocument }>(`/documents/${encodeURIComponent(id)}`, { method: "PATCH", body: patch })).document,
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.all }),
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/documents/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.all }),
  });
}
