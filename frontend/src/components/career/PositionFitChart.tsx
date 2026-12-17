import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartBar, Table2 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import type { RoleFit } from "../../types/career/position";

/** Fit estimate per role as horizontal bars, with a table view of the same numbers. */
export function PositionFitChart({ roles }: { roles: RoleFit[] }) {
  const [showTable, setShowTable] = useState(false);
  const rows = roles.filter((r) => r.fit !== null);
  if (!rows.length) return null;
  const data = rows.map((r) => ({ name: r.title, fit: r.fit ?? 0, core: r.core.percent, nice: r.niceToHave.percent }));
  const label = `Fit estimates: ${data.map((d) => `${d.name} ${d.fit}%`).join(", ")}. Use the Table button for every value.`;

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <CardTitle>Fit estimate by role</CardTitle>
          <CardDescription>Against each role's common requirements (0–100).</CardDescription>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((s) => !s)}
          aria-pressed={showTable}
          leftIcon={showTable ? <ChartBar className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}
        >
          {showTable ? "Chart" : "Table"}
        </Button>
      </div>

      {showTable ? (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-sm">
            <caption className="sr-only">Fit estimate, core skills and nice-to-have coverage per role</caption>
            <thead className="text-fg-muted">
              <tr className="border-b border-border">
                <th scope="col" className="py-2 font-medium">Role</th>
                <th scope="col" className="py-2 text-right font-medium">Fit estimate</th>
                <th scope="col" className="py-2 text-right font-medium">Core</th>
                <th scope="col" className="py-2 text-right font-medium">Nice-to-have</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.name} className="border-b border-border last:border-0">
                  <th scope="row" className="py-2 font-normal text-fg">{d.name}</th>
                  <td className="py-2 text-right font-medium tabular-nums text-fg">{d.fit}%</td>
                  <td className="py-2 text-right tabular-nums text-fg-muted">{d.core}%</td>
                  <td className="py-2 text-right tabular-nums text-fg-muted">{d.nice}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div role="img" aria-label={label} className="mt-5" style={{ height: Math.max(140, data.length * 48 + 30) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 36, bottom: 0, left: 0 }} barCategoryGap="28%">
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: "var(--fg-muted)", fontSize: 12 }} />
              <Tooltip
                cursor={{ fill: "var(--surface-2)" }}
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--fg)" }}
                formatter={(v) => [`${String(v)}%`, "Fit estimate"]}
              />
              <Bar dataKey="fit" fill="var(--chart-1)" radius={[0, 6, 6, 0]} isAnimationActive={false} label={{ position: "right", fill: "var(--fg-muted)", fontSize: 12 }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
