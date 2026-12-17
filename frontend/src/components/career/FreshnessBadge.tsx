import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Clock, Hourglass, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import type { Freshness, FreshnessLabel } from "../../types/career/insights";

const styles: Record<FreshnessLabel, { icon: LucideIcon; tone: string }> = {
  Fresh: { icon: Sparkles, tone: "bg-success-soft text-success" },
  Recent: { icon: Clock, tone: "bg-surface-2 text-fg-muted border-border" },
  "Older posting": { icon: Hourglass, tone: "bg-warning-soft text-warning" },
  "Check before applying": { icon: AlertTriangle, tone: "bg-warning-soft text-warning" },
};

/**
 * Posting freshness as icon + text (never colour alone). Click/tap to see the evidence behind it,
 * e.g. "Posted 45 days ago; No salary listed". Props only: pass the result of freshness() from the API.
 */
export function FreshnessBadge({ freshness, className }: { freshness: Freshness; className?: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const { icon: Icon, tone } = styles[freshness.label];

  // Close on Escape or a click outside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <span ref={rootRef} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        title={freshness.summary}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium",
          "transition-shadow hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20",
          tone,
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {freshness.label}
        <span className="sr-only">. {freshness.summary}. Show details</span>
      </button>
      {open && (
        <span
          id={panelId}
          className="absolute left-0 top-full z-20 mt-1.5 block w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-3 text-left text-xs text-fg shadow-pop"
        >
          <span className="mb-1.5 block font-semibold">About this posting</span>
          <ul className="space-y-1">
            {freshness.reasons.map((r) => (
              <li key={r} className="flex gap-1.5">
                <span aria-hidden className={freshness.warnings.includes(r) ? "text-warning" : "text-fg-muted"}>
                  {freshness.warnings.includes(r) ? "!" : "·"}
                </span>
                <span>
                  {freshness.warnings.includes(r) && <span className="sr-only">Worth checking: </span>}
                  {r}
                </span>
              </li>
            ))}
          </ul>
        </span>
      )}
    </span>
  );
}
