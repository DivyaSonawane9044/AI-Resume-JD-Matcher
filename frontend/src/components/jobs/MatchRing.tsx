import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { scoreBand } from "../../lib/score";
import { cn } from "../../lib/cn";
import type { JobMatch } from "../../types/jobs";
import { MatchBars } from "./MatchBreakdown";

/**
 * Small match ring. Hover or focus shows the per-dimension breakdown in a tooltip
 * (Escape closes it). With no score, says so instead of showing a number.
 */
export function MatchRing({ match, size = 52 }: { match: JobMatch; size?: number }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const value = match.overall;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = value === null ? "var(--border-strong)" : scoreBand(value).color;

  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-describedby={open ? tipId : undefined}
        aria-label={value === null ? "Match score not available. Show why." : `Match ${value}%. Show breakdown.`}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="relative block rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
          {value !== null && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - value / 100)}
            />
          )}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none" aria-hidden>
          <span className={cn("text-sm font-semibold tabular-nums", value === null ? "text-fg-subtle" : "text-fg")}>{value === null ? "–" : `${value}%`}</span>
          <span className="mt-0.5 text-[9px] uppercase tracking-wide text-fg-subtle">match</span>
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={tipId}
            role="tooltip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-border bg-surface p-4 text-left shadow-pop"
          >
            <p className="mb-3 text-sm font-medium text-fg">{value === null ? "No match score yet" : `Match ${value}%`}</p>
            <MatchBars match={match} compact />
            <p className="mt-3 text-xs text-fg-muted">{match.recommendation}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
