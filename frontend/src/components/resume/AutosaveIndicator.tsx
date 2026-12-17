import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, CloudUpload, Loader2, RotateCw } from "lucide-react";
import type { AutosaveStatus } from "../../lib/resume/useAutosave";

/**
 * "Saving…" / "Saved" / error with Retry. A polite live region announces the changes.
 * `celebrate` plays a short check-mark pop (once, after the first save); reduced motion gets none.
 */
export function AutosaveIndicator({ status, errorMessage, onRetry, celebrate = false }: { status: AutosaveStatus; errorMessage?: string | null; onRetry: () => void; celebrate?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-9 items-center gap-2 text-sm" aria-live="polite">
      {status === "error" ? (
        <>
          <span className="inline-flex items-center gap-1.5 text-danger">
            <AlertCircle className="h-4 w-4" aria-hidden />
            <span>Couldn't save{errorMessage ? `: ${errorMessage}` : ""}</span>
          </span>
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-accent-text hover:bg-accent-soft">
            <RotateCw className="h-3.5 w-3.5" aria-hidden />
            Retry
          </button>
        </>
      ) : status === "saving" || status === "pending" ? (
        <span className="inline-flex items-center gap-1.5 text-fg-muted">
          {status === "saving" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CloudUpload className="h-4 w-4" aria-hidden />}
          Saving…
        </span>
      ) : (
        <span className="relative inline-flex items-center gap-1.5 text-fg-muted">
          <AnimatePresence initial={false}>
            <motion.span
              key={celebrate ? "pop" : "still"}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-success-soft text-success"
              initial={reduce || !celebrate ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 520, damping: 20 }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
            </motion.span>
          </AnimatePresence>
          Saved
        </span>
      )}
    </div>
  );
}
