import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "../../lib/cn";
import { durations, ease, spring } from "../../lib/motion";
import { STEPS } from "../../lib/profile";
import type { StepId } from "../../types/profile";

/** Progress bar + clickable step list. The current step is marked with aria-current="step". */
export function StepIndicator({
  current,
  completed,
  onSelect,
}: {
  current: StepId;
  completed: StepId[];
  onSelect: (step: StepId) => void;
}) {
  const index = STEPS.findIndex((s) => s.id === current);
  const progress = ((index + 1) / STEPS.length) * 100;

  return (
    <nav aria-label="Onboarding steps" className="space-y-4">
      <div className="flex items-baseline justify-between text-sm">
        <p className="font-medium text-fg">
          Step {index + 1} of {STEPS.length}
          <span className="text-fg-muted"> · {STEPS[index]?.label}</span>
        </p>
        <p className="tabular-nums text-fg-muted">{Math.round(progress)}%</p>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label="Onboarding progress"
        aria-valuemin={0}
        aria-valuemax={STEPS.length}
        aria-valuenow={index + 1}
        aria-valuetext={`Step ${index + 1} of ${STEPS.length}`}
      >
        <motion.div
          className="h-full rounded-full bg-accent"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ duration: durations.slow, ease }}
        />
      </div>

      <ol className="flex gap-1 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:gap-2">
        {STEPS.map((s, i) => {
          const isCurrent = s.id === current;
          const isDone = completed.includes(s.id);
          return (
            <li key={s.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`${s.label}${isDone ? " (saved)" : ""}`}
                className={cn(
                  "relative flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors sm:flex-col sm:text-center",
                  isCurrent ? "text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                {isCurrent && (
                  <motion.span layoutId="onboarding-step" transition={spring} aria-hidden className="absolute inset-0 rounded-lg bg-accent-soft" />
                )}
                <span
                  aria-hidden
                  className={cn(
                    "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums transition-colors",
                    isDone ? "border-transparent bg-accent text-accent-fg" : isCurrent ? "border-accent text-accent-text" : "border-border bg-surface",
                  )}
                >
                  {isDone ? (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}>
                      <Check className="h-3.5 w-3.5" />
                    </motion.span>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="relative whitespace-nowrap sm:whitespace-normal">{s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
