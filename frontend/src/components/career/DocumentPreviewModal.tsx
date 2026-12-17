import { Download, ExternalLink } from "lucide-react";
import { buttonClasses } from "../ui/buttonStyles";
import { VaultModal } from "./VaultDialogs";
import type { VaultDocument } from "../../types/career/documents";

/**
 * Preview for PDFs and images. The server sends previews with `Content-Security-Policy: sandbox`
 * and nosniff; the PDF iframe is sandboxed too (no scripts, forms or top navigation), so even a
 * hostile PDF can't run anything in our origin. Some browsers refuse to render PDFs inside a
 * sandbox, so "Open" and "Download" are always offered as a fallback.
 */
export function DocumentPreviewModal({ doc, onClose }: { doc: VaultDocument; onClose: () => void }) {
  const src = doc.previewPath ?? "";
  const isImage = doc.mimeType.startsWith("image/");
  return (
    <VaultModal
      title={doc.name}
      onClose={onClose}
      actions={
        <div className="flex shrink-0 gap-1">
          {src && (
            <a href={src} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "ghost", size: "sm" })} aria-label={`Open ${doc.name} in a new tab`}>
              <ExternalLink className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Open</span>
            </a>
          )}
          <a href={doc.downloadPath} download className={buttonClasses({ variant: "ghost", size: "sm" })} aria-label={`Download ${doc.name}`}>
            <Download className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      }
    >
      {!src ? (
        <p className="p-6 text-sm text-fg-muted">This file type can't be previewed. Download it to open it.</p>
      ) : isImage ? (
        <div className="flex items-center justify-center bg-surface-2 p-3 sm:p-4">
          <img src={src} alt={doc.name} className="max-h-[75vh] max-w-full rounded-lg object-contain" />
        </div>
      ) : (
        <iframe
          title={`Preview of ${doc.name}`}
          src={src}
          sandbox="allow-same-origin"
          referrerPolicy="no-referrer"
          className="block h-[75vh] w-full border-0 bg-surface-2"
        />
      )}
    </VaultModal>
  );
}
