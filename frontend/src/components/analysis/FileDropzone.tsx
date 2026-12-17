import { useId, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, UploadCloud, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { ACCEPT, formatSize } from "../../lib/files";

type Props = { file: File | null; onChange: (f: File | null) => void; error?: string | null; disabled?: boolean };

/** Drag-and-drop or click-to-browse. The real <input type=file> stays keyboard accessible. */
export function FileDropzone({ file, onChange, error, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const id = useId();

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f && !disabled) onChange(f);
  }

  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPT}
        className="peer sr-only"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          onChange(e.target.files?.[0] ?? null);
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
            className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-4"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
              <FileText className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg">{file.name}</p>
              <p className="text-xs text-fg-muted">{formatSize(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={disabled}
              aria-label={`Remove ${file.name}`}
              className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-surface hover:text-fg"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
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
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-150",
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
            <span className="mt-1 text-xs text-fg-muted">PDF or DOCX, up to 5 MB</span>
          </motion.label>
        )}
      </AnimatePresence>
      {error && (
        <p id={`${id}-error`} className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
