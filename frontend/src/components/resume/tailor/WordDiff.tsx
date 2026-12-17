import { useMemo } from "react";
import { cn } from "../../../lib/cn";
import { wordDiff } from "../../../lib/resume/wordDiff";

/** Before and after side by side (stacked on small screens); removed words struck in "before", added words marked in "after". */
export function SideBySideDiff({ before, after, className }: { before: string; after: string; className?: string }) {
  const parts = useMemo(() => wordDiff(before, after), [before, after]);
  return (
    <div className={cn("grid gap-3 text-sm sm:grid-cols-2", className)}>
      <div className="min-w-0 rounded-lg border border-border bg-surface-2/60 p-3">
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-fg-subtle">Before</p>
        <p className="whitespace-pre-wrap break-words text-fg-muted" data-testid="diff-before">
          {before.trim() ? (
            parts.map((p, i) =>
              p.type === "add" ? null : p.type === "del" ? (
                <del key={i} className="rounded bg-danger-soft px-0.5 text-danger decoration-danger/60">
                  {p.text}
                </del>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )
          ) : (
            <span className="italic text-fg-subtle">(empty)</span>
          )}
        </p>
      </div>
      <div className="min-w-0 rounded-lg border border-brand/30 bg-surface p-3">
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-brand">After</p>
        <p className="whitespace-pre-wrap break-words text-fg" data-testid="diff-after">
          {parts.map((p, i) =>
            p.type === "del" ? null : p.type === "add" ? (
              <ins key={i} className="rounded bg-success-soft px-0.5 text-success no-underline">
                {p.text}
              </ins>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
      </div>
    </div>
  );
}
