import { FileImage, FileText, FileType } from "lucide-react";

/** Icon for a stored document's type (image, PDF or Word). */
export function DocTypeIcon({ mime, className }: { mime: string; className?: string }) {
  if (mime.startsWith("image/")) return <FileImage className={className} aria-hidden />;
  if (mime === "application/pdf") return <FileText className={className} aria-hidden />;
  return <FileType className={className} aria-hidden />;
}
