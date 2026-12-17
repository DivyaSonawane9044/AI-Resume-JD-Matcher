import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Link } from "react-router";
import { ArrowRight, Download, Eye, FolderLock } from "lucide-react";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Skeleton } from "../ui/Skeleton";
import { buttonClasses } from "../ui/buttonStyles";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import { StorageUsageBar } from "./StorageUsageBar";
import { useDocuments, useStorageUsage } from "../../hooks/career/useDocuments";
import { DocTypeIcon } from "./DocTypeIcon";
import { CATEGORY_LABELS, formatBytes, formatDate } from "../../lib/career/documents";
import type { DocumentCategory, VaultDocument } from "../../types/career/documents";

const iconBtn = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring";

/**
 * Compact documents list for the Profile page's "Documents" tab. No required props.
 * Uploading, renaming and deleting happen on the full /documents page.
 */
export function DocumentsPanel({ limit = 6, category, manageHref = "/documents" }: { limit?: number; category?: DocumentCategory; manageHref?: string }) {
  const docs = useDocuments({ category: category ?? null });
  const usage = useStorageUsage();
  const [preview, setPreview] = useState<VaultDocument | null>(null);
  const items = docs.data?.slice(0, limit) ?? [];
  const more = (docs.data?.length ?? 0) - items.length;

  return (
    <section aria-labelledby="documents-panel-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="documents-panel-title" className="text-base font-semibold text-fg">
          Documents
        </h2>
        <Link to={manageHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          Manage documents
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <StorageUsageBar usage={usage.data} compact />

      {docs.isPending ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : docs.isError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-fg-muted">
          Couldn't load your documents.
          <Button variant="secondary" size="sm" onClick={() => docs.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-card border border-dashed border-border-strong px-4 py-8 text-center">
          <FolderLock className="h-6 w-6 text-accent-text" aria-hidden />
          <p className="mt-2 text-sm font-medium text-fg">No documents yet</p>
          <p className="mt-1 text-sm text-fg-muted">Upload your resume, certificates and ID proofs to keep them handy.</p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.map((doc) => {
            return (
              <li key={doc.id} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                <DocTypeIcon mime={doc.mimeType} className="h-5 w-5 shrink-0 text-accent-text" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg" title={doc.name}>
                    {doc.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
                    <Badge tone="neutral" className="px-2 py-0">
                      {CATEGORY_LABELS[doc.category]}
                    </Badge>
                    <span>
                      {formatBytes(doc.size)} · {formatDate(doc.createdAt)}
                    </span>
                  </p>
                </div>
                {doc.previewPath && (
                  <button type="button" className={iconBtn} onClick={() => setPreview(doc)} aria-label={`Preview ${doc.name}`}>
                    <Eye className="h-4 w-4" aria-hidden />
                  </button>
                )}
                <a href={doc.downloadPath} download className={iconBtn} aria-label={`Download ${doc.name}`}>
                  <Download className="h-4 w-4" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {more > 0 && (
        <p className="text-sm text-fg-muted">
          and {more} more on the <Link to={manageHref} className="font-medium text-accent-text underline-offset-2 hover:underline">Documents page</Link>.
        </p>
      )}

      <AnimatePresence>{preview && <DocumentPreviewModal doc={preview} onClose={() => setPreview(null)} />}</AnimatePresence>
    </section>
  );
}
