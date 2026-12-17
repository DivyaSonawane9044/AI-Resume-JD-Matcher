import { useCallback, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { ToastContext, type Toast, type ToastTone } from "../../lib/toast";
import { cn } from "../../lib/cn";

const icons = { success: CheckCircle2, error: AlertCircle, info: Info };
const tones = { success: "text-success", error: "text-danger", info: "text-accent-text" };

/** Small, accessible toasts (polite live region), auto-dismissed after 3.5s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map(({ id, message, tone }) => {
            const Icon = icons[tone];
            return (
              <motion.div
                key={id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-fg shadow-pop"
              >
                <Icon className={cn("h-4 w-4 shrink-0", tones[tone])} aria-hidden />
                {message}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
