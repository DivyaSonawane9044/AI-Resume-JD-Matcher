import { DOCUMENT_LIMITS, type DocumentCategory, type VaultDocument } from "../../types/career/documents";

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  resume: "Resume",
  certificate: "Certificate",
  marksheet: "Marksheet",
  "id-proof": "ID proof",
  "offer-letter": "Offer letter",
  "experience-letter": "Experience letter",
  other: "Other",
};

export const DOCUMENT_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.docx,application/pdf,image/png,image/jpeg,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Quick client-side check; the server decides by the file's bytes. */
export function validateDocumentFile(file: File): string | null {
  if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") return "SVG files aren't supported. Use PDF, PNG, JPEG or WebP.";
  if (!/\.(pdf|png|jpe?g|webp|docx)$/i.test(file.name)) return "Please choose a PDF, PNG, JPEG, WebP or DOCX file.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > DOCUMENT_LIMITS.maxBytes) return "That file is larger than 10 MB.";
  return null;
}

export function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export const docTypeLabel = (mime: string) =>
  mime === "application/pdf" ? "PDF" : mime.startsWith("image/") ? mime.slice(6).toUpperCase().replace("JPEG", "JPG") : "DOCX";

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** "expired" | "soon" (within 30 days) | null */
export function expiryState(doc: Pick<VaultDocument, "expiresAt">, now = Date.now()): "expired" | "soon" | null {
  if (!doc.expiresAt) return null;
  const t = new Date(doc.expiresAt).getTime();
  if (t < now) return "expired";
  if (t - now < 30 * 24 * 60 * 60 * 1000) return "soon";
  return null;
}
