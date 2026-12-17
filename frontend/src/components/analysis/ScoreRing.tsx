import { useEffect, useState } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { scoreBand } from "../../lib/score";
import { cn } from "../../lib/cn";

type Props = { score: number; size?: number; strokeWidth?: number; className?: string; showLabel?: boolean };

/** Circular score with a count-up animation (instant for reduced-motion users). */
export function ScoreRing({ score, size = 168, strokeWidth = 12, className, showLabel = true }: Props) {
  const reduce = useReducedMotion();
  const value = Math.max(0, Math.min(100, Math.round(score)));
  const [display, setDisplay] = useState(reduce ? value : 0);
  const band = scoreBand(value);

  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setDisplay(Math.round(v)) });
    return () => controls.stop();
  }, [value, reduce]);

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`Match score ${value} out of 100: ${band.label}`}
        >
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={strokeWidth} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={band.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: reduce ? circumference * (1 - value / 100) : circumference }}
            animate={{ strokeDashoffset: circumference * (1 - value / 100) }}
            transition={{ duration: reduce ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
          <span className="text-4xl font-semibold tabular-nums tracking-tight text-fg" data-testid="score-value">
            {display}
          </span>
          <span className="text-xs text-fg-muted">out of 100</span>
        </div>
      </div>
      {showLabel && (
        <span
          className={cn(
            "mt-3 rounded-full px-3 py-1 text-sm font-medium",
            band.tone === "success" && "bg-success-soft text-success",
            band.tone === "warning" && "bg-warning-soft text-warning",
            band.tone === "danger" && "bg-danger-soft text-danger",
          )}
        >
          {band.label}
        </span>
      )}
    </div>
  );
}
