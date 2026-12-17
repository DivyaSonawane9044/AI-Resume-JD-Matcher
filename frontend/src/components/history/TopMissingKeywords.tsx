import { motion } from "framer-motion";
import type { AnalysisStats } from "../../types/api";
import { Card, CardDescription, CardTitle } from "../ui/Card";

/** Horizontal bars, one hue, value labelled directly at the bar end. Plain HTML so it reads as a list. */
export function TopMissingKeywords({ items, total }: { items: AnalysisStats["topMissing"]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <Card className="h-full">
      <CardTitle>Most common gaps</CardTitle>
      <CardDescription>Keywords missing across your analyses.</CardDescription>
      {items.length ? (
        <ul className="mt-5 space-y-3">
          {items.map((item, i) => (
            <li key={item.keyword}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-fg">{item.keyword}</span>
                <span className="shrink-0 tabular-nums text-fg-muted">
                  {item.count} of {total}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-r bg-surface-2" aria-hidden>
                <motion.div
                  className="h-full rounded-r bg-chart-1"
                  initial={{ width: 0 }}
                  animate={{ width: `${(item.count / max) * 100}%` }}
                  transition={{ duration: 0.35, delay: 0.05 * i, ease: "easeOut" }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-fg-muted">No gaps found yet.</p>
      )}
    </Card>
  );
}
