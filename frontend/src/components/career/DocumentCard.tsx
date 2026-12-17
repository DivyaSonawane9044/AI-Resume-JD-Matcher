import { motion } from "framer-motion";
import { Download, Eye, Pencil, Trash2 } from "lucide-react";
import { Badge } from "../ui/Badge";
import { buttonClasses } from "../ui/buttonStyles";
import { DocTypeIcon } from "./DocTypeIcon";
import { CATEGORY_LABELS, docTypeLabel, expiryState, formatBytes, formatDate } from "../../lib/career/documents";
import type { VaultDocument } from "../../types/career/documents";

const iconBtn = "inline-flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring";

/** One document in the vault grid: type icon, name, category, size, date and actions. */
export function DocumentCard({
  doc,
  onPreview,
  onEdit,
  onDelete,
}: {
  doc: VaultDocument;
  onPreview: (doc: VaultDocument) => void;
  onEdit: (doc: VaultDocument) => void;
  onDelete: (doc: VaultDocument) => void;
}) {
  const expiry = expiryState(doc);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.2 }}
      className="flex min-w-0 flex-col rounded-card border border-border bg-surface p-4 shadow-card"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
          <DocTypeIcon mime={doc.mimeType} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-fg" title={doc.name}>
            {doc.name}
          </h3>
          <p className="mt-0.5 text-xs text-fg-muted">
            {docTypeLabel(doc.mimeType)} · {formatBytes(doc.size)} · {formatDate(doc.createdAt)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="accent">{CATEGORY_LABELS[doc.category]}</Badge>
            {expiry === "expired" && <Badge tone="danger">Expired</Badge>}
            {expiry === "soon" && doc.expiresAt && <Badge tone="warning">Expires {formatDate(doc.expiresAt)}</Badge>}
          </div>
        </div>
      </div>
      {doc.notes && <p className="mt-3 line-clamp-2 text-sm text-fg-muted">{doc.notes}</p>}
      <div className="mt-auto flex items-center justify-end gap-1 pt-3">
        {doc.previewPath && (
          <button type="button" className={iconBtn} onClick={() => onPreview(doc)} aria-label={`Preview ${doc.name}`}>
            <Eye className="h-4 w-4" aria-hidden />
          </button>
        )}
        <a href={doc.downloadPath} download className={buttonClasses({ variant: "ghost", size: "icon", className: "h-9 w-9" })} aria-label={`Download ${doc.name}`}>
          <Download className="h-4 w-4" aria-hidden />
        </a>
        <button type="button" className={iconBtn} onClick={() => onEdit(doc)} aria-label={`Rename ${doc.name}`}>
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" className={`${iconBtn} hover:text-danger`} onClick={() => onDelete(doc)} aria-label={`Delete ${doc.name}`}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </motion.li>
  );
}
