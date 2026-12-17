import { useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, UploadCloud, X } from "lucide-react";
import { Button } from "../ui/Button";
import { Input, fieldClasses } from "../ui/Input";
import { cn } from "../../lib/cn";
import { ApiError } from "../../lib/api";
import { CATEGORY_LABELS, DOCUMENT_ACCEPT, formatBytes, validateDocumentFile } from "../../lib/career/documents";
import { useUploadDocument } from "../../hooks/career/useDocuments";
import { useToast } from "../../hooks/useToast";
import { DOCUMENT_CATEGORIES, type DocumentCategory } from "../../types/career/documents";

/**
 * Drag-and-drop or click-to-browse upload (same pattern as analysis/FileDropzone: the real
 * <input type=file> stays keyboard accessible), then a category and optional details.
 */
export function DocumentUploadCard({ defaultCategory = "other" }: { defaultCategory?: DocumentCategory }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const catId = useId();
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<DocumentCategory>(defaultCategory);
  const [expiresAt, setExpiresAt] = useState("");
  const upload = useUploadDocument();
  const toast = useToast();

  function choose(f: File | null) {
    setError(null);
    if (!f) return setFile(null);
    const problem = validateDocumentFile(f);
    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }
    setFile(f);
    setName(f.name.replace(/\.[^.]+$/, ""));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files?.[0] ?? null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    upload.mutate(
      { file, name: name.trim() || undefined, category, expiresAt: expiresAt || undefined },
      {
        onSuccess: ({ document }) => {
          toast(`Uploaded ${document.name}`, "success");
          setFile(null);
          setName("");
          setExpiresAt("");
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : "Upload failed. Please try again."),
      },
    );
  }

  return (
    <form onSubmit={submit} className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5" noValidate>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="peer sr-only"
        disabled={upload.isPending}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          choose(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      <AnimatePresence mode="wait" initial={false}>
        {file ? (
          <motion.div
            key="file"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
                <FileText className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">{file.name}</p>
                <p className="text-xs text-fg-muted">{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => choose(null)}
                disabled={upload.isPending}
                aria-label={`Remove ${file.name}`}
                className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              <div>
                <label htmlFor={catId} className="mb-1.5 block text-sm font-medium text-fg">
                  Category
                </label>
                <select id={catId} value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className={cn(fieldClasses, "border-border")}>
                  {DOCUMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <Input label="Expires on (optional)" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} hint="For ID proofs or certificates with an expiry." />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={upload.isPending} leftIcon={<UploadCloud className="h-4 w-4" aria-hidden />}>
                Upload
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.label
            key="drop"
            htmlFor={id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors duration-150",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              dragging ? "border-brand bg-accent-soft" : error ? "border-danger" : "border-border-strong hover:border-brand hover:bg-surface-2",
            )}
          >
            <motion.span
              animate={dragging ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-text"
            >
              <UploadCloud className="h-6 w-6" aria-hidden />
            </motion.span>
            <span className="mt-3 text-sm font-medium text-fg">
              <span className="text-accent-text">Choose a file</span> or drag it here
            </span>
            <span className="mt-1 text-xs text-fg-muted">PDF, PNG, JPEG, WebP or DOCX, up to 10 MB</span>
          </motion.label>
        )}
      </AnimatePresence>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
