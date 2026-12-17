import { ExternalLink } from "lucide-react";
import type { Job } from "../../types/jobs";

/** Where the listing came from, linking back to it (Remotive and Arbeitnow ask for this). */
export function SourceBadge({ job }: { job: Pick<Job, "attribution" | "sourceName" | "source"> }) {
  return (
    <a
      href={job.attribution.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
      title={job.attribution.name}
    >
      via {job.sourceName}
      <ExternalLink className="h-3 w-3" aria-hidden />
      <span className="sr-only">(opens the original listing in a new tab)</span>
    </a>
  );
}
