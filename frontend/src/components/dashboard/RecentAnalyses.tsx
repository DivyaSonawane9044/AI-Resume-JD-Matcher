import { Link } from "react-router";
import type { AnalysisSummary } from "../../types/api";
import { AnalysisRow } from "../history/AnalysisRow";

export function RecentAnalyses({ analyses, limit = 4 }: { analyses: AnalysisSummary[]; limit?: number }) {
  const recent = analyses.slice(0, limit);
  if (!recent.length) return null;
  return (
    <section aria-labelledby="recent-heading">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="recent-heading" className="text-lg font-semibold tracking-tight text-fg">
          Recent analyses
        </h2>
        <Link to="/history" className="rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline">
          View all
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {recent.map((a) => (
          <li key={a.id} className="min-w-0">
            <AnalysisRow a={a} />
          </li>
        ))}
      </ul>
    </section>
  );
}
