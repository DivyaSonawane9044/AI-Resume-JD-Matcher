import { useId, useState } from "react";
import { ChevronDown, CircleCheck, CircleDashed, CircleHelp, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import type { ApplicationOutlook as Outlook, OutlookLabel } from "../../types/career/insights";

const styles: Record<OutlookLabel, { icon: LucideIcon; text: string; bar: string }> = {
  "Strong fit": { icon: CircleCheck, text: "text-success", bar: "bg-success" },
  "Worth a try": { icon: CircleHelp, text: "text-warning", bar: "bg-warning" },
  "Long shot": { icon: CircleDashed, text: "text-fg-muted", bar: "bg-fg-subtle" },
};

export const FIT_ESTIMATE_NOTE =
  "How well your profile matches the stated requirements, plus how fresh the posting is. Not a prediction of being shortlisted.";

/**
 * "Fit estimate" block for a job: label with icon + score, and an expandable list of the evidence
 * and weights behind it. Props only: pass the result of applicationOutlook() from the API.
 */
export function ApplicationOutlook({ outlook, className, compact = false }: { outlook: Outlook; className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const headingId = useId();
  const { icon: Icon, text, bar } = styles[outlook.label];

  return (
    <section aria-labelledby={headingId} className={cn("rounded-lg border border-border bg-surface-2 p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 id={headingId} className="text-sm font-semibold text-fg">
          Fit estimate
        </h3>
        <p className={cn("inline-flex items-center gap-1.5 text-sm font-medium", text)}>
          <Icon className="h-4 w-4" aria-hidden />
          {outlook.label}
          <span className="text-fg-muted">· {outlook.score}/100</span>
        </p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
        <div className={cn("h-full rounded-full", bar)} style={{ width: `${outlook.score}%` }} />
      </div>
      {!compact && <p className="mt-2 text-xs text-fg-muted">{FIT_ESTIMATE_NOTE}</p>}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="mt-2 inline-flex items-center gap-1 rounded text-xs font-medium text-accent-text hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
      >
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden />
        {open ? "Hide details" : "How this is worked out"}
      </button>
      <div id={panelId} hidden={!open} className="mt-2 space-y-2 text-xs">
        <ul className="list-disc space-y-1 pl-4 text-fg">
          {outlook.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="text-fg-muted">
          Weighted from:{" "}
          {outlook.factors.map((f) => `${f.name} ${f.score}/100 × ${Math.round(f.weight * 100)}%`).join(", ")}.
        </p>
        {compact && <p className="text-fg-muted">{FIT_ESTIMATE_NOTE}</p>}
      </div>
    </section>
  );
}
