import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import type { AnalysisSummary } from "../../types/api";
import { formatDate } from "../../lib/score";
import { ScoreBadge } from "./ScoreBadge";
import { DemoDataBadge } from "../analysis/DemoDataBadge";

/** One analysis in a list: the whole row is a link, with a visible hover/focus state. */
export function AnalysisRow({ a }: { a: AnalysisSummary }) {
  return (
    <Link
      to={`/analysis/${a.id}`}
      className="group flex items-center gap-4 rounded-xl border border-border bg-surface p-4 shadow-card transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-pop motion-reduce:hover:translate-y-0"
    >
      <ScoreBadge score={a.score} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium text-fg">{a.jobTitle}</p>
          {a.source === "mock" && <DemoDataBadge reason={a.mockReason} />}
        </div>
        <p className="mt-0.5 truncate text-sm text-fg-muted">
          {[a.company, formatDate(a.createdAt), `${a.matchedCount} matched · ${a.missingCount} missing`].filter(Boolean).join(" · ")}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-fg-subtle transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
