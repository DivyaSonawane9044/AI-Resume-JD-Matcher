import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { Printer } from "lucide-react";
import { Button } from "../ui/Button";
import { durations, ease } from "../../lib/motion";
import { Checkbox } from "./fields";

/**
 * Asks whether to include salary details, then hands back the choice. Modal dialog with focus
 * kept inside, Escape to close, and focus returned to the opener on close.
 */
export function PrintDialog({ onPrint, onClose, hasSalary }: { onPrint: (includeSalary: boolean) => void; onClose: () => void; hasSalary: boolean }) {
  const titleId = useId();
  const descId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [includeSalary, setIncludeSalary] = useState(false);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input,button")?.focus();
    return () => opener?.focus?.();
  }, []);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = [...(ref.current?.querySelectorAll<HTMLElement>("input,button:not([disabled])") ?? [])];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center print:hidden">
      <motion.div
        className="absolute inset-0 bg-fg/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: durations.fast }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: durations.base, ease }}
        className="relative w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-pop"
      >
        <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold text-fg">
          <Printer className="h-5 w-5 text-fg-muted" aria-hidden /> Download profile as PDF
        </h2>
        <p id={descId} className="mt-2 text-sm text-fg-muted">
          Your browser's print window opens next. Choose "Save as PDF" as the destination.
        </p>
        <div className="mt-5 rounded-lg border border-border p-3">
          <Checkbox label="Include salary details" checked={includeSalary} onChange={setIncludeSalary} />
          <p className="mt-1 pl-6 text-xs text-fg-muted">
            {hasSalary ? "Current and expected CTC are private and left out unless you tick this." : "You haven't added any salary details."}
          </p>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onPrint(includeSalary)} leftIcon={<Printer className="h-4 w-4" aria-hidden />}>
            Print / Save PDF
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
