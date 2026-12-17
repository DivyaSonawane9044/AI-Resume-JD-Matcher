import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

/** Placeholder block shown while data/AI results load. Pulse is disabled for reduced motion. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-surface-2", className)} {...props} />;
}
