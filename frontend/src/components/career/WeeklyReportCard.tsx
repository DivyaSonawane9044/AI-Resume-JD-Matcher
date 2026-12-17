import { Link } from "react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Lightbulb, Minus, Send, Sparkles, Target, TrendingUp } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { useWeeklyReport } from "../../hooks/career/useApplications";
import { cn } from "../../lib/cn";
import type { NextAction, WeekNumbers } from "../../types/career/application";

const metrics: { key: keyof WeekNumbers; label: string }[] = [
  { key: "applicationsSent", label: "Applications sent" },
  { key: "replies", label: "Replies" },
  { key: "stageMoves", label: "Stage moves" },
  { key: "analysesRun", label: "Analyses run" },
  { key: "avgScore", label: "Avg match score" },
];

const actionIcon: Record<NextAction["kind"], typeof Bell> = {
  reminder: Bell,
  follow_up: Send,
  platform: TrendingUp,
  apply: Target,
  analyse: Sparkles,
  save: Lightbulb,
};

function Delta({ now, before, label }: { now: number | null; before: number | null; label: string }) {
  if (now == null) return <span className="text-xs text-fg-subtle">none this week</span>;
  if (before == null) return <span className="text-xs text-fg-subtle">none last week</span>;
  const d = now - before;
  const Icon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : Minus;
  const text = d === 0 ? "same as last week" : `${d > 0 ? "+" : "−"}${Math.abs(d)} vs last week`;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs", d > 0 ? "text-success" : "text-fg-muted")} aria-label={`${label}: ${text}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span aria-hidden>{text}</span>
    </span>
  );
}

/** Compact "your week" card for the Dashboard: last 7 days vs the 7 before, plus three next actions. */
export function WeeklyReportCard({ className }: { className?: string }) {
  const { data, isPending, isError, refetch } = useWeeklyReport();

  return (
    <Card className={className} aria-labelledby="weekly-report-title" role="region">
      <div className="flex items-start justify-between gap-4">
        <div>
          <CardTitle id="weekly-report-title">Your week</CardTitle>
          <CardDescription>Last 7 days compared with the week before.</CardDescription>
        </div>
        <Link to="/tracker" className="inline-flex shrink-0 items-center gap-1 rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline">
          Tracker <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {isPending ? (
        <div className="mt-5 space-y-3" aria-busy="true">
          <Skeleton className="h-16" />
          <Skeleton className="h-24" />
        </div>
      ) : isError ? (
        <div className="mt-5 flex items-center justify-between gap-3 text-sm text-fg-muted">
          Couldn't load your weekly report.
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
            {metrics.map(({ key, label }) => {
              const now = data.current[key];
              const before = data.previous[key];
              return (
                <div key={key} className="min-w-0">
                  <dt className="truncate text-xs text-fg-muted">{label}</dt>
                  <dd className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight text-fg">{now ?? "–"}</dd>
                  <dd>
                    <Delta now={key === "avgScore" ? now : (now ?? 0)} before={key === "avgScore" ? before : (before ?? 0)} label={label} />
                  </dd>
                </div>
              );
            })}
          </dl>

          {data.nextActions.length > 0 && (
            <div className="mt-6 border-t border-border pt-5">
              <h3 className="text-sm font-semibold text-fg">Next actions</h3>
              <ol className="mt-3 space-y-3">
                {data.nextActions.map((a, i) => {
                  const Icon = actionIcon[a.kind];
                  const to = a.kind === "analyse" ? "/analyze" : "/tracker";
                  return (
                    <li key={`${a.kind}-${i}`} className="flex gap-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                      </span>
                      <div className="min-w-0 text-sm">
                        <Link to={to} className="font-medium text-fg underline-offset-4 hover:underline">
                          {a.title}
                        </Link>
                        <p className="text-fg-muted">{a.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
