import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "../../lib/cn";
import type { SkillGap } from "../../types/career/roadmap";

export const MAX_SKILLS = 6;

/**
 * Ranked skill gaps as a checkbox list with frequency bars (one hue, value labelled in text).
 * Up to MAX_SKILLS can be selected for a plan.
 */
export function SkillGapList({
  gaps,
  total,
  selected,
  onToggle,
}: {
  gaps: SkillGap[];
  total: number;
  selected: string[];
  onToggle: (name: string) => void;
}) {
  const max = Math.max(1, ...gaps.map((g) => g.frequency));
  const full = selected.length >= MAX_SKILLS;

  return (
    <ul className="space-y-2">
      {gaps.map((g, i) => {
        const on = selected.includes(g.name);
        const disabled = !on && full;
        const where = g.analyses.length
          ? `missing in ${g.analyses.length} of ${total} analyses`
          : `in ${g.frequency} target job${g.frequency === 1 ? "" : "s"}`;
        return (
          <li key={g.name}>
            <label
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20",
                on ? "border-accent bg-accent-soft" : "border-border hover:bg-surface-2",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => onToggle(g.name)} />
              <span
                aria-hidden
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                  on ? "border-accent bg-accent text-accent-fg" : "border-border-strong bg-surface",
                )}
              >
                {on && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-fg">{g.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-fg-muted">{where}</span>
                </span>
                <span className="mt-1.5 block h-1.5 rounded-r bg-surface-2" aria-hidden>
                  <motion.span
                    className="block h-full rounded-r bg-chart-1"
                    initial={{ width: 0 }}
                    animate={{ width: `${(g.frequency / max) * 100}%` }}
                    transition={{ duration: 0.35, delay: 0.03 * i, ease: "easeOut" }}
                  />
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
