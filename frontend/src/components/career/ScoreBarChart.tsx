import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { useReducedMotion } from "framer-motion";
import { BarChart3, Table2 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";

export type ScoreRow = { label: string; value: number; detail?: string };

const shorten = (s: string, n = 16) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * Horizontal 0–100 bar chart with a Chart/Table toggle. The table carries the exact values,
 * the chart's aria-label summarises them, and long labels are shortened only on the chart.
 */
export function ScoreBarChart({
  title,
  description,
  rows,
  valueHeader = "Score",
  labelHeader = "Topic",
  formatValue = (v: number) => `${v}%`,
}: {
  title: string;
  description?: string;
  rows: ScoreRow[];
  valueHeader?: string;
  labelHeader?: string;
  formatValue?: (v: number) => string;
}) {
  const [showTable, setShowTable] = useState(false);
  const reduce = useReducedMotion();
  const summary = rows.map((r) => `${r.label} ${formatValue(r.value)}`).join(", ");

  return (
    <Card className="min-w-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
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
          <caption className="sr-only">{title}</caption>
          <thead className="text-fg-muted">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 font-medium">{labelHeader}</th>
              <th scope="col" className="py-2 text-right font-medium">{valueHeader}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-border last:border-0">
                <td className="py-2 pr-3 text-fg">{r.label}</td>
                <td className="py-2 text-right tabular-nums text-fg">
                  <span className="font-medium">{formatValue(r.value)}</span>
                  {r.detail && <span className="ml-1 text-fg-muted">({r.detail})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div
          className="mt-5"
          style={{ height: Math.max(140, rows.length * 44 + 30) }}
          role="img"
          aria-label={`Bar chart: ${summary}. Use the Table button for the values.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, bottom: 0, left: 0 }} barCategoryGap="24%">
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} />
              <YAxis
                type="category"
                dataKey="label"
                width={112}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--fg-muted)", fontSize: 12 }}
                tickFormatter={(v: string) => shorten(v)}
              />
              <Tooltip content={ScoreTooltip} cursor={{ fill: "var(--surface-2)" }} />
              <Bar
                dataKey="value"
                fill="var(--chart-1)"
                radius={[0, 4, 4, 0]}
                maxBarSize={22}
                isAnimationActive={!reduce}
                animationDuration={350}
                label={{ position: "right", fill: "var(--fg-muted)", fontSize: 12, formatter: (v: unknown) => formatValue(Number(v)) }}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function ScoreTooltip({ active, payload }: Partial<Pick<TooltipContentProps<ValueType, NameType>, "active" | "payload">>) {
  const p = payload?.[0]?.payload as ScoreRow | undefined;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-pop">
      <p className="flex items-baseline gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-chart-1" aria-hidden />
        <span className="text-base font-semibold tabular-nums text-fg">{p.value}</span>
        {p.detail && <span className="text-fg-muted">{p.detail}</span>}
      </p>
      <p className="mt-0.5 text-fg">{p.label}</p>
    </div>
  );
}
