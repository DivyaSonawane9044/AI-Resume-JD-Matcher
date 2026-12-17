import { useDeferredValue, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { FolderLock, Search } from "lucide-react";
import { Container, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { fieldClasses } from "../../components/ui/Input";
import { DocumentCard } from "../../components/career/DocumentCard";
import { DocumentEditDialog } from "../../components/career/DocumentEditDialog";
import { DocumentPreviewModal } from "../../components/career/DocumentPreviewModal";
import { DocumentUploadCard } from "../../components/career/DocumentUploadCard";
import { StorageUsageBar } from "../../components/career/StorageUsageBar";
import { VaultConfirmDialog } from "../../components/career/VaultDialogs";
import { useDeleteDocument, useDocuments, useStorageUsage } from "../../hooks/career/useDocuments";
import { useToast } from "../../hooks/useToast";
import { ApiError } from "../../lib/api";
import { cn } from "../../lib/cn";
import { CATEGORY_LABELS } from "../../lib/career/documents";
import { DOCUMENT_CATEGORIES, type DocumentCategory, type VaultDocument } from "../../types/career/documents";

export default function Documents() {
  const [category, setCategory] = useState<DocumentCategory | null>(null);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query);
  const docs = useDocuments({ category, q });
  const usage = useStorageUsage();
  const del = useDeleteDocument();
  const toast = useToast();
  const [preview, setPreview] = useState<VaultDocument | null>(null);
  const [editing, setEditing] = useState<VaultDocument | null>(null);
  const [deleting, setDeleting] = useState<VaultDocument | null>(null);

  const filtered = Boolean(category || q.trim());

  function confirmDelete() {
    if (!deleting) return;
    const name = deleting.name;
    del.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null);
        toast(`Deleted ${name}`, "success");
      },
      onError: (err) => {
        setDeleting(null);
        toast(err instanceof ApiError ? err.message : "Couldn't delete that file.", "error");
      },
    });
  }

  return (
    <Container>
      <PageHeader
        title="Documents"
        description="Keep your resume, certificates, marksheets and ID proofs in one private place, ready to download when an application asks for them."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" aria-hidden />
              <label htmlFor="doc-search" className="sr-only">
                Search documents by name
              </label>
              <input
                id="doc-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name"
                className={cn(fieldClasses, "border-border pl-9")}
              />
            </div>
            <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
              {[null, ...DOCUMENT_CATEGORIES].map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c ?? "all"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(c)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active ? "border-transparent bg-accent text-accent-fg" : "border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg",
                    )}
                  >
                    {c ? CATEGORY_LABELS[c] : "All"}
                  </button>
                );
              })}
            </div>
          </div>

          {docs.isPending ? (
            <ul className="grid gap-4 sm:grid-cols-2" aria-busy="true">
              {[0, 1, 2, 3].map((i) => (
                <li key={i}>
                  <Skeleton className="h-36 rounded-card" />
                </li>
              ))}
            </ul>
          ) : docs.isError ? (
            <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-5 text-sm text-fg-muted">
              Couldn't load your documents.
              <Button variant="secondary" size="sm" onClick={() => docs.refetch()}>
                Try again
              </Button>
            </div>
          ) : docs.data.length === 0 ? (
            <EmptyState
              illustration={
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                  <FolderLock className="h-7 w-7" aria-hidden />
                </span>
              }
              title={filtered ? "No matching documents" : "Your vault is empty"}
              description={filtered ? "Try another category or search." : "Upload your resume, certificates or ID proofs. Only you can see them."}
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2" aria-label="Your documents">
              <AnimatePresence initial={false}>
                {docs.data.map((doc) => (
                  <DocumentCard key={doc.id} doc={doc} onPreview={setPreview} onEdit={setEditing} onDelete={setDeleting} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <aside className="order-1 min-w-0 space-y-4 lg:order-2">
          <StorageUsageBar usage={usage.data} />
          <DocumentUploadCard defaultCategory={category ?? "other"} />
          <p className="text-xs text-fg-muted">
            Files are private to your account and checked by their contents, not just their name. Deleting your account deletes them too.
          </p>
        </aside>
      </div>

      <AnimatePresence>
        {preview && <DocumentPreviewModal key="preview" doc={preview} onClose={() => setPreview(null)} />}
        {editing && <DocumentEditDialog key="edit" doc={editing} onClose={() => setEditing(null)} />}
        {deleting && (
          <VaultConfirmDialog
            key="delete"
            title="Delete this document?"
            description={
              <>
                <span className="font-medium text-fg">{deleting.name}</span> will be removed permanently.
              </>
            }
            confirmLabel="Delete"
            busy={del.isPending}
            onCancel={() => setDeleting(null)}
            onConfirm={confirmDelete}
          />
        )}
      </AnimatePresence>
    </Container>
  );
}
