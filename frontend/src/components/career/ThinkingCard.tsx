import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Divya } from "../divya/Divya";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

/** Loading state for the AI writing tools: Divya "thinking", rotating status text and text-shaped skeletons. */
export function ThinkingCard({ title, steps, lines = 5 }: { title: string; steps: string[]; lines?: number }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 2200);
    return () => window.clearInterval(t);
  }, [steps.length]);

  return (
    <Card aria-busy="true">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <Divya mood="thinking" size={72} decorative />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-fg">{title}</p>
          <div className="relative mt-1 h-6 overflow-hidden" role="status" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.p
                key={step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="truncate text-fg-muted"
              >
                {steps[step]}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div className="mt-6 space-y-2.5">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${70 + ((i * 17) % 30)}%` }} />
        ))}
      </div>
    </Card>
  );
}
