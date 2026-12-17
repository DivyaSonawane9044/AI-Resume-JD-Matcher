import { scoreBand } from "../../lib/score";
import { cn } from "../../lib/cn";

export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  const band = scoreBand(score);
  return (
    <span
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
        band.tone === "success" && "bg-success-soft text-success",
        band.tone === "warning" && "bg-warning-soft text-warning",
        band.tone === "danger" && "bg-danger-soft text-danger",
        className,
      )}
      title={band.label}
    >
      {score}
      <span className="sr-only"> out of 100, {band.label}</span>
    </span>
  );
}
