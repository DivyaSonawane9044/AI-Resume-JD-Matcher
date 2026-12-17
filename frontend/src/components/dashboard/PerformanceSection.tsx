import type { AnalysisStats } from "../../types/api";
import { ScoreTrendChart } from "../history/ScoreTrendChart";
import { SkillGapCard } from "./SkillGapCard";

/** Resume performance: score trend (2/3) beside the skill-gap overview (1/3). */
export function PerformanceSection({ stats }: { stats: AnalysisStats }) {
  return (
    <section aria-labelledby="performance-heading">
      <h2 id="performance-heading" className="mb-4 text-lg font-semibold tracking-tight text-fg">
        Resume performance
      </h2>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ScoreTrendChart trend={stats.trend} />
        </div>
        <SkillGapCard items={stats.topMissing} total={stats.count} />
      </div>
    </section>
  );
}
