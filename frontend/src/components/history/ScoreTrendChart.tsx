import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { useNavigate } from "react-router";
import { useReducedMotion } from "framer-motion";
import { Table2, LineChart as LineIcon } from "lucide-react";
import type { AnalysisStats } from "../../types/api";
import { formatDate, scoreBand } from "../../lib/score";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";

type Point = AnalysisStats["trend"][number] & { label: string };

/**
 * Single-series line (so no legend): 2px line, 8px markers with a surface ring,
 * recessive grid, crosshair tooltip, and a table view for screen readers / no-hover use.
 */
export function ScoreTrendChart({ trend }: { trend: AnalysisStats["trend"] }) {
  const [showTable, setShowTable] = useState(false);
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const data: Point[] = trend.map((t) => ({ ...t, label: formatDate(t.createdAt, { day: "numeric", month: "short" }) }));

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <CardTitle>Match score over time</CardTitle>
          <CardDescription>Your last {data.length} analyses. Click a point to open it.</CardDescription>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((s) => !s)}
          aria-pressed={showTable}
          leftIcon={showTable ? <LineIcon className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}
        >
          {showTable ? "Chart" : "Table"}
        </Button>
      </div>

      {showTable ? (
        <div className="mt-5 max-h-72 overflow-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Match score for each analysis, oldest first</caption>
            <thead className="text-fg-muted">
              <tr className="border-b border-border">
                <th scope="col" className="py-2 font-medium">Date</th>
                <th scope="col" className="py-2 font-medium">Job</th>
                <th scope="col" className="py-2 text-right font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.id} className="border-b border-border last:border-0">
                  <td className="py-2 text-fg-muted">{d.label}</td>
                  <td className="py-2 text-fg">{d.jobTitle}</td>
                  <td className="py-2 text-right font-medium tabular-nums text-fg">{d.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 h-64" role="img" aria-label={`Line chart of ${data.length} match scores, latest ${data.at(-1)?.score ?? 0}. Use the Table button for the values.`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 56, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} minTickGap={16} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} />
              <ReferenceLine
                y={75}
                stroke="var(--border-strong)"
                strokeDasharray="4 4"
                label={{ value: "Strong", position: "right", fill: "var(--fg-muted)", fontSize: 11 }}
              />
              <Tooltip content={TrendTooltip} cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }} />
              <Line
                type="linear" /* analyses are discrete events: no implied values between them */
                dataKey="score"
                stroke="var(--chart-1)"
                strokeWidth={2}
                dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--surface)", strokeWidth: 2 }}
                activeDot={{
                  r: 6,
                  fill: "var(--chart-1)",
                  stroke: "var(--surface)",
                  strokeWidth: 2,
                  cursor: "pointer",
                  onClick: (_e: unknown, p: unknown) => {
                    const id = (p as { payload?: Point })?.payload?.id;
                    if (id) navigate(`/analysis/${id}`);
                  },
                }}
                isAnimationActive={!reduce}
                animationDuration={350}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function TrendTooltip({ active, payload }: Partial<Pick<TooltipContentProps<ValueType, NameType>, "active" | "payload">>) {
  const p = payload?.[0]?.payload as Point | undefined;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-pop">
      <p className="flex items-baseline gap-2">
        <span className="inline-block h-0.5 w-3 rounded bg-chart-1" aria-hidden />
        <span className="text-base font-semibold tabular-nums text-fg">{p.score}</span>
        <span className="text-fg-muted">{scoreBand(p.score).label}</span>
      </p>
      <p className="mt-0.5 text-fg">{p.jobTitle}</p>
      <p className="text-xs text-fg-muted">{formatDate(p.createdAt)}</p>
    </div>
  );
}
