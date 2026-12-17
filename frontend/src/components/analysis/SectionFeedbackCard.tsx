import { motion } from "framer-motion";
import { Briefcase, FolderGit2, Wrench, type LucideIcon } from "lucide-react";
import type { SectionFeedback } from "../../types/api";
import { scoreBand } from "../../lib/score";
import { Card } from "../ui/Card";

const meta: Record<string, { title: string; icon: LucideIcon }> = {
  skills: { title: "Skills", icon: Wrench },
  experience: { title: "Experience", icon: Briefcase },
  projects: { title: "Projects", icon: FolderGit2 },
};

export function SectionFeedbackCard({ section, data }: { section: keyof typeof meta | string; data: SectionFeedback }) {
  const { title, icon: Icon } = meta[section] ?? { title: section, icon: Wrench };
  const band = scoreBand(data.score);

  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold text-fg">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-text">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          {title}
        </h3>
        <span className="text-sm font-semibold tabular-nums text-fg">{data.score}<span className="font-normal text-fg-muted">/100</span></span>
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={`${title} score`}
        aria-valuenow={data.score}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ background: band.color }}
          initial={{ width: 0 }}
          animate={{ width: `${data.score}%` }}
          transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
        />
      </div>
      <p className="mt-4 text-sm text-fg-muted">{data.feedback}</p>
      {data.strengths.length > 0 && <List title="What's working" items={data.strengths} tone="success" />}
      {data.improvements.length > 0 && <List title="To improve" items={data.improvements} tone="warning" />}
    </Card>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: "success" | "warning" }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{title}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm text-fg">
            <span aria-hidden className={tone === "success" ? "mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-success" : "mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warning"} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
