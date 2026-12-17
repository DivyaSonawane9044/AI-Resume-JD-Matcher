import { motion } from "framer-motion";
import type { AnalysisStats } from "../../types/api";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { durations } from "../../lib/motion";

/** Skill-gap overview from `topMissing`: one bar per keyword, value labelled at the end. Reads as a plain list. */
export function SkillGapCard({ items, total }: { items: AnalysisStats["topMissing"]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <Card className="h-full">
      <CardTitle>Skill-gap overview</CardTitle>
      <CardDescription>Keywords most often missing from your resume.</CardDescription>
      {items.length ? (
        <ul className="mt-5 space-y-3.5">
          {items.map((item, i) => (
            <li key={item.keyword}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-fg">{item.keyword}</span>
                <span className="shrink-0 tabular-nums text-fg-muted">
                  {item.count} of {total}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <motion.div
                  className="h-full rounded-full bg-brand-gradient"
                  initial={{ width: 0 }}
                  animate={{ width: `${(item.count / max) * 100}%` }}
                  transition={{ duration: durations.slow, delay: 0.04 * i, ease: "easeOut" }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-fg-muted">No gaps found yet. Nice work.</p>
      )}
    </Card>
  );
}
