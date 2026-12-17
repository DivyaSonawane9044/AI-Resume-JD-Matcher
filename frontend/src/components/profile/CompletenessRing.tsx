import { motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/cn";
import { ease } from "../../lib/motion";

/** Circular "profile X% complete" indicator. */
export function CompletenessRing({ score, size = 120, strokeWidth = 10, className }: { score: number; size?: number; strokeWidth?: number; className?: string }) {
  const reduce = useReducedMotion();
  const value = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const color = value >= 80 ? "var(--success)" : value >= 50 ? "var(--accent)" : "var(--warning)";

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`Profile ${value}% complete`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={strokeWidth} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - value / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={{ duration: reduce ? 0 : 0.8, ease }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span className="text-2xl font-semibold tabular-nums text-fg">{value}%</span>
        <span className="text-xs text-fg-muted">complete</span>
      </div>
    </div>
  );
}
