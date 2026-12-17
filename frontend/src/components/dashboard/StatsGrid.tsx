import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { BarChart3, Gauge, Target, Trophy, type LucideIcon } from "lucide-react";
import type { AnalysisStats } from "../../types/api";
import { Card } from "../ui/Card";
import { CountUp } from "./CountUp";
import { fadeUp, staggerContainer } from "../../lib/motion";

function StatCard({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <motion.li variants={fadeUp}>
      <Card interactive className="h-full p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-fg-muted">{label}</p>
          <span className="hidden h-9 w-9 shrink-0 sm:flex items-center justify-center rounded-lg bg-accent-soft text-accent-text" aria-hidden>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        </div>
        <p className="mt-2 truncate text-2xl sm:text-3xl font-semibold tabular-nums tracking-tight text-fg">{value}</p>
        {hint && <p className="mt-1 text-sm text-fg-muted">{hint}</p>}
      </Card>
    </motion.li>
  );
}

/** Four headline numbers from /api/analyses/stats. */
export function StatsGrid({ stats }: { stats: AnalysisStats }) {
  const gap = stats.topMissing[0];
  return (
    <section aria-labelledby="stats-heading">
      <h2 id="stats-heading" className="sr-only">
        Your numbers
      </h2>
      <motion.ul
        variants={staggerContainer(0.05)}
        initial="initial"
        animate="animate"
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        <StatCard icon={BarChart3} label="Total analyses" value={<CountUp value={stats.count} />} hint="all time" />
        <StatCard icon={Gauge} label="Average score" value={<CountUp value={stats.average} />} hint="out of 100" />
        <StatCard icon={Trophy} label="Best score" value={<CountUp value={stats.best} />} hint="your highest match" />
        <StatCard
          icon={Target}
          label="Top missing skill"
          value={<span className="text-xl sm:text-2xl" title={gap?.keyword}>{gap ? gap.keyword : "None yet"}</span>}
          hint={gap ? `missing in ${gap.count} of ${stats.count}` : "no recurring gaps"}
        />
      </motion.ul>
    </section>
  );
}
