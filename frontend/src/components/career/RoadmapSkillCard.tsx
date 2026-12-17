import { useState } from "react";
import { BookOpen, CheckCircle2, Dumbbell, ExternalLink, GraduationCap, PlayCircle, Sparkles } from "lucide-react";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Celebration } from "./Celebration";
import { taskKey } from "../../lib/career/taskChecks";
import { cn } from "../../lib/cn";
import type { ImprovedAnalysis, LearningResource, RoadmapSkill, SkillStatus } from "../../types/career/roadmap";

const STATUS: Record<SkillStatus, { label: string; tone: "neutral" | "accent" | "success" }> = {
  todo: { label: "To do", tone: "neutral" },
  learning: { label: "Learning", tone: "accent" },
  learned: { label: "Learned", tone: "success" },
};

const RESOURCE_ICON: Record<LearningResource["type"], typeof BookOpen> = {
  docs: BookOpen,
  course: GraduationCap,
  video: PlayCircle,
  practice: Dumbbell,
};

type Props = {
  skill: RoadmapSkill;
  checks: Set<string>;
  onToggleTask: (key: string) => void;
  onStatus: (status: SkillStatus) => void;
  pending: boolean;
  improved: ImprovedAnalysis[] | null;
  celebrate: number;
};

/** One skill's weeks as a vertical timeline with task checkboxes and free resources. */
export function RoadmapSkillCard({ skill, checks, onToggleTask, onStatus, pending, improved, celebrate }: Props) {
  const [open, setOpen] = useState(skill.status !== "learned");
  const s = STATUS[skill.status];
  const taskCount = skill.weekPlan.reduce((n, w) => n + w.tasks.length, 0);
  const done = skill.weekPlan.reduce((n, w) => n + w.tasks.filter((_, i) => checks.has(taskKey(skill.name, w.week, i))).length, 0);
  const first = skill.weekPlan[0]?.week;
  const last = skill.weekPlan.at(-1)?.week;
  const panelId = `skill-${skill.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;

  return (
    <Card className={cn("relative p-5 sm:p-6", skill.status === "learned" && "border-success/40")}>
      {celebrate > 0 && <Celebration burstKey={celebrate} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-fg">{skill.name}</h3>
            <Badge tone={s.tone}>{s.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-fg-muted">
            {first === last ? `Week ${first}` : `Weeks ${first}–${last}`} · {done}/{taskCount} tasks done
            {skill.frequency > 0 && ` · missing in ${skill.frequency} ${skill.frequency === 1 ? "analysis" : "analyses"}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {skill.status === "todo" && (
            <Button variant="secondary" size="sm" onClick={() => onStatus("learning")} disabled={pending}>
              Start learning
            </Button>
          )}
          {skill.status !== "learned" ? (
            <Button size="sm" onClick={() => onStatus("learned")} loading={pending} leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden />}>
              Mark learned
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => onStatus("learning")} disabled={pending}>
              Undo
            </Button>
          )}
          <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
            {open ? "Hide plan" : "Show plan"}
          </Button>
        </div>
      </div>

      {improved && improved.length > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-success-soft px-3.5 py-2.5 text-sm text-success">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Add {skill.name} to your resume once you can back it up: it would raise your match for{" "}
            {improved
              .slice(0, 3)
              .map((a) => `${a.jobTitle} (${a.score})`)
              .join(", ")}
            {improved.length > 3 && ` and ${improved.length - 3} more`}.
          </span>
        </p>
      )}

      {open && (
        <ol id={panelId} className="mt-5 space-y-0">
          {skill.weekPlan.map((w, wi) => (
            <li key={w.week} className="relative pl-8 pb-6 last:pb-0">
              {wi < skill.weekPlan.length - 1 && <span aria-hidden className="absolute left-[11px] top-7 bottom-0 w-px bg-border" />}
              <span
                aria-hidden
                className="absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold tabular-nums text-accent-text"
              >
                {w.week}
              </span>
              <h4 className="text-sm font-semibold text-fg">
                <span className="sr-only">Week {w.week}: </span>
                {w.focus}
              </h4>
              <ul className="mt-2 space-y-1.5">
                {w.tasks.map((t, ti) => {
                  const k = taskKey(skill.name, w.week, ti);
                  const checked = checks.has(k);
                  return (
                    <li key={k}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleTask(k)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border-strong accent-[var(--accent)]"
                        />
                        <span className={cn(checked ? "text-fg-muted line-through" : "text-fg")}>{t}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              {w.resources.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label={`Free resources for week ${w.week}`}>
                  {w.resources.map((r) => {
                    const Icon = RESOURCE_ICON[r.type];
                    return (
                      <li key={r.url}>
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs font-medium text-fg hover:border-border-strong"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden />
                          <span className="truncate">{r.title}</span>
                          <span className="sr-only"> ({r.type}, free, opens in a new tab)</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-fg-subtle" aria-hidden />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
