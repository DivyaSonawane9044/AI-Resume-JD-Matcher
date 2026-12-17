import { HardDrive } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatBytes } from "../../lib/career/documents";
import type { StorageUsage } from "../../types/career/documents";

/** Storage used out of the per-user quota, as an accessible meter. */
export function StorageUsageBar({ usage, compact = false }: { usage: StorageUsage | undefined; compact?: boolean }) {
  const used = usage?.usedBytes ?? 0;
  const limit = usage?.limitBytes ?? 100 * 1024 * 1024;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const tone = pct >= 90 ? "bg-danger" : pct >= 75 ? "bg-warning" : "bg-accent";
  return (
    <div className={cn(!compact && "rounded-card border border-border bg-surface p-4 shadow-card")}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-2 font-medium text-fg">
          <HardDrive className="h-4 w-4 text-fg-muted" aria-hidden />
          Storage
        </span>
        <span className="tabular-nums text-fg-muted">
          {usage ? `${formatBytes(used)} of ${formatBytes(limit)} used` : "Loading…"}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Storage used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct}% used`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div className={cn("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none", tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
