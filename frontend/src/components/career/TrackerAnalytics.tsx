import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { useReducedMotion } from "framer-motion";
import { BarChart3, Bell, Table2 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { StatTile } from "../history/StatTile";
import { Divya } from "../divya/Divya";
import { useApplicationStats } from "../../hooks/career/useApplications";
import { formatDate } from "../../lib/score";
import { STAGE_LABELS, type ApplicationStats } from "../../types/career/application";

type FunnelPoint = { stage: string; label: string; count: number };

/** Tracker analytics: headline numbers, the stage funnel, reply rate per platform and upcoming reminders. */
export function TrackerAnalytics() {
  const { data, isPending, isError, refetch } = useApplicationStats();

  if (isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        title="Couldn't load your analytics"
        description="Please check your connection."
        action={<Button variant="secondary" onClick={() => refetch()}>Try again</Button>}
      />
    );
  }
  if (!data.total && !data.applied) {
    return (
      <EmptyState
        illustration={<Divya mood="idle" size={96} />}
        title="No numbers yet"
        description="Add a few applications and move them along. Your funnel and reply rates will show up here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Applications sent" value={data.applied} hint={`${data.total} on your board`} />
        <StatTile label="Reply rate" value={`${data.responseRate}%`} hint={`${data.replied} of ${data.applied} heard back`} />
        <StatTile
          label="Average time to reply"
          value={data.avgDaysToReply == null ? "–" : `${data.avgDaysToReply}d`}
          hint={data.avgDaysToReply == null ? "no replies yet" : "from applying to first reply"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <FunnelChart funnel={data.funnel} />
        <PlatformRates platforms={data.platforms} />
      </div>

      <Reminders items={data.upcomingReminders} />
    </div>
  );
}

function FunnelChart({ funnel }: { funnel: ApplicationStats["funnel"] }) {
  const [showTable, setShowTable] = useState(false);
  const reduce = useReducedMotion();
  const data: FunnelPoint[] = funnel.map((f) => ({ stage: f.stage, label: STAGE_LABELS[f.stage], count: f.count }));
  const summary = data.map((d) => `${d.label} ${d.count}`).join(", ");

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <CardTitle>Where your applications are</CardTitle>
          <CardDescription>Applications in each stage right now.</CardDescription>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((s) => !s)}
          aria-pressed={showTable}
          leftIcon={showTable ? <BarChart3 className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}
        >
          {showTable ? "Chart" : "Table"}
        </Button>
      </div>

      {showTable ? (
        <table className="mt-5 w-full text-left text-sm">
          <caption className="sr-only">Applications per stage</caption>
          <thead className="text-fg-muted">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 font-medium">Stage</th>
              <th scope="col" className="py-2 text-right font-medium">Applications</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.stage} className="border-b border-border last:border-0">
                <td className="py-2 text-fg">{d.label}</td>
                <td className="py-2 text-right font-medium tabular-nums text-fg">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-5 h-64" role="img" aria-label={`Bar chart of applications per stage: ${summary}. Use the Table button for the values.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 16, right: 4, bottom: 0, left: -24 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} interval={0} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} />
              <Tooltip content={FunnelTooltip} cursor={{ fill: "var(--surface-2)" }} />
              <Bar
                dataKey="count"
                fill="var(--chart-1)"
                radius={[4, 4, 0, 0]}
                maxBarSize={48}
                isAnimationActive={!reduce}
                animationDuration={350}
                label={{ position: "top", fill: "var(--fg-muted)", fontSize: 12 }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function FunnelTooltip({ active, payload }: Partial<Pick<TooltipContentProps<ValueType, NameType>, "active" | "payload">>) {
  const p = payload?.[0]?.payload as FunnelPoint | undefined;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-pop">
      <p className="flex items-baseline gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-chart-1" aria-hidden />
        <span className="text-base font-semibold tabular-nums text-fg">{p.count}</span>
        <span className="text-fg-muted">{p.count === 1 ? "application" : "applications"}</span>
      </p>
      <p className="mt-0.5 text-fg">{p.label}</p>
    </div>
  );
}

/** Reply rate per platform as labelled meters (text carries the value, the bar is a visual aid). */
function PlatformRates({ platforms }: { platforms: ApplicationStats["platforms"] }) {
  return (
    <Card>
      <CardTitle>Reply rate by platform</CardTitle>
      <CardDescription>Share of applications that got any reply.</CardDescription>
      {platforms.length ? (
        <ul className="mt-5 space-y-4">
          {platforms.map((p) => (
            <li key={p.platform}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-fg">{p.platform}</span>
                <span className="shrink-0 tabular-nums text-fg-muted">
                  <span className="font-semibold text-fg">{p.replyRate}%</span> · {p.replied}/{p.applied}
                </span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"
                role="meter"
                aria-label={`${p.platform} reply rate`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={p.replyRate}
                aria-valuetext={`${p.replyRate}%, ${p.replied} of ${p.applied} applications`}
              >
                <div className="h-full rounded-full bg-chart-1 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.max(p.replyRate, 2)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-fg-muted">Move an application to Applied to start tracking replies.</p>
      )}
    </Card>
  );
}

function Reminders({ items }: { items: ApplicationStats["upcomingReminders"] }) {
  return (
    <Card>
      <CardTitle>Reminders this week</CardTitle>
      {items.length ? (
        <ul className="mt-4 divide-y divide-border">
          {items.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex min-w-0 items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0 text-accent-text" aria-hidden />
                <span className="min-w-0 truncate text-fg">
                  {r.title} <span className="text-fg-muted">at {r.company}</span>
                </span>
              </span>
              <time dateTime={r.reminderAt} className="shrink-0 text-fg-muted">
                {formatDate(r.reminderAt, { weekday: "short", day: "numeric", month: "short" })}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <CardDescription>Nothing due in the next 7 days.</CardDescription>
      )}
    </Card>
  );
}
