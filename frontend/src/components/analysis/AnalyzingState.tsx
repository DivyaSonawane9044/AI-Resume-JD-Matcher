import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

const steps = ["Reading your resume…", "Comparing it with the job description…", "Checking keywords…", "Writing your suggestions…"];

/** Shown while the analysis request is in flight: rotating status + result-shaped skeletons. */
export function AnalyzingState({ illustration }: { illustration?: ReactNode }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 2200);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div aria-busy="true">
      <Card className="flex flex-col items-center gap-4 py-10 text-center sm:flex-row sm:text-left">
        {illustration}
        <div className="flex-1">
          <p className="text-lg font-semibold text-fg">Analysing your resume</p>
          <div className="relative mt-1 h-6 overflow-hidden" role="status" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.p
                key={step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="text-fg-muted"
              >
                {steps[step]}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className="h-full rounded-full bg-brand"
              initial={{ width: "8%" }}
              animate={{ width: `${((step + 1) / steps.length) * 90}%` }}
              transition={{ duration: 0.35 }}
            />
          </div>
        </div>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="flex flex-col items-center">
          <Skeleton className="h-40 w-40 rounded-full" />
          <Skeleton className="mt-4 h-6 w-28 rounded-full" />
        </Card>
        <Card>
          <Skeleton className="h-5 w-40" />
          <div className="mt-4 flex flex-wrap gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-7 rounded-full" style={{ width: 60 + ((i * 37) % 50) }} />
            ))}
          </div>
          <Skeleton className="mt-8 h-5 w-36" />
          <div className="mt-4 flex flex-wrap gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-7 w-20 rounded-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
